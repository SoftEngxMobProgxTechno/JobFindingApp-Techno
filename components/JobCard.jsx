import {
  FontAwesome6,
  MaterialCommunityIcons,
  Octicons,
} from "@expo/vector-icons";
import { Image, Text, TouchableOpacity, View } from "react-native";

import { useAuth } from "../context/AuthContext";
import styles from "./stylesIn";

export function getTimeAgo(dateString) {
  if (!dateString) return "";

  const now = new Date();
  const created = new Date(dateString);
  const diffInSeconds = Math.floor((now - created) / 1000);

  const diffInMinutes = Math.floor(diffInSeconds / 60);
  const diffInHours = Math.floor(diffInMinutes / 60);
  const diffInDays = Math.floor(diffInHours / 24);
  const diffInMonths = Math.floor(diffInDays / 30);
  const diffInYears = Math.floor(diffInDays / 365);

  if (diffInSeconds < 60) {
    return "Just now";
  } else if (diffInMinutes < 60) {
    return `${diffInMinutes}m ago`;
  } else if (diffInHours < 24) {
    return `${diffInHours}h ago`;
  } else if (diffInDays === 0) {
    return "Today";
  } else if (diffInDays === 1) {
    return "Yesterday";
  } else if (diffInDays < 30) {
    return `${diffInDays} days ago`;
  } else if (diffInMonths === 1) {
    return "1 month ago";
  } else if (diffInMonths < 12) {
    return `${diffInMonths} months ago`;
  } else if (diffInYears === 1) {
    return "1 year ago";
  } else {
    return `${diffInYears} years ago`;
  }
}

function parseSalary(salaryStr) {
  if (!salaryStr) return { amount: "Negotiable", interval: "" };

  const match = String(salaryStr).match(
    /^(.*?)(\s*(?:\/|per)\s*[a-zA-Z]+)$/i
  );

  if (match) {
    return {
      amount: match[1].trim(),
      interval: match[2].trim(),
    };
  }

  return { amount: String(salaryStr).trim(), interval: "" };
}

function getReputationDetails(score) {
  if (score === null || score === undefined || !Number.isFinite(Number(score))) {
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

function ReputationBadge({ score }) {
  const details = getReputationDetails(score);
  if (!details) return null;

  return (
    <View
      style={{
        width: 16,
        height: 16,
        borderRadius: 11,
        backgroundColor: details.bg,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <MaterialCommunityIcons
        name="shield-check"
        size={12}
        color={details.color}
        accessibilityLabel={details.label}
      />
    </View>
  );
}

export default function JobCard({
  job,
  featured = false,
  onPress,
}) {
  const { currentUser, toggleBookmark } = useAuth();

  const savedJobs = currentUser?.savedJobs || [];

  const isSaved = savedJobs.some(
    (savedId) => String(savedId) === String(job.id)
  );

  const handleToggle = () => {
    toggleBookmark(job.id);
  };

  const { amount, interval } = parseSalary(job.salary);

  // Extract avatar URL from employer profiles if joined or nested
  const avatarUrl = job?.profiles?.avatar_url || job?.avatar_url;

  if (featured) {
    return (
      <View style={styles.jobCardFeatured}>
        <View style={styles.jobCardFeaturedTop}>
          <View style={styles.jobCardFeaturedIcon}>
            {avatarUrl ? (
              <Image
                source={{ uri: avatarUrl }}
                style={{ width: "100%", height: "100%", borderRadius: 12 }}
              />
            ) : (
              <MaterialCommunityIcons
                name={job.icon || "briefcase-outline"}
                size={25}
                color="#2623D3"
              />
            )}
          </View>

          <View
            style={{
              flexDirection: "column",
              flex: 1,
              justifyContent: "space-between",
              gap: 4,
            }}
          >
            <Text
              style={styles.jobCardFeaturedTitle}
              numberOfLines={1}
            >
              {job.title}
            </Text>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <ReputationBadge
                score={job.reputation_score}
              />
              <Text
                style={styles.jobCardFeaturedCompany}
                numberOfLines={1}
              >
                {job.company_name}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={{ alignSelf: "flex-start" }}
            onPress={handleToggle}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={
              isSaved ? "Remove saved job" : "Save job"
            }
          >
            <MaterialCommunityIcons
              name={isSaved ? "bookmark" : "bookmark-outline"}
              size={25}
              color={isSaved ? "#FFD166" : "#c2cade"}
            />
          </TouchableOpacity>
        </View>

        <View
          style={{
            backgroundColor: "#4947E8",
            height: 1.5,
            width: "100%",
            borderRadius: 5,
          }}
        />

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onPress}
          style={{ flex: 1, gap: 16 }}
        >
          <View style={styles.jobCardFeaturedMid}>
            <View style={styles.jobCardLocation}>
              <FontAwesome6
                name="location-dot"
                size={14}
                color="#c2cade"
              />
              <Text style={styles.jobCardFeaturedLocation}>
                {job.location}
              </Text>
            </View>

            <View style={styles.jobCardTime}>
              <Octicons
                name="clock-fill"
                size={13}
                color="#c2cade"
              />
              <Text style={styles.jobCardFeaturedTime}>
                {getTimeAgo(job.created_at)}
              </Text>
            </View>
          </View>

          <View style={styles.jobCardFeaturedBottom}>
            <Text
              style={[
                styles.jobCardFeaturedTag,
                {
                  backgroundColor:
                    job.status?.toLowerCase() === "open"
                      ? "#ccf2e0"
                      : "#ffd3d3",
                  color:
                    job.status?.toLowerCase() === "open"
                      ? "#166534"
                      : "#991B1B",
                },
              ]}
            >
              {job.status?.toUpperCase()}
            </Text>

            <Text style={styles.jobCardFeaturedTag}>
              {job.type || job.job_type}
            </Text>

            <Text
              style={styles.jobCardFeaturedSalary}
              numberOfLines={1}
            >
              <Text style={{ fontSize: 16, fontWeight: "600" }}>
                {amount}
              </Text>

              {!!interval && (
                <Text style={{ color: "#c2cade" }}>
                  {interval}
                </Text>
              )}
            </Text>
          </View>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.jobCardCard}>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onPress}
        style={{ flex: 1 }}
      >
        {/* Top Section */}
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
          <View
            style={[
              styles.jobCardIconBox,
              { backgroundColor: job.color || "#EEF2FF", overflow: "hidden" },
            ]}
          >
            {avatarUrl ? (
              <Image
                source={{ uri: avatarUrl }}
                style={{ width: "100%", height: "100%" }}
              />
            ) : (
              <MaterialCommunityIcons
                name={job.icon || "briefcase-outline"}
                size={25}
                color="#2623D3"
              />
            )}
          </View>

          <View style={{ flex: 1, gap: 5, alignSelf:'center'}}>
            <Text
              style={styles.jobCardTitle}
              numberOfLines={2}
            >
              {job.title}
            </Text>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 3}}>
              <ReputationBadge score={job.reputation_score} />
              <Text
                style={styles.jobCardCompany}
                numberOfLines={1}
              >
                {job.company_name}
              </Text>
            </View>
          </View>

          {/* Right Column: Bookmark at the top, Time below it */}
          <View style={{ alignItems: "flex-end", justifyContent: "space-between", alignSelf: "stretch" }}>
            <TouchableOpacity
              onPress={handleToggle}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={
                isSaved ? "Remove saved job" : "Save job"
              }
            >
              <MaterialCommunityIcons
                name={isSaved ? "bookmark" : "bookmark-outline"}
                size={22}
                color={isSaved ? "#2623D3" : "#A1AAC0"}
              />
            </TouchableOpacity>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 3, marginTop: 12 }}>
              <Octicons name="clock-fill" size={9} color="#7381A2" />
              <Text style={{ fontSize: 10, color: "#7381A2" }}>
                {getTimeAgo(job.created_at)}
              </Text>
            </View>
          </View>
        </View>

        {/* Bottom Section: Tag, Location, Salary */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginTop: 12,
            borderTopWidth: 1,
            borderTopColor: "#EEF0F8",
            paddingTop: 10,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1, marginRight: 8 }}>
            <View style={styles.jobCardMeta}>
              <Text style={styles.jobCardTag}>
                {job.type || job.job_type}
              </Text>
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 1 }}>
              <FontAwesome6 name="location-dot" size={11} color="#7381A2" />
              <Text style={{ fontSize: 11, color: "#7381A2" }} numberOfLines={1}>
                {job.location}
              </Text>
            </View>
          </View>

          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.jobCardSalary} numberOfLines={1}>
              <Text style={{ fontSize: 12, fontWeight: "700" }}>
                {amount}
              </Text>
              {!!interval && (
                <Text style={{ color: "#7381A2", fontSize: 11 }}>
                  {interval}
                </Text>
              )}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    </View>
  );
}