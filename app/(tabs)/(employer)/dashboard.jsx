import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { TopNav } from "../../../components/Navigations";
import styles from "../../../components/stylesEmployer";
import {
  getMyReputation,
  getReputationTier,
} from "../../../lib/employer/reputation";
import { supabase } from "../../../lib/supabase";

async function decryptValues(values) {
  const unique = Array.from(
    new Set(
      (values || []).filter(
        (v) => typeof v === "string" && v.trim().length > 0 && v.startsWith("v1:")
      )
    )
  );

  if (unique.length === 0) return new Map();

  const { data, error } = await supabase.rpc("decrypt_texts", {
    p_values: unique,
  });

  if (error || !Array.isArray(data)) return new Map();

  const map = new Map();
  unique.forEach((cipher, index) => {
    map.set(cipher, data[index] ?? cipher);
  });
  return map;
}

function resolveDecrypted(value, map) {
  if (!value) return value;
  return map.get(value) ?? value;
}

function getReputationDetails(score) {
  if (
    score === null ||
    score === undefined ||
    !Number.isFinite(Number(score))
  ) {
    return null;
  }

  const numericScore = Number(score);

  if (numericScore >= 90) {
    return { color: "#166534", bg: "#ccf2e0", label: "Highly Reliable" };
  } else if (numericScore >= 75) {
    return { color: "#1E40AF", bg: "#d6e6ff", label: "Reliable" };
  } else if (numericScore >= 60) {
    return { color: "#854D0E", bg: "#fef0c3", label: "Fair" };
  } else if (numericScore >= 40) {
    return { color: "#9A3412", bg: "#ffe1c6", label: "Needs Improvement" };
  }

  return { color: "#991B1B", bg: "#ffd3d3", label: "Poor Reliability" };
}

function getInitials(name, fallback = "CO") {
  if (!name) return fallback;
  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return initials || fallback;
}

function getVerificationStatusStyle(status) {
  switch ((status || "Not Submitted").toLowerCase()) {
    case "verified":
      return {
        backgroundColor: "#DCFCE7",
        color: "#15803D",
        icon: "checkmark-circle",
      };
    case "pending":
      return {
        backgroundColor: "#FEF3C7",
        color: "#B45309",
        icon: "time",
      };
    case "rejected":
      return {
        backgroundColor: "#FEE2E2",
        color: "#B91C1C",
        icon: "close-circle",
      };
    default:
      return {
        backgroundColor: "#F1F5F9",
        color: "#64748B",
        icon: "information-circle",
      };
  }
}

const ACTIVITY_FILTERS = [
  { label: "7 Days", value: "7" },
  { label: "30 Days", value: "30" },
  { label: "All Time", value: "all" },
];

const APPLICATION_STATUSES = [
  {
    label: "Application Submitted",
    value: "Application Submitted",
    color: "#D97706",
  },
  {
    label: "Under Review",
    value: "Under Review",
    color: "#2563EB",
  },
  {
    label: "Interview Stage",
    value: "Interview Stage",
    color: "#7C3AED",
  },
  {
    label: "Awaiting Final Decision",
    value: "Awaiting Final Decision",
    color: "#F59E0B",
  },
  {
    label: "Hired",
    value: "Hired",
    color: "#16A34A",
  },
  {
    label: "Not Selected",
    value: "Not Selected",
    color: "#DC5252",
  },
];

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [employerName, setEmployerName] = useState("Employer");
  const [companyName, setCompanyName] = useState("My Company");
  const [verificationStatus, setVerificationStatus] =
    useState("Not Submitted");
  const [avatarUrl, setAvatarUrl] = useState(null);
  const [activityFilter, setActivityFilter] = useState("7");
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [recentApplicants, setRecentApplicants] = useState([]);
  const [reputation, setReputation] = useState(null);

  const loadDashboard = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) throw new Error("Please log in again.");

      const reputationData = await getMyReputation();
      setReputation(reputationData);

      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("name, avatar_url")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      const { data: company, error: companyError } = await supabase
        .from("employer_verifications")
        .select("company_name, status")
        .eq("employer_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (companyError) throw companyError;

      const { data: jobsData, error: jobsError } = await supabase
        .from("jobLists")
        .select("id, title, status, is_archived, created_at")
        .eq("employer_id", user.id);

      if (jobsError) throw jobsError;

      const allJobs = jobsData || [];
      const jobIds = allJobs.map((job) => job.id);

      let allApplications = [];

      if (jobIds.length > 0) {
        const { data, error } = await supabase
          .from("applications")
          .select("id, job_id, full_name, status, created_at")
          .in("job_id", jobIds)
          .order("created_at", { ascending: false });

        if (error) throw error;

        allApplications = data || [];
      }

      const recentSlice = allApplications.slice(0, 5);
      const decryptedMap = await decryptValues([
        profileData?.name,
        company?.company_name,
        ...recentSlice.map((item) => item.full_name),
      ]);

      const resolvedEmployerName =
        resolveDecrypted(profileData?.name, decryptedMap) || "Employer";
      const resolvedCompanyName =
        resolveDecrypted(company?.company_name, decryptedMap) || "My Company";

      setEmployerName(resolvedEmployerName);
      setAvatarUrl(profileData?.avatar_url || null);
      setCompanyName(resolvedCompanyName);
      setVerificationStatus(company?.status || "Not Submitted");

      setJobs(allJobs);
      setApplications(allApplications);

      const recent = recentSlice.map((item) => {
        const job = allJobs.find((entry) => entry.id === item.job_id);
        const decryptedApplicant = resolveDecrypted(item.full_name, decryptedMap);

        return {
          ...item,
          applicantName: decryptedApplicant || "Applicant",
          jobTitle: job?.title || "Job unavailable",
        };
      });

      setRecentApplicants(recent);
    } catch (error) {
      Alert.alert(
        "Dashboard Error",
        error.message || "Unable to load dashboard."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [])
  );

  const activeJobs = jobs.filter((job) => !job.is_archived);

  const applicationSubmitted = applications.filter(
    (item) => item.status === "Application Submitted"
  ).length;
  const underReview = applications.filter(
    (item) => item.status === "Under Review"
  ).length;
  const interviewStage = applications.filter(
    (item) => item.status === "Interview Stage"
  ).length;
  const awaitingDecision = applications.filter(
    (item) => item.status === "Awaiting Final Decision"
  ).length;
  const hired = applications.filter((item) => item.status === "Hired").length;
  const notSelected = applications.filter(
    (item) => item.status === "Not Selected"
  ).length;

  const inProgress =
    applicationSubmitted + underReview + interviewStage + awaitingDecision;

  const statusTotal =
    applicationSubmitted +
    underReview +
    interviewStage +
    awaitingDecision +
    hired +
    notSelected;

  const openJobs = activeJobs.filter(
    (job) => job.status?.toLowerCase() === "open"
  ).length;

  const closedJobs = activeJobs.filter(
    (job) => job.status?.toLowerCase() === "closed"
  ).length;

  const postingPerformance = useMemo(() => {
    return activeJobs
      .map((job) => {
        const jobApplications = applications.filter(
          (item) => item.job_id === job.id
        );

        const getCount = (status) =>
          jobApplications.filter((item) => item.status === status).length;

        return {
          ...job,
          applicantCount: jobApplications.length,
          inProgressCount:
            getCount("Application Submitted") +
            getCount("Under Review") +
            getCount("Interview Stage") +
            getCount("Awaiting Final Decision"),
          hiredCount: getCount("Hired"),
          notSelectedCount: getCount("Not Selected"),
        };
      })
      .sort((a, b) => b.applicantCount - a.applicantCount)
      .slice(0, 5);
  }, [activeJobs, applications]);

  const activityData = useMemo(() => {
    const now = new Date();

    if (activityFilter === "7" || activityFilter === "30") {
      const dayCount = Number(activityFilter);

      const buckets = Array.from({ length: dayCount }, (_, index) => {
        const date = new Date(now);

        date.setHours(0, 0, 0, 0);
        date.setDate(date.getDate() - (dayCount - 1 - index));

        return {
          key: `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`,
          label:
            activityFilter === "7"
              ? date.toLocaleDateString("en-PH", { weekday: "short" })
              : date.toLocaleDateString("en-PH", { day: "numeric" }),
          count: 0,
        };
      });

      const bucketMap = new Map(buckets.map((bucket) => [bucket.key, bucket]));

      applications.forEach((item) => {
        const date = new Date(item.created_at);
        if (Number.isNaN(date.getTime())) return;

        const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
        const bucket = bucketMap.get(key);
        if (bucket) bucket.count += 1;
      });

      return buckets;
    }

    const firstDate = applications.reduce((earliest, item) => {
      const date = new Date(item.created_at);
      if (Number.isNaN(date.getTime())) return earliest;
      return !earliest || date < earliest ? date : earliest;
    }, null);

    if (!firstDate) {
      return [
        {
          key: "empty",
          label: now.toLocaleDateString("en-PH", { month: "short" }),
          count: 0,
        },
      ];
    }

    const start = new Date(firstDate.getFullYear(), firstDate.getMonth(), 1);
    const monthCount =
      (now.getFullYear() - start.getFullYear()) * 12 +
      now.getMonth() -
      start.getMonth() +
      1;

    const buckets = Array.from({ length: monthCount }, (_, index) => {
      const date = new Date(start.getFullYear(), start.getMonth() + index, 1);

      return {
        key: `${date.getFullYear()}-${date.getMonth()}`,
        label: date.toLocaleDateString("en-PH", { month: "short" }),
        count: 0,
      };
    });

    const bucketMap = new Map(buckets.map((bucket) => [bucket.key, bucket]));

    applications.forEach((item) => {
      const date = new Date(item.created_at);
      if (Number.isNaN(date.getTime())) return;

      const bucket = bucketMap.get(`${date.getFullYear()}-${date.getMonth()}`);
      if (bucket) bucket.count += 1;
    });

    return buckets.slice(-6);
  }, [applications, activityFilter]);

  const maxActivity = Math.max(...activityData.map((item) => item.count), 1);

  const getStatusColor = (status) => {
    switch (status) {
      case "Application Submitted":
        return "#B45309";
      case "Under Review":
        return "#1D4ED8";
      case "Interview Stage":
        return "#7C3AED";
      case "Awaiting Final Decision":
        return "#92400E";
      case "Hired":
        return "#15803D";
      case "Not Selected":
        return "#B91C1C";
      default:
        return "#64748B";
    }
  };

  const getStatusBackground = (status) => {
    switch (status) {
      case "Application Submitted":
        return "#FEF3C7";
      case "Under Review":
        return "#DBEAFE";
      case "Interview Stage":
        return "#EDE9FE";
      case "Awaiting Final Decision":
        return "#FEF3C7";
      case "Hired":
        return "#DCFCE7";
      case "Not Selected":
        return "#FEE2E2";
      default:
        return "#F1F5F9";
    }
  };

  const verificationStyle = getVerificationStatusStyle(verificationStatus);
  const reputationDetails = getReputationDetails(reputation?.score);
  const numericScore =
    reputation?.score !== null &&
    reputation?.score !== undefined &&
    Number.isFinite(Number(reputation.score))
      ? Math.max(0, Math.min(100, Number(reputation.score)))
      : null;
  const tierText =
    reputationDetails?.label ||
    (numericScore !== null
      ? getReputationTier(numericScore)
      : "No reputation available");
  const tierColor = reputationDetails?.color || "#64748B";
  const tierBg = reputationDetails?.bg || "#F1F5F9";
  const companyInitials = getInitials(companyName);

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <TopNav />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadDashboard(true)}
            colors={["#2623D3"]}
          />
        }
      >
        {/* Header */}
        <View style={styles.dashCompanyHeader}>
          {avatarUrl ? (
            <Image
              source={{ uri: avatarUrl }}
              style={styles.dashCompanyAvatarImage}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.dashCompanyAvatar}>
              <Text style={styles.dashCompanyAvatarText}>
                {companyInitials}
              </Text>
            </View>
          )}

          <View style={styles.dashCompanyHeaderTextWrap}>
            <View style={styles.dashCompanyTitleRow}>
              <Text style={styles.dashCompanyHeaderName} numberOfLines={1}>
                {companyName}
              </Text>

              <View
                style={[
                  styles.empStatusBadge,
                  { backgroundColor: verificationStyle.backgroundColor },
                ]}
              >
                <Ionicons
                  name={verificationStyle.icon}
                  size={13}
                  color={verificationStyle.color}
                />
                <Text
                  style={[
                    styles.empStatusBadgeText,
                    { color: verificationStyle.color },
                  ]}
                >
                  {verificationStatus}
                </Text>
              </View>
            </View>

            <Text style={styles.dashCompanySubtitle} numberOfLines={1}>
              {employerName}
            </Text>
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#2623D3" />
            <Text style={styles.loadingText}>Loading dashboard...</Text>
          </View>
        ) : (
          <>
            {/* Employer Reputation */}
            <View style={styles.dashReputationCard}>
              <View style={styles.reputationHeader}>
                <View style={styles.performanceTitleWrap}>
                  <Text style={styles.reputationTitle}>Reputation</Text>
                  <Text style={styles.reputationSubtitle}>
                    Responsiveness to job applicants and candidates
                  </Text>
                </View>
                
              </View>

              <View
                style={[
                  styles.dashReputationPill,
                  { backgroundColor: tierBg, borderWidth: 0 },
                ]}
              >
                <MaterialCommunityIcons
                  name="shield-check"
                  size={24}
                  color={tierColor}
                />

                <Text
                  style={[styles.dashReputationPillLabel, { color: tierColor }]}
                  numberOfLines={1}
                >
                  {tierText}
                </Text>

                <View style={styles.dashReputationScoreInline}>
                  <Text
                    style={[
                      styles.dashReputationPillScore,
                      { color: tierColor },
                    ]}
                  >
                    {numericScore !== null ? numericScore : "--"}
                  </Text>
                  <Text
                    style={[
                      styles.dashReputationScoreMax,
                      { color: tierColor },
                    ]}
                  >
                    /100
                  </Text>
                </View>
              </View>
            </View>

            {/* Summary Cards */}
            <View style={styles.statsGrid}>
              <StatCard
                icon="briefcase-outline"
                title="Total Jobs"
                value={activeJobs.length}
                color="#2623D3"
                background="#EEF2FF"
                detail={`${openJobs} open · ${closedJobs} closed`}
              />

              <StatCard
                icon="people-outline"
                title="Total Applicants"
                value={applications.length}
                color="#0284C7"
                background="#E0F2FE"
                detail="Across all postings"
              />

              <StatCard
                icon="time-outline"
                title="In Progress"
                value={inProgress}
                color="#D97706"
                background="#FEF3C7"
                detail="Applications being processed"
              />

              <StatCard
                icon="checkmark-circle-outline"
                title="Hired"
                value={hired}
                color="#15803D"
                background="#DCFCE7"
                detail="Successfully hired"
              />
            </View>

            {/* Application Status */}
            <SectionTitle title="Application Status" />

            <View style={styles.card}>
              {statusTotal === 0 ? (
                <EmptyMessage message="Application status data will appear here once applicants apply." />
              ) : (
                <>
                  <View style={styles.statusBar}>
                    {APPLICATION_STATUSES.map((status) => {
                      const count = applications.filter(
                        (item) => item.status === status.value
                      ).length;

                      if (count === 0) return null;

                      return (
                        <View
                          key={status.value}
                          style={{
                            flex: count,
                            height: "100%",
                            backgroundColor: status.color,
                          }}
                        />
                      );
                    })}
                  </View>

                  <View style={styles.statusLegend}>
                    {APPLICATION_STATUSES.map((status) => {
                      const count = applications.filter(
                        (item) => item.status === status.value
                      ).length;

                      return (
                        <StatusLegend
                          key={status.value}
                          label={status.label}
                          value={count}
                          color={status.color}
                        />
                      );
                    })}
                  </View>

                  {applications.length > statusTotal && (
                    <Text style={styles.mutedNote}>
                      {applications.length - statusTotal} other
                      application(s) are not included in this breakdown.
                    </Text>
                  )}
                </>
              )}
            </View>

            {/* Application Activity */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Application Activity</Text>
            </View>

            <View style={styles.card}>
              <View style={styles.activityHeader}>
                <Text style={styles.cardSubtitle}>Applications received</Text>

                <View style={styles.filterRow}>
                  {ACTIVITY_FILTERS.map((filter) => (
                    <TouchableOpacity
                      key={filter.value}
                      style={[
                        styles.filterButton,
                        activityFilter === filter.value &&
                          styles.filterButtonActive,
                      ]}
                      onPress={() => setActivityFilter(filter.value)}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.filterText,
                          activityFilter === filter.value &&
                            styles.filterTextActive,
                        ]}
                      >
                        {filter.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {applications.length === 0 ? (
                <EmptyMessage message="Your application activity will appear here." />
              ) : (
                <>
                  <View style={styles.chart}>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={
                        activityFilter === "30"
                          ? styles.chartScrollContent
                          : styles.chart
                      }
                    >
                      {activityData.map((item, index) => {
                        const showDateLabel =
                          activityFilter !== "30" ||
                          [0, 4, 9, 14, 19, 24, 29].includes(index);

                        return (
                          <View
                            key={item.key}
                            style={
                              activityFilter === "30"
                                ? styles.chartColumn30
                                : styles.chartColumn
                            }
                          >
                            <Text style={styles.chartValue} numberOfLines={1}>
                              {item.count > 0 ? item.count : ""}
                            </Text>

                            <View style={styles.chartBarArea}>
                              <View
                                style={[
                                  styles.chartBar,
                                  {
                                    height: `${Math.max(
                                      (item.count / maxActivity) * 100,
                                      item.count > 0 ? 8 : 0
                                    )}%`,
                                  },
                                ]}
                              />
                            </View>

                            <Text style={styles.chartLabel} numberOfLines={1}>
                              {showDateLabel ? item.label : ""}
                            </Text>
                          </View>
                        );
                      })}
                    </ScrollView>
                  </View>

                  <Text style={styles.chartFootnote}>
                    {activityFilter === "7"
                      ? "Daily applications over the last 7 days"
                      : activityFilter === "30"
                        ? "Daily applications over the last 30 days"
                        : "Monthly applications · latest 6 months shown"}
                  </Text>
                </>
              )}
            </View>

            {/* Posting Performance */}
            <SectionTitle title="Posting Performance" />

            <View style={styles.card}>
              <Text style={styles.cardSubtitle}>
                Your top postings ranked by applicants
              </Text>

              {postingPerformance.length === 0 ? (
                <EmptyMessage message="Your job posting performance will appear here once you publish a job." />
              ) : (
                postingPerformance.map((job, index) => {
                  const maxApplicants = Math.max(
                    ...postingPerformance.map((item) => item.applicantCount),
                    1
                  );

                  return (
                    <View
                      key={job.id}
                      style={[
                        styles.performanceItem,
                        index !== postingPerformance.length - 1 &&
                          styles.performanceDivider,
                      ]}
                    >
                      <View style={styles.performanceTitleRow}>
                        <View style={styles.performanceTitleWrap}>
                          <Text
                            style={styles.performanceTitle}
                            numberOfLines={1}
                          >
                            {job.title}
                          </Text>

                          <Text style={styles.performanceMeta}>
                            {job.status || "Unknown status"}
                          </Text>
                        </View>

                        <Text style={styles.applicantCount}>
                          {job.applicantCount}{" "}
                          {job.applicantCount === 1
                            ? "applicant"
                            : "applicants"}
                        </Text>
                      </View>

                      <View style={styles.performanceBarBackground}>
                        <View
                          style={[
                            styles.performanceBar,
                            {
                              width: `${
                                (job.applicantCount / maxApplicants) * 100
                              }%`,
                            },
                          ]}
                        />
                      </View>

                      <View style={styles.performanceDetails}>
                        <Text style={styles.performanceDetailText}>
                          {job.inProgressCount} in progress
                        </Text>

                        <Text style={styles.performanceDetailText}>
                          {job.hiredCount} hired
                        </Text>

                        <Text style={styles.performanceDetailText}>
                          {job.notSelectedCount} not selected
                        </Text>
                      </View>
                    </View>
                  );
                })
              )}

              {activeJobs.length > 5 && (
                <TouchableOpacity
                  style={styles.seeAllButton}
                  onPress={() => router.push("/(tabs)/(employer)/jobs")}
                  activeOpacity={0.8}
                >
                  <Text style={styles.seeAllText}>View all job postings</Text>
                  <Ionicons name="arrow-forward" size={16} color="#2623D3" />
                </TouchableOpacity>
              )}
            </View>

            {/* Job Overview */}
            <SectionTitle title="Job Overview" />

            <View style={styles.card}>
              <OverviewRow
                label="Open Job Postings"
                value={openJobs}
                icon="checkmark-circle-outline"
                color="#15803D"
              />

              <View style={styles.divider} />

              <OverviewRow
                label="Closed Job Postings"
                value={closedJobs}
                icon="lock-closed-outline"
                color="#B91C1C"
              />

              <View style={styles.divider} />

              <OverviewRow
                label="Not Selected Applications"
                value={notSelected}
                icon="close-circle-outline"
                color="#B91C1C"
              />
            </View>

            {/* Recent Applications */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recent Applications</Text>

              <TouchableOpacity
                onPress={() => router.push("/(tabs)/(employer)/applicants")}
              >
                <Text style={styles.viewAll}>View All</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.recentContainer}>
              {recentApplicants.length === 0 ? (
                <View style={styles.recentEmptyState}>
                  <Ionicons
                    name="document-text-outline"
                    size={42}
                    color="#CBD5E1"
                  />

                  <Text style={styles.recentEmptyTitle}>
                    No applications yet
                  </Text>

                  <Text style={styles.recentEmptySubtitle}>
                    Applications submitted to your jobs will appear here.
                  </Text>
                </View>
              ) : (
                recentApplicants.map((item, index) => (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.applicantRow,
                      index !== recentApplicants.length - 1 &&
                        styles.applicantDivider,
                    ]}
                    activeOpacity={0.8}
                    onPress={() =>
                      router.push(`/employerModal/applicant-detail/${item.id}`)
                    }
                  >
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>
                        {item.applicantName
                          .split(" ")
                          .filter(Boolean)
                          .map((name) => name[0])
                          .slice(0, 2)
                          .join("")
                          .toUpperCase()}
                      </Text>
                    </View>

                    <View style={styles.applicantInfo}>
                      <Text style={styles.applicantName} numberOfLines={1}>
                        {item.applicantName}
                      </Text>

                      <Text style={styles.jobTitle} numberOfLines={1}>
                        {item.jobTitle}
                      </Text>

                      <Text style={styles.dateText}>
                        {new Date(item.created_at).toLocaleDateString("en-PH", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor: getStatusBackground(item.status),
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          {
                            color: getStatusColor(item.status),
                          },
                        ]}
                      >
                        {item.status || "Application Submitted"}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// Reusable statistics card
function StatCard({ icon, title, value, color, background }) {
  return (
    <View style={styles.statCard}>
      <View style={styles.statTopRow}>
        <View style={[styles.statIcon, { backgroundColor: background }]}>
          <Ionicons name={icon} size={20} color={color} />
        </View>

        <View style={styles.statHeaderText}>
          <Text style={styles.statLabel} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.statValue} numberOfLines={1}>
            {value}
          </Text>
        </View>
      </View>
    </View>
  );
}

// Section heading
function SectionTitle({ title }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

// Job overview row
function OverviewRow({ label, value, icon, color }) {
  return (
    <View style={styles.overviewRow}>
      <View style={styles.overviewLeft}>
        <Ionicons name={icon} size={19} color={color} />
        <Text style={styles.overviewLabel}>{label}</Text>
      </View>

      <Text style={styles.overviewValue}>{value}</Text>
    </View>
  );
}

// Application status legend
function StatusLegend({ label, value, color }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>{label}</Text>
      <Text style={styles.legendValue}>{value}</Text>
    </View>
  );
}

// Empty state for analytics
function EmptyMessage({ message }) {
  return (
    <View style={styles.inlineEmptyState}>
      <Text style={styles.inlineEmptyText}>{message}</Text>
    </View>
  );
}