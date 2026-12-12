import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";
import { Alert, AppState } from "react-native";
import { supabase } from "../lib/supabase";

import {
  registerPushToken,
  removePushToken,
} from "../lib/pushNotifications";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Email verification redirect
  const EMAIL_REDIRECT_URL = "jobfindingapp://auth-callback";

  // Get profile, jobSeeker bookmarks, and skills
  const loadProfile = async (userId) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();

    if (error) throw error;

    let skills = [];
    let savedBookmarks = [];

    if (data.role?.toLowerCase() === "job seeker") {
      const { data: seekerData, error: seekerError } =
        await supabase
          .from("jobSeeker")
          .select("skills, bookmarks")
          .eq("jobseeker_id", userId)
          .maybeSingle();

      if (seekerError) {
        console.log(
          "Load Job Seeker data error:",
          seekerError.message
        );
      } else if (seekerData) {
        skills = seekerData.skills || [];
        savedBookmarks = seekerData.bookmarks || [];
      }
    }

    return {
      ...data,
      savedJobs: savedBookmarks,
      skills,
    };
  };

  // Update current user information
  const updateCurrentUser = async (updates) => {
    if (!currentUser) return false;

    try {
      if (
        Object.prototype.hasOwnProperty.call(updates, "skills")
      ) {
        // Only Job Seeker accounts are allowed to update their skills.
        if (currentUser.role?.toLowerCase() !== "job seeker") {
          throw new Error(
            "Only Job Seeker accounts can update skills."
          );
        }
// this Update the skills column in the jobSeeker table.
        const { data, error } = await supabase
          .from("jobSeeker")
          .update({
            skills: updates.skills,
          })
          .eq("jobseeker_id", currentUser.id)
          .select("jobseeker_id")
          .maybeSingle();

        if (error) throw error;

        if (!data) {
          throw new Error(
            "Your Job Seeker record was not found or cannot be updated. Please check your Supabase RLS policies."
          );
        }
      }

      setCurrentUser((previous) => {
        if (!previous) return previous;

        return {
          ...previous,
          ...updates,
        };
      });

      return true;
    } catch (error) {
      console.error(
        "Update Profile Error:",
        error.message
      );

      Alert.alert("Update Failed", error.message);

      return false;
    }
  };

  // Toggle Bookmark using Supabase RPC
  const toggleBookmark = async (jobId) => {
    if (!currentUser) return;

    const currentBookmarks = currentUser.savedJobs || [];

    const isSaved = currentBookmarks.some(
      (id) => String(id) === String(jobId)
    );

    const updatedBookmarks = isSaved
      ? currentBookmarks.filter(
          (id) => String(id) !== String(jobId)
        )
      : [...currentBookmarks, jobId];

    setCurrentUser((previous) => ({
      ...previous,
      savedJobs: updatedBookmarks,
    }));

    try {
      if (isSaved) {
        const { error } = await supabase.rpc(
          "remove_bookmark",
          {
            target_profile_id: currentUser.id,
            job_id_to_remove: jobId,
          }
        );

        if (error) throw error;
      } else {
        const { error } = await supabase.rpc(
          "add_bookmark",
          {
            target_profile_id: currentUser.id,
            job_id_to_add: jobId,
          }
        );

        if (error) throw error;
      }
    } catch (error) {
      console.error("Bookmark RPC Error:", error);

      Alert.alert(
        "Error",
        `Failed to update bookmark: ${error.message}`
      );

      setCurrentUser((previous) => ({
        ...previous,
        savedJobs: currentBookmarks,
      }));
    }
  };

  // Restore existing login session
  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (session?.user) {
          const profile = await loadProfile(session.user.id);

          if (profile.status === "suspended") {
            await supabase.auth.signOut();

            if (active) setCurrentUser(null);
          } else {
            if (active) setCurrentUser(profile);
          }
        }
      } catch (error) {
        console.log(
          "Restore session error:",
          error.message
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    restoreSession();

    const { data: listener } =
      supabase.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_OUT" && active) {
          setCurrentUser(null);
        }
      });

    // Refresh account status when returning to app
    const appState = AppState.addEventListener(
      "change",
      async (state) => {
        if (state === "active") {
          supabase.auth.startAutoRefresh();

          try {
            const {
              data: { session },
            } = await supabase.auth.getSession();

            if (session?.user) {
              const profile = await loadProfile(
                session.user.id
              );

              if (!active) return;

              if (profile.status === "suspended") {
                setCurrentUser(null);
                await supabase.auth.signOut();
              } else {
                setCurrentUser(profile);
              }
            }
          } catch (error) {
            console.log(
              "Profile refresh error:",
              error.message
            );
          }
        } else {
          supabase.auth.stopAutoRefresh();
        }
      }
    );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
      appState.remove();
    };
  }, []);

  // Register push notifications when a user is authenticated
  useEffect(() => {
    if (!currentUser?.id) return;

    registerPushToken(currentUser.id);
  }, [currentUser?.id]);

  // Listen for account suspension and profile changes
  useEffect(() => {
    if (!currentUser?.id) return;

    const userId = currentUser.id;

    const channel = supabase
      .channel(`account-status-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "profiles",
          filter: `id=eq.${userId}`,
        },
        async (payload) => {
          if (payload.new.status === "suspended") {
            setCurrentUser(null);

            const { error } = await supabase.auth.signOut();

            if (error) {
              console.log(
                "Sign out error:",
                error.message
              );
            }

            Alert.alert(
              "Account Suspended",
              "Your account has been suspended by an administrator. Please contact support if you believe this is a mistake.",
              [{ text: "OK" }]
            );
          } else {
            setCurrentUser((previous) => {
              if (!previous || previous.id !== userId) {
                return previous;
              }

              return {
                ...previous,
                ...payload.new,
                savedJobs: previous.savedJobs || [],
                skills: previous.skills || [],
              };
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUser?.id]);

  // Register account
  const register = async (account) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email: account.email.trim().toLowerCase(),
        password: account.password,
        options: {
          emailRedirectTo: EMAIL_REDIRECT_URL,
          data: {
            name: account.name,
            role: account.role,
          },
        },
      });

      if (error) throw error;

      return {
        success: true,
        requiresConfirmation: !data.session,
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  };

  // Resend verification email
  const resendVerificationEmail = async (email) => {
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email.trim().toLowerCase(),
        options: {
          emailRedirectTo: EMAIL_REDIRECT_URL,
        },
      });

      if (error) throw error;

      return {
        success: true,
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  };

    // Report a failed login so the server can track attempts and
  // raise an Intrusion Alert for admins. Never blocks or breaks login.
    const reportFailedLogin = async (email) => {
    try {
      const { data, error } = await supabase.functions.invoke(
        "smart-api",
        { body: { email: email.trim().toLowerCase() } }
      );

      console.log(
        "report-failed-login result:",
        JSON.stringify(data),
        "| error:",
        error?.message
      );
    } catch (error) {
      console.log("Report failed login error:", error?.message);
    }
  };

  // [NEW] ================= ACCOUNT LOCKOUT HELPERS =================
  // ---- Account lockout (server-side counter, see supabase/login-lockout.sql) ----
  const MAX_FAILED_ATTEMPTS = 5;

  const lockedMessage = (seconds) => {
    const minutes = Math.max(1, Math.ceil((seconds || 0) / 60));

    return `Too many failed login attempts. Your account is temporarily locked. Please try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
  };

  // Returns { locked, seconds_remaining, attempts_left }.
  // If the lockout functions are unavailable, fail open so login still works.
  const getLockStatus = async (email) => {
    try {
      const { data, error } = await supabase.rpc(
        "get_login_lock_status",
        { p_email: email }
      );

      if (error) throw error;

      return data;
    } catch (error) {
      console.log("Lock status check failed:", error?.message);

      return { locked: false, seconds_remaining: 0, attempts_left: MAX_FAILED_ATTEMPTS };
    }
  };

  const recordFailedAttempt = async (email) => {
    try {
      const { data, error } = await supabase.rpc(
        "record_failed_login",
        { p_email: email }
      );

      if (error) throw error;

      return data;
    } catch (error) {
      console.log("Record failed login error:", error?.message);

      return null;
    }
  };

  // [CHANGED] ================= LOGIN (now checks/records lockout) =================
  // Login account
  const login = async (email, password) => {
    const normalizedEmail = email.trim().toLowerCase();

    try {
      // [NEW] STEP 1: stop right away if the account is locked
      //    (even a correct password is not checked while locked).
      const lock = await getLockStatus(normalizedEmail);

      if (lock?.locked) {
        return {
          success: false,
          locked: true,
          message: lockedMessage(lock.seconds_remaining),
        };
      }

      const { data, error } =
        await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });

      if (error) {
        console.log("Login error code:", error.code, "|", error.message);

        // Wrong email/password only (not unverified email, network errors, etc.)
        if (
          error.code === "invalid_credentials" ||
          error.message?.toLowerCase().includes("invalid login credentials")
        ) {
          reportFailedLogin(email); // fire-and-forget (intrusion alert)

          // [NEW] STEP 2: count this wrong password (locks on the 5th)
          const status = await recordFailedAttempt(normalizedEmail);

          if (status?.locked) {
            return {
              success: false,
              locked: true,
              message: lockedMessage(status.seconds_remaining),
            };
          }

          if (status) {
            const left = status.attempts_left;

            return {
              success: false,
              message: `Invalid login credentials. ${left} attempt${left === 1 ? "" : "s"} remaining before your account is locked.`,
            };
          }
        }

        throw error;
      }

      // [NEW] STEP 3: correct password -> reset the failed-attempt counter
      supabase.rpc("clear_failed_logins").then(({ error: clearError }) => {
        if (clearError) {
          console.log("Clear failed logins error:", clearError.message);
        }
      });

      const profile = await loadProfile(data.user.id);

      if (profile.status === "suspended") {
        await supabase.auth.signOut();

        return {
          success: false,
          message: "Your account has been suspended.",
        };
      }

      setCurrentUser(profile);

      return {
        success: true,
        user: profile,
      };
    } catch (error) {
      let message = error.message;

      if (
        message?.toLowerCase().includes("email not confirmed")
      ) {
        message =
          "Please verify your email address before logging in. Check your inbox or resend the verification email.";
      }

      return {
        success: false,
        message,
      };
    }
  };

  // Logout account
  const logout = async () => {
    if (currentUser?.id) {
      await removePushToken(currentUser.id);
    }

    const { error } = await supabase.auth.signOut();

    if (error) {
      return {
        success: false,
        message: error.message,
      };
    }

    setCurrentUser(null);

    return {
      success: true,
    };
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        loading,
        register,
        resendVerificationEmail,
        login,
        logout,
        toggleBookmark,
        updateCurrentUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider."
    );
  }

  return context;
}