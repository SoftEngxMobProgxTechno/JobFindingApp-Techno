import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import JobApplicantsCard from "../../../components/JobApplicantscard";
import { TopNav } from "../../../components/Navigations";
import styles from "../../../components/stylesIn";
import { useAuth } from "../../../context/AuthContext";
import { supabase } from "../../../lib/supabase";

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

async function decryptValues(values) {
  const unique = Array.from(
    new Set(
      (values || []).filter(
        (v) =>
          typeof v === "string" &&
          v.trim().length > 0 &&
          v.startsWith("v1:")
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

function resolveAvatarUrl(rawAvatar) {
  if (!rawAvatar || typeof rawAvatar !== "string") return null;
  const trimmed = rawAvatar.trim();
  if (!trimmed) return null;

  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("file://")
  ) {
    return trimmed;
  }

  const normalizedPath = trimmed.replace(/^avatars\//, "");
  const { data } = supabase.storage
    .from("avatars")
    .getPublicUrl(normalizedPath);

  return data?.publicUrl || null;
}

export default function EmployerApplicantsScreen() {
  const { currentUser } = useAuth();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFilter, setSelectedFilter] = useState("All");
  const [applicants, setApplicants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useFocusEffect(
    useCallback(() => {
      let active = true;

      const loadApplicants = async () => {
        setLoading(true);
        setLoadError("");

        try {
          const {
            data: { user },
            error: authError,
          } = await supabase.auth.getUser();

          if (authError) throw authError;

          if (!user?.id) {
            throw new Error("Please log in again.");
          }

          const { data: jobs, error: jobsError } = await supabase
            .from("jobLists")
            .select("id, title")
            .eq("employer_id", user.id);

          if (jobsError) throw jobsError;

          const jobList = jobs || [];
          const jobIds = jobList.map((job) => job.id);

          if (jobIds.length === 0) {
            if (active) setApplicants([]);
            return;
          }

          const { data, error } = await supabase
            .from("applications")
            .select(`
              id,
              job_id,
              applicant_id,
              full_name,
              email,
              note,
              attachment_paths,
              status,
              created_at,
              profiles:applicant_id (
                id,
                avatar_url
              )
            `)
            .in("job_id", jobIds)
            .order("created_at", { ascending: false });

          if (error) throw error;

          const rawApps = data || [];

          const applicantIds = [
            ...new Set(rawApps.map((item) => item.applicant_id).filter(Boolean)),
          ];

          const avatarByApplicantId = {};

          // Populate from embedded profiles relation if returned
          rawApps.forEach((item) => {
            const joinedAvatar = Array.isArray(item.profiles)
              ? item.profiles[0]?.avatar_url
              : item.profiles?.avatar_url;
            if (item.applicant_id && joinedAvatar) {
              avatarByApplicantId[item.applicant_id] = joinedAvatar;
            }
          });

          // Also query profiles directly in case FK join is omitted or filtered by RLS
          if (applicantIds.length > 0) {
            const { data: profileRows, error: profileError } = await supabase
              .from("profiles")
              .select("id, avatar_url")
              .in("id", applicantIds);

            if (!profileError && Array.isArray(profileRows)) {
              profileRows.forEach((profile) => {
                if (profile?.id && profile?.avatar_url) {
                  avatarByApplicantId[profile.id] = profile.avatar_url;
                }
              });
            } else if (profileError) {
              console.log("Applicant avatar lookup error:", profileError.message);
            }
          }

          const decryptedMap = await decryptValues(
            rawApps.flatMap((item) => [item.full_name, item.email])
          );

          const mapped = rawApps.map((item) => {
            const job = jobList.find((j) => j.id === item.job_id);
            const decryptedName = resolveDecrypted(
              item.full_name,
              decryptedMap
            );
            const decryptedEmail = resolveDecrypted(item.email, decryptedMap);
            const rawAvatar =
              (item.applicant_id && avatarByApplicantId[item.applicant_id]) ||
              null;

            return {
              id: item.id,
              jobId: item.job_id,
              applicantID: item.applicant_id || "",
              applicantName: decryptedName || "Unknown Applicant",
              email: decryptedEmail || "",
              avatarUrl: resolveAvatarUrl(rawAvatar),
              application_message: item.note || "",
              attachmentPaths: item.attachment_paths || [],
              status: item.status || "Application Submitted",
              date_applied: new Date(item.created_at).toLocaleDateString(
                "en-PH",
                {
                  month: "short",
                  day: "numeric",
                }
              ),
              jobTitle: job?.title || "Job unavailable",
            };
          });

          if (active) setApplicants(mapped);
        } catch (error) {
          if (active) {
            setApplicants([]);
            setLoadError(error.message || "Failed to load applicants.");
          }
        } finally {
          if (active) setLoading(false);
        }
      };

      loadApplicants();

      return () => {
        active = false;
      };
    }, [currentUser?.id])
  );

  const search = searchQuery.trim().toLowerCase();

  const filteredApplicants = applicants.filter((item) => {
    const matchesSearch =
      !search ||
      item.applicantName.toLowerCase().includes(search) ||
      item.applicantID.toLowerCase().includes(search) ||
      item.jobTitle.toLowerCase().includes(search);

    if (selectedFilter === "All") return matchesSearch;

    return matchesSearch && item.status === selectedFilter;
  });

  const inProgressCount = applicants.filter((item) =>
    IN_PROGRESS_STATUSES.includes(item.status)
  ).length;

  const hiredCount = applicants.filter(
    (item) => item.status === "Hired"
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
          <Text style={styles.jobAppsHeading}>Applicants</Text>
        </View>

        {/* Summary Row matching jobApps */}
        <View style={styles.jobAppsStatsRow}>
          <View style={[styles.jobAppsStatCard, styles.jobAppsStatMain]}>
            <Text style={[styles.jobAppsStatNumber, { color: "#FFFFFF" }]}>
              {applicants.length}
            </Text>
            <Text style={[styles.jobAppsStatLabel, { color: "#DBE1FF" }]}>
              Total
            </Text>
          </View>

          <View style={styles.jobAppsStatCard}>
            <Text style={[styles.jobAppsStatNumber, { color: "#1D4ED8" }]}>
              {inProgressCount}
            </Text>
            <Text style={styles.jobAppsStatLabel}>In Progress</Text>
          </View>

          <View style={styles.jobAppsStatCard}>
            <Text style={[styles.jobAppsStatNumber, { color: "#15803D" }]}>
              {hiredCount}
            </Text>
            <Text style={styles.jobAppsStatLabel}>Hired</Text>
          </View>
        </View>

        {/* Search Input matching homeSearchBox */}
        <View style={styles.homeSearchBox}>
          <Ionicons name="search-outline" size={20} color="#8993A8" />
          <TextInput
            style={styles.homeSearchInput}
            placeholder="Search candidate, ID, or job title..."
            placeholderTextColor="#8993A8"
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery("")}
              hitSlop={8}
              accessibilityLabel="Clear search"
            >
              <Ionicons name="close-circle" size={18} color="#8993A8" />
            </TouchableOpacity>
          )}
        </View>

        {/* Status Filters matching jobAppsChipRow */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0 }}
          contentContainerStyle={styles.jobAppsChipRow}
        >
          {FILTERS.map((filterName) => {
            const selected = selectedFilter === filterName;

            return (
              <TouchableOpacity
                key={filterName}
                style={[
                  styles.jobAppsChip,
                  selected && styles.jobAppsChipActive,
                ]}
                onPress={() => setSelectedFilter(filterName)}
              >
                <Text
                  style={[
                    styles.jobAppsChipText,
                    selected && styles.jobAppsChipTextActive,
                  ]}
                >
                  {filterName}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Applicants List */}
        {loading ? (
          <ActivityIndicator
            size="large"
            color="#2623D3"
            style={{ marginTop: 40 }}
          />
        ) : loadError ? (
          <View style={styles.jobAppsEmptyContainer}>
            <Text style={styles.jobAppsEmptyTitle}>
              Unable to load applicants
            </Text>
            <Text style={styles.jobAppsEmptyBody}>{loadError}</Text>
          </View>
        ) : filteredApplicants.length === 0 ? (
          <View style={styles.jobAppsEmptyContainer}>
            <Text style={styles.jobAppsEmptyTitle}>
              {applicants.length === 0
                ? "No applicants yet"
                : selectedFilter === "All"
                ? "No matching applicants"
                : `No ${selectedFilter} applicants`}
            </Text>
            <Text style={styles.jobAppsEmptyBody}>
              {applicants.length === 0
                ? "Applications to your jobs will show up here."
                : "Try another search term or status filter."}
            </Text>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {filteredApplicants.map((item) => (
              <View key={item.id} style={{ marginBottom: 14 }}>
                <JobApplicantsCard
                  applicant={item}
                  onPress={() =>
                    router.push(`/employerModal/applicant-detail/${item.id}`)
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