import { Feather } from "@expo/vector-icons";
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

import JobCard from "../../../components/JobCard";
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

const QUICK_CATEGORIES = [
  { label: "All", type: "All" },
  { label: "Internship / OJT", type: "Internship / OJT" },
  { label: "Full-Time", type: "Full-Time" },
  { label: "Part-Time", type: "Part-Time" },
  { label: "Contract", type: "Contract" },
];

function getReputationTier(score) {
  if (score >= 90) return "Highly Reliable";
  if (score >= 75) return "Reliable";
  if (score >= 60) return "Fair";
  if (score >= 40) return "Needs Improvement";
  return "Poor Reliability";
}

export default function SavedJobsScreen() {
  const router = useRouter();
  const { currentUser } = useAuth();

  const [savedJobs, setSavedJobs] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const fetchSavedJobs = async () => {
    setLoading(true);
    setLoadError("");

    try {
      const savedIds = currentUser?.savedJobs || [];

      if (savedIds.length === 0) {
        setSavedJobs([]);
        setLoading(false);
        return;
      }

      // 1. Fetch saved job lists along with profile name and avatar_url
      const { data, error } = await supabase
        .from("jobLists")
        .select(`
          *,
          profiles:employer_id (
            name,
            avatar_url
          )
        `)
        .in("id", savedIds);

      if (error) throw error;

      // 2. Fetch employer verifications for company names
      const { data: verificationData, error: verError } = await supabase
        .from("employer_verifications")
        .select("employer_id, company_name");

      if (verError && verError.code !== "PGRST116") {
        console.warn("Error fetching verifications:", verError.message);
      }

      const rawJobs = data || [];
      const rawVerifications = verificationData || [];

      const decryptedMap = await decryptValues([
        ...rawVerifications.map((item) => item.company_name),
        ...rawJobs.map((job) => job.profiles?.name),
      ]);

      // 3. Build a lookup map of employer_id -> company_name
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

      // 4. Extract employer IDs for reputation lookup
      const employerIds = [
        ...new Set(
          rawJobs
            .map((job) => job.employer_id)
            .filter(Boolean)
        ),
      ];

      // 5. Fetch employer reputation scores
      let reputationByEmployer = {};
      if (employerIds.length > 0) {
        const { data: reputationRows, error: reputationError } = await supabase
          .from("employer_reputation")
          .select("employer_id, score")
          .in("employer_id", employerIds);

        if (!reputationError && reputationRows) {
          reputationByEmployer = reputationRows.reduce((result, row) => {
            result[row.employer_id] = Number(row.score);
            return result;
          }, {});
        }
      }

      // 6. Format jobs with verified company name, avatar_url, and reputation
      const formattedJobs = rawJobs.map((job) => {
        const verifiedCompany = companyMap[job.employer_id];
        const profileName = resolveDecrypted(
          job.profiles?.name,
          decryptedMap
        );
        const profileAvatar = job.profiles?.avatar_url || null;
        const resolvedCompanyName = verifiedCompany || profileName || "Employer";
        const score = reputationByEmployer[job.employer_id];

        return {
          ...job,
          company: resolvedCompanyName,
          company_name: resolvedCompanyName,
          avatar_url: profileAvatar,
          type: job.job_type,
          icon: "briefcase-outline",
          color: "#E9ECFF",
          reputation_score: Number.isFinite(score) ? score : null,
          reputation_tier: Number.isFinite(score)
            ? getReputationTier(score)
            : null,
        };
      });

      setSavedJobs(formattedJobs);
    } catch (error) {
      setLoadError(error.message || "Unable to load saved jobs.");
      setSavedJobs([]);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchSavedJobs();
    }, [currentUser?.savedJobs])
  );

  const openJob = (id) => {
    router.push({
      pathname: "/jobseekerModal/details/[id]",
      params: { id: String(id) },
    });
  };

  const filteredSavedJobs =
    selectedCategory === "All"
      ? savedJobs
      : savedJobs.filter((job) => {
          const jobType = (job.type || "").toLowerCase().trim();
          const category = selectedCategory.toLowerCase().trim();

          if (category === "internship / ojt") {
            return jobType.includes("internship") || jobType.includes("ojt");
          }

          return jobType === category;
        });

  return (
    <SafeAreaView style={styles.homeContainer} edges={["top"]}>
      <TopNav />

      <ScrollView
        contentContainerStyle={[styles.homeContent, { paddingBottom: 30 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.jobAppsHeading}>Bookmarks</Text>

        {/* Quick Category Filter Pills */}
        <View style={styles.quickCatSection}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quickCatRow}
          >
            {QUICK_CATEGORIES.map((cat) => {
              const isActive = selectedCategory === cat.type;
              return (
                <TouchableOpacity
                  key={cat.type}
                  style={[
                    styles.quickCatPill,
                    isActive && styles.quickCatPillActive,
                  ]}
                  activeOpacity={0.7}
                  onPress={() => setSelectedCategory(cat.type)}
                >
                  <Text
                    style={[
                      styles.quickCatPillText,
                      isActive && styles.quickCatPillTextActive,
                    ]}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {loading ? (
          <ActivityIndicator
            size="large"
            color="#2623D3"
            style={{ marginTop: 40 }}
          />
        ) : filteredSavedJobs.length > 0 ? (
          <View style={styles.savedListContainer}>
            {filteredSavedJobs.map((job) => (
              <JobCard
                key={job.id}
                job={job}
                onPress={() => openJob(job.id)}
              />
            ))}
          </View>
        ) : savedJobs.length > 0 ? (
          <View style={styles.jobAppsEmptyContainer}>
            <Feather name="filter" size={44} color="#A1AAC0" />
            <Text style={styles.jobAppsEmptyTitle}>
              No {selectedCategory} jobs saved
            </Text>
            <Text style={styles.savedEmptyBody}>
              You haven't bookmarked any jobs under this category yet.
            </Text>
            <TouchableOpacity
              onPress={() => setSelectedCategory("All")}
              style={styles.jobAppsEmptyButton}
            >
              <Text style={styles.jobAppsEmptyButtonText}>
                Show All Saved Jobs
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.jobAppsEmptyContainer}>
            <Feather name="bookmark" size={48} color="#A1AAC0" />
            <Text style={styles.jobAppsEmptyTitle}>No saved jobs yet</Text>
            <Text style={styles.savedEmptyBody}>
              Browse jobs on the Home tab and tap the bookmark icon to save the
              ones you like.
            </Text>
            <TouchableOpacity
              onPress={() => router.navigate("/(tabs)/(jobseeker)")}
              style={styles.jobAppsEmptyButton}
            >
              <Text style={styles.jobAppsEmptyButtonText}>Browse Jobs</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}