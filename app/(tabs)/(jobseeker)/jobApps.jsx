import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import ApplicationCard from "../../../components/ApplicationCard";
import { TopNav } from "../../../components/Navigations";
import styles from "../../../components/stylesIn";
import { useAuth } from "../../../context/AuthContext";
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

const FILTERS = [
  "All",
  "Application Submitted",
  "Under Review",
  "Interview Stage",
  "Awaiting Final Decision",
  "Hired",
  "Not Selected",
];

const IN_PROGRESS_STATUSES = [
  "Application Submitted",
  "Under Review",
  "Interview Stage",
  "Awaiting Final Decision",
];

export default function JobApps() {
  const router = useRouter();
  const { currentUser } = useAuth();

  const [filter, setFilter] = useState("All");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useFocusEffect(
    useCallback(() => {
      let active = true;

      const loadApplications = async () => {
        setLoading(true);
        setLoadError("");

        try {
          const {
            data: { user },
            error: authError,
          } = await supabase.auth.getUser();

          if (authError) throw authError;

          if (!user?.id) {
            if (active) {
              setItems([]);
              setLoadError("Please log in again.");
            }
            return;
          }

          // 1. Fetch user applications
          const { data, error } = await supabase
            .from("applications")
            .select(`
              id,
              job_id,
              applicant_id,
              status,
              reply_from_employer,
              created_at,
              interview_at,
              interview_details_sent_at
            `)
            .eq("applicant_id", user.id)
            .order("created_at", { ascending: false });

          if (error) throw error;

          // 2. Get related job IDs
          const jobIds = [
            ...new Set((data || []).map((item) => item.job_id)),
          ];

          let jobs = [];

          if (jobIds.length > 0) {
            const { data: jobData, error: jobError } =
              await supabase
                .from("jobLists")
                .select(`
                  id,
                  employer_id,
                  title,
                  location,
                  job_type,
                  salary,
                  status,
                  profiles:employer_id (
                    name,
                    avatar_url
                  )
                `)
                .in("id", jobIds);

            if (jobError) {
              console.log(
                "Related jobs loading error:",
                jobError.message
              );
            } else {
              jobs = jobData || [];
            }
          }

          // 3. Fetch employer verification records
          const employerIds = [
            ...new Set(
              jobs.map((j) => j.employer_id).filter(Boolean)
            ),
          ];

          let rawVerifications = [];

          if (employerIds.length > 0) {
            const {
              data: verificationData,
              error: verError,
            } = await supabase
              .from("employer_verifications")
              .select("employer_id, company_name")
              .in("employer_id", employerIds);

            if (!verError && verificationData) {
              rawVerifications = verificationData;
            } else if (verError) {
              console.warn(
                "Company verification lookup error:",
                verError.message
              );
            }
          }

          const decryptedMap = await decryptValues([
            ...rawVerifications.map((item) => item.company_name),
            ...jobs.map((job) => job.profiles?.name),
          ]);

          const companyMap = {};
          rawVerifications.forEach((item) => {
            const decryptedCompany = resolveDecrypted(
              item.company_name,
              decryptedMap
            );
            if (item.employer_id && decryptedCompany) {
              companyMap[item.employer_id] = decryptedCompany;
            }
          });

          // 4. Fetch employer reputation scores
          let reputationByEmployer = {};

          if (employerIds.length > 0) {
            const {
              data: reputationRows,
              error: reputationError,
            } = await supabase
              .from("employer_reputation")
              .select("employer_id, score")
              .in("employer_id", employerIds);

            if (!reputationError && reputationRows) {
              reputationRows.forEach((row) => {
                reputationByEmployer[row.employer_id] = Number(row.score);
              });
            }
          }

          // 5. Map applications and resolve company names & reputation scores
          const mapped = (data || []).map((row) => {
            const relatedJob = jobs.find(
              (job) => job.id === row.job_id
            );

            const verifiedCompany =
              companyMap[relatedJob?.employer_id];

            const profileName = resolveDecrypted(
              relatedJob?.profiles?.name,
              decryptedMap
            );
            const profileAvatar = relatedJob?.profiles?.avatar_url || null;

            const resolvedCompanyName =
              verifiedCompany || profileName || "Employer";

            const score = reputationByEmployer[relatedJob?.employer_id];

            return {
              application: {
                id: row.id,
                jobId: row.job_id,
                status: row.status,
                appliedAt: row.created_at,
                replyMessage: row.reply_from_employer || "",
                interviewAt: row.interview_at || null,
                interviewDetailsSentAt:
                  row.interview_details_sent_at || null,
              },

              job: {
                id: row.job_id,
                title: relatedJob?.title || "Job unavailable",
                location:
                  relatedJob?.location || "Unknown location",
                company: resolvedCompanyName,
                company_name: resolvedCompanyName,
                avatar_url: profileAvatar,
                type: relatedJob?.job_type || "",
                salary: relatedJob?.salary || "",
                status: relatedJob?.status || "Unavailable",
                icon: "briefcase-outline",
                color: "#E9ECFF",
                reputation_score: Number.isFinite(score) ? score : null,
              },
            };
          });

          if (active) setItems(mapped);

        } catch (error) {
          console.log("Applications loading error:", error);

          if (active) {
            setLoadError(
              error.message || "Failed to load applications."
            );
            setItems([]);
          }
        } finally {
          if (active) setLoading(false);
        }
      };

      loadApplications();

      return () => {
        active = false;
      };
    }, [currentUser?.id])
  );

  // Filter applications
  const visible =
    filter === "All"
      ? items
      : items.filter(
          (item) => item.application.status === filter
        );

  // Count applications by status
  const count = (status) =>
    items.filter(
      (item) => item.application.status === status
    ).length;

  const inProgressCount = items.filter((item) =>
    IN_PROGRESS_STATUSES.includes(item.application.status)
  ).length;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <TopNav />

      <ScrollView
        contentContainerStyle={[
          styles.homeContent,
          {
            paddingBottom: 30,
            gap: 18,
          },
        ]}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled={true}
      >
        {/* Page Heading */}
        <View>
          <Text style={styles.jobAppsHeading}>
            My Applications
          </Text>
        </View>

        {/* Application Summary */}
        <View style={styles.jobAppsStatsRow}>
          <View
            style={[
              styles.jobAppsStatCard,
              styles.jobAppsStatMain,
            ]}
          >
            <Text
              style={[
                styles.jobAppsStatNumber,
                { color: "#FFFFFF" },
              ]}
            >
              {items.length}
            </Text>

            <Text
              style={[
                styles.jobAppsStatLabel,
                { color: "#DBE1FF" },
              ]}
            >
              Total
            </Text>
          </View>

          <View style={styles.jobAppsStatCard}>
            <Text
              style={[
                styles.jobAppsStatNumber,
                { color: "#1D4ED8" },
              ]}
            >
              {inProgressCount}
            </Text>

            <Text style={styles.jobAppsStatLabel}>
              In Progress
            </Text>
          </View>

          <View style={styles.jobAppsStatCard}>
            <Text
              style={[
                styles.jobAppsStatNumber,
                { color: "#15803D" },
              ]}
            >
              {count("Hired")}
            </Text>

            <Text style={styles.jobAppsStatLabel}>
              Hired
            </Text>
          </View>
        </View>

        {/* Status Filters */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0 }}
          contentContainerStyle={styles.jobAppsChipRow}
        >
          {FILTERS.map((name) => {
            const selected = filter === name;

            return (
              <TouchableOpacity
                key={name}
                style={[
                  styles.jobAppsChip,
                  selected && styles.jobAppsChipActive,
                ]}
                onPress={() => setFilter(name)}
              >
                <Text
                  style={[
                    styles.jobAppsChipText,
                    selected && styles.jobAppsChipTextActive,
                  ]}
                >
                  {name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Application List */}
        {loading ? (
          <ActivityIndicator
            size="large"
            color="#2623D3"
            style={{ marginTop: 40 }}
          />
        ) : loadError ? (
          <View style={styles.jobAppsEmptyContainer}>
            <Text style={styles.jobAppsEmptyTitle}>
              Unable to load applications
            </Text>

            <Text style={styles.jobAppsEmptyBody}>
              {loadError}
            </Text>
          </View>
        ) : visible.length === 0 ? (
          <View style={styles.jobAppsEmptyContainer}>
            <Text style={styles.jobAppsEmptyTitle}>
              {items.length === 0
                ? "No applications yet"
                : `No ${filter} applications`}
            </Text>

            <Text style={styles.jobAppsEmptyBody}>
              {items.length === 0
                ? "Jobs you apply to will show up here."
                : "Try another filter."}
            </Text>

            {items.length === 0 && (
              <TouchableOpacity
                style={styles.jobAppsEmptyButton}
                onPress={() => router.navigate("/")}
              >
                <Text style={styles.jobAppsEmptyButtonText}>
                  Browse jobs
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {visible.map(({ application, job }) => (
              <View
                key={application.id}
                style={{ marginBottom: 14 }}
              >
                {/* Application Card */}
                <ApplicationCard
                  job={job}
                  application={application}
                  onPress={() =>
                    router.push({
                      pathname: "/jobseekerModal/details/[id]",
                      params: { id: String(job.id) },
                    })
                  }
                />
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}