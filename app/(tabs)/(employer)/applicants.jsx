import { Feather, Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { TopNav } from "../../../components/Navigations";
import styles from "../../../components/stylesEmployer";
import { useAuth } from "../../../context/AuthContext";
import { supabase } from "../../../lib/supabase";

const FILTERS = [
  "all",
  "Application Submitted",
  "Under Review",
  "Interview Stage",
  "Awaiting Final Decision",
  "Hired",
  "Not Selected",
];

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

export default function EmployerApplicantsScreen() {
  const { currentUser } = useAuth();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFilter, setSelectedFilter] = useState("all");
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

          // Kuhaon ang jobs sa logged-in employer.
          const { data: jobs, error: jobsError } =
            await supabase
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

          // Kuhaon ang applications sa employer jobs.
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
              created_at
            `)
            .in("job_id", jobIds)
            .order("created_at", { ascending: false });

          if (error) throw error;

          const rawApps = data || [];
          const decryptedMap = await decryptValues(
            rawApps.flatMap((item) => [item.full_name, item.email])
          );

          const mapped = rawApps.map((item) => {
            const job = jobList.find(
              (job) => job.id === item.job_id
            );

            const decryptedName = resolveDecrypted(item.full_name, decryptedMap);
            const decryptedEmail = resolveDecrypted(item.email, decryptedMap);

            return {
              id: item.id,
              jobId: item.job_id,
              applicantID: item.applicant_id || "",
              applicantName: decryptedName || "Unknown Applicant",
              email: decryptedEmail || "",
              application_message: item.note || "",
              attachmentPaths: item.attachment_paths || [],
              status: item.status || "Application Submitted",
              date_applied: new Date(
                item.created_at
              ).toLocaleDateString("en-PH", {
                month: "short",
                day: "numeric",
                year: "numeric",
              }),
              jobTitle: job?.title || "Job unavailable",
            };
          });

          if (active) setApplicants(mapped);
        } catch (error) {
          if (active) {
            setApplicants([]);
            setLoadError(
              error.message || "Failed to load applicants."
            );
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

  const filteredApplicants = applicants.filter((item) => {
    const search = searchQuery.toLowerCase();

    const matchesSearch =
      item.applicantName.toLowerCase().includes(search) ||
      item.applicantID.toLowerCase().includes(search) ||
      item.jobTitle.toLowerCase().includes(search);

    if (selectedFilter === "all") return matchesSearch;

    return (
      matchesSearch &&
      item.status.toLowerCase() === selectedFilter.toLowerCase()
    );
  });

  const getStatusBadgeStyle = (status) => {
    switch (status.toLowerCase()) {
      case "application submitted":
        return styles.submittedBadge;
      case "under review":
        return styles.reviewBadge;
      case "interview stage":
        return styles.interviewBadge;
      case "awaiting final decision":
        return styles.decisionBadge;
      case "hired":
        return styles.hiredBadge;
      case "not selected":
        return styles.notSelectedBadge;
      default:
        return styles.submittedBadge;
    }
  };

  const getStatusTextStyle = (status) => {
    switch (status.toLowerCase()) {
      case "application submitted":
        return styles.submittedText;
      case "under review":
        return styles.reviewText;
      case "interview stage":
        return styles.interviewText;
      case "awaiting final decision":
        return styles.decisionText;
      case "hired":
        return styles.hiredText;
      case "not selected":
        return styles.notSelectedText;
      default:
        return styles.submittedText;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <TopNav />

      <View style={styles.applicantsHeader}>
        <View>
          <Text style={styles.headerTitle}>Applicants</Text>
          <Text style={styles.headerSubtitle}>
            Manage candidates and incoming submissions
          </Text>
        </View>

        <View style={styles.countBadge}>
          <Text style={styles.countText}>
            {filteredApplicants.length}
          </Text>
        </View>
      </View>

      <View style={styles.controlsSection}>
        <View style={styles.searchBarContainer}>
          <Ionicons
            name="search-outline"
            size={20}
            color="#8993A8"
          />

          <TextInput
            style={styles.searchInput}
            placeholder="Search candidate, ID, or job title..."
            placeholderTextColor="#8993A8"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />

          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery("")}
            >
              <Ionicons
                name="close-circle"
                size={18}
                color="#8993A8"
              />
            </TouchableOpacity>
          )}
        </View>

        {/* Application status filters */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterChipRow}
        >
          {FILTERS.map((filter) => {
            const isActive = selectedFilter === filter;

            const label =
              filter === "all" ? "All" : filter;

            return (
              <TouchableOpacity
                key={filter}
                style={[
                  styles.filterChip,
                  isActive && styles.activeFilterChip,
                ]}
                onPress={() => setSelectedFilter(filter)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    isActive && styles.activeFilterChipText,
                  ]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filteredApplicants}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            {loading ? (
              <>
                <ActivityIndicator
                  size="large"
                  color="#2623D3"
                />
                <Text style={styles.emptySubtitle}>
                  Loading applicants...
                </Text>
              </>
            ) : loadError ? (
              <>
                <Ionicons
                  name="alert-circle-outline"
                  size={48}
                  color="#B91C1C"
                />
                <Text style={styles.emptyTitle}>
                  Unable to load applicants
                </Text>
                <Text style={styles.emptySubtitle}>
                  {loadError}
                </Text>
              </>
            ) : (
              <>
                <Ionicons
                  name="folder-open-outline"
                  size={56}
                  color="#CBD5E1"
                />
                <Text style={styles.emptyTitle}>
                  No Applicants Found
                </Text>
                <Text style={styles.emptySubtitle}>
                  {applicants.length === 0
                    ? "Applications to your jobs will appear here."
                    : "Try adjusting your search query or status filter."}
                </Text>
              </>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.candidateCard}
            activeOpacity={0.85}
            onPress={() =>
              router.push(
                `/employerModal/applicant-detail/${item.id}`
              )
            }
          >
            <View style={styles.cardHeader}>
              <View style={styles.avatarWrapper}>
                <Text style={styles.avatarInitial}>
                  {item.applicantName
                    .split(" ")
                    .filter(Boolean)
                    .map((name) => name[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase()}
                </Text>
              </View>

              <View style={styles.candidateMeta}>
                <Text style={styles.candidateName}>
                  {item.applicantName}
                </Text>

                <View style={styles.appliedJobTag}>
                  <Ionicons
                    name="briefcase-outline"
                    size={12}
                    color="#2623D3"
                    style={styles.appliedJobIcon}
                  />
                  <Text
                    style={styles.appliedJobText}
                    numberOfLines={1}
                  >
                    {item.jobTitle}
                  </Text>
                </View>

                <Text style={styles.candidateSubDetail}>
                  ID: {item.applicantID.slice(0, 8)} • Applied{" "}
                  {item.date_applied}
                </Text>
              </View>

              <View
                style={[
                  styles.badge,
                  getStatusBadgeStyle(item.status),
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    getStatusTextStyle(item.status),
                  ]}
                >
                  {item.status.toUpperCase()}
                </Text>
              </View>
            </View>

            <View style={styles.messageBubble}>
              <Text
                numberOfLines={2}
                style={styles.messageContent}
              >
                {item.application_message
                  ? `"${item.application_message}"`
                  : "No application message provided."}
              </Text>
            </View>

            <View style={styles.cardFooter}>
              <View style={styles.attachmentPill}>
                <Feather
                  name="paperclip"
                  size={13}
                  color="#2623D3"
                />
                <Text
                  style={styles.attachmentText}
                  numberOfLines={1}
                >
                  {item.attachmentPaths.length}{" "}
                  {item.attachmentPaths.length === 1
                    ? "attachment"
                    : "attachments"}
                </Text>
              </View>

              <View style={styles.actionPrompt}>
                <Text style={styles.actionText}>
                  Review
                </Text>
                <Ionicons
                  name="arrow-forward"
                  size={14}
                  color="#2623D3"
                />
              </View>
            </View>
          </TouchableOpacity>
        )}
      />
    </SafeAreaView>
  );
}