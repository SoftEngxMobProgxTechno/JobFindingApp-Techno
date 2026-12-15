-- ============================================================================
-- Intrusion alert (database-only version)
-- Logs every failed login to public.failed_login_attempts and alerts admins
-- after 5 failures in 15 minutes.
--
-- NOTE: public.login_attempts belongs to the account-lockout functions
-- (record_failed_login / get_login_lock_status / clear_failed_logins).
-- This script deliberately does NOT touch that table.
-- ============================================================================

-- 1. Table (safe if it already exists: missing columns are added)
create table if not exists public.failed_login_attempts (
  id          bigint generated always as identity primary key,
  email       text        not null,
  user_id     uuid,
  succeeded   boolean     not null default false,
  created_at  timestamptz not null default now()
);

alter table public.failed_login_attempts add column if not exists email      text;
alter table public.failed_login_attempts add column if not exists user_id    uuid;
alter table public.failed_login_attempts add column if not exists succeeded  boolean not null default false;
alter table public.failed_login_attempts add column if not exists created_at timestamptz not null default now();

create index if not exists failed_login_attempts_email_created_idx
  on public.failed_login_attempts (email, created_at desc);

alter table public.failed_login_attempts enable row level security;

drop policy if exists "admins read failed login attempts" on public.failed_login_attempts;
create policy "admins read failed login attempts"
  on public.failed_login_attempts for select
  to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'Admin'
  ));

-- 2. Report a failed login (called from the app by anyone, even logged out)
create or replace function public.report_failed_login(p_email text)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_email      text := lower(btrim(coalesce(p_email, '')));
  v_threshold  constant int      := 5;
  v_window     constant interval := interval '15 minutes';
  v_user_id    uuid;
  v_since      timestamptz;
  v_failures   int;
  v_bucket     bigint;
  v_hash       text;
  v_admin      record;
begin
  if v_email = '' or length(v_email) > 254 then
    return;
  end if;

  -- Only watch real Job Seeker / Employer accounts. Unknown emails and admins
  -- are ignored, so random addresses can't be used to flood admins with alerts.
  -- profiles.email is stored encrypted, so match on auth.users.email instead.
  select p.id into v_user_id
    from auth.users u
    join public.profiles p on p.id = u.id
   where lower(u.email) = v_email
     and p.role in ('Job Seeker', 'Employer')
   limit 1;

  if v_user_id is null then
    return;
  end if;

  perform pg_advisory_xact_lock(hashtext(v_email));

  -- Basic flood protection: max 30 reports per email per minute.
  if (select count(*) from public.failed_login_attempts
       where email = v_email and created_at > now() - interval '1 minute') > 30 then
    return;
  end if;

  insert into public.failed_login_attempts (email, user_id, succeeded)
  values (v_email, v_user_id, false);

  -- Count failures since the last successful login (or the window start).
  select greatest(
           now() - v_window,
           coalesce(max(created_at), '-infinity'::timestamptz)
         )
    into v_since
    from public.failed_login_attempts
   where email = v_email and succeeded;

  select count(*) into v_failures
    from public.failed_login_attempts
   where email = v_email and not succeeded and created_at > v_since;

  if v_failures >= v_threshold then
    v_hash   := md5(v_email);
    v_bucket := floor(extract(epoch from now()) / extract(epoch from v_window));

    -- One alert per admin per account per 15-minute window.
    for v_admin in
      select id from public.profiles where role = 'Admin'
    loop
      insert into public.notifications
        (recipient_id, actor_id, type, title, message, data, is_read, event_key)
      select
        v_admin.id, null, 'intrusion_alert',
        'Intrusion alert',
        format('%s failed login attempts on %s in the last 15 minutes.',
               v_failures, v_email),
        jsonb_build_object('user_id', v_user_id, 'email', v_email,
                           'failed_attempts', v_failures),
        false,
        format('intrusion_%s_%s_%s', v_admin.id, v_hash, v_bucket)
      where not exists (
        select 1 from public.notifications n
         where n.event_key =
           format('intrusion_%s_%s_%s', v_admin.id, v_hash, v_bucket)
      );
    end loop;
  end if;

  -- Housekeeping
  delete from public.failed_login_attempts
   where created_at < now() - interval '7 days';
end;
$$;

-- 3. Report a successful login (resets the failure count above). Optional.
create or replace function public.report_successful_login()
returns void
language sql
security definer
set search_path = public, auth
as $$
  insert into public.failed_login_attempts (email, user_id, succeeded)
  select lower(u.email), u.id, true from auth.users u where u.id = auth.uid();
$$;

revoke all on function public.report_failed_login(text) from public;
revoke all on function public.report_successful_login() from public;
grant execute on function public.report_failed_login(text) to anon, authenticated;
grant execute on function public.report_successful_login() to authenticated;