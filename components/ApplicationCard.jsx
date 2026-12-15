import {
  FontAwesome6,
  MaterialCommunityIcons,
  Octicons,
} from "@expo/vector-icons";
import { useState } from "react";
import {
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import styles from "./stylesIn";

export const STATUS = {
  "Application Submitted": {
    bg: "#FFF3CF",
    fg: "#7A4E00",
    bar: "#B7791F",
    border: "#FFF3CF",
    steps: 1,
    note: "Your application has been submitted",
  },
  "Under Review": {
    bg: "#DBEAFE",
    fg: "#1D4ED8",
    bar: "#2563EB",
    border: "#DBEAFE",
    steps: 2,
    note: "The employer is reviewing your application",
  },
  "Interview Stage": {
    bg: "#EDE9FE",
    fg: "#6D28D9",
    bar: "#7C3AED",
    border: "#EDE9FE",
    steps: 3,
    note: "You have moved to the interview stage",
  },
  "Awaiting Final Decision": {
    bg: "#FEF3C7",
    fg: "#92400E",
    bar: "#D97706",
    border: "#FEF3C7",
    steps: 4,
    note: "Waiting for the employer's final decision",
  },
  Hired: {
    bg: "#DCFCE7",
    fg: "#166534",
    bar: "#16A34A",
    border: "#DCFCE7",
    steps: 5,
    note: "Congratulations! You have been hired",
  },
  "Not Selected": {
    bg: "#FDE8E8",
    fg: "#B42318",
    bar: "#B42318",
    border: "#FDE8E8",
    steps: 0,
    note: "Your application was not selected",
  },
};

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

function formatInterviewDate(dateString) {
  if (!dateString) return "";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "Unavailable";
  return date.toLocaleDateString("en-PH", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatInterviewTime(dateString) {
  if (!dateString) return "";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-PH", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export default function ApplicationCard({
  job,
  application,
  onPress,
}) {
  const [showReply, setShowReply] = useState(false);

  const s =
    STATUS[application.status] ||
    STATUS["Application Submitted"];

  const isNotSelected = application.status === "Not Selected";
  const isClosed = String(job?.status || "").toLowerCase() === "closed";
  const jobStatusLabel = (job?.status || "Open").toUpperCase();

  const appliedDateStr = application.appliedAt
    ? new Date(application.appliedAt).toLocaleDateString("en-PH", {
        month: "short",
        day: "numeric",
      })
    : "Unknown";

  const hasReply = !!application.replyMessage?.trim();
  const hasInterview = !!application.interviewAt;
  const interviewDetailsSent = Boolean(
    application.interviewDetailsSentAt
  );

  const replyDisplayedAsInstructions =
    hasInterview && interviewDetailsSent && hasReply;
  const showEmployerReply =
    hasReply && !replyDisplayedAsInstructions;

  // Avatar and initials configuration matching JobCard
  const avatarUrl = job?.profiles?.avatar_url || job?.avatar_url;
  const companyName = job?.company_name || job?.company || "Company";
  const initials =
    companyName
      .split(" ")
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "CO";

  return (
    <View
      style={[
        styles.jobCardCard,
        {
          borderWidth: 1.5,
          borderColor: s.border,
          overflow: "hidden",
          position: "relative",
          flexDirection: "column",
          alignItems: "stretch",
        },
      ]}
    >
      {/* Absolute Top-Right Status Pill */}
      <View
        style={{
          position: "absolute",
          top: 0,
          right: -1,
          backgroundColor: s.bg,
          paddingHorizontal: 12,
          paddingVertical: 5,
          borderTopRightRadius: 17,
          borderBottomLeftRadius: 17,
          zIndex: 2,
        }}
      >
        <Text
          style={{
            fontSize: 10,
            fontWeight: "800",
            color: s.fg,
            letterSpacing: 0.3,
          }}
        >
          {application.status}
        </Text>
      </View>

      {/* Frosted Mesh Gradient / Noise Glow Circles matching JobCard */}
      <View
        style={{
          position: "absolute",
          top: -30,
          left: -34,
          width: 100,
          height: 100,
          borderRadius: 55,
          backgroundColor: job.color || "#EEF2FF",
          opacity: 0.65,
          pointerEvents: "none",
        }}
      />
      <View
        style={{
          position: "absolute",
          top: -10,
          left: -4,
          width: 60,
          height: 60,
          borderRadius: 30,
          backgroundColor: "#C7D2FE",
          opacity: 0.35,
          pointerEvents: "none",
        }}
      />
      <View
        style={{
          position: "absolute",
          bottom: -48,
          right: -40,
          width: 120,
          height: 120,
          borderRadius: 70,
          backgroundColor: "#F4F6FF",
          opacity: 0.9,
          pointerEvents: "none",
        }}
      />

      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onPress}
        style={{ zIndex: 1 }}
      >
        {/* Top Section */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-start",
            gap: 10,
            paddingRight: 100,
          }}
        >
          <View
            style={[
              styles.jobCardIconBox,
              {
                backgroundColor: avatarUrl ? "transparent" : "#FFD166",
                overflow: "hidden",
              },
            ]}
          >
            {avatarUrl ? (
              <Image
                source={{ uri: avatarUrl }}
                style={{ width: "100%", height: "100%" }}
              />
            ) : (
              <Text style={{ color: "#111C4B", fontSize: 14, fontWeight: "800" }}>
                {initials}
              </Text>
            )}
          </View>

          <View style={{ flex: 1, gap: 5, alignSelf: "center" }}>
            <Text style={styles.jobCardTitle} numberOfLines={2}>
              {job.title}
            </Text>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
              <ReputationBadge score={job.reputation_score} />
              <Text style={styles.jobCardCompany} numberOfLines={1}>
                {companyName}
              </Text>
            </View>
          </View>
        </View>

        {/* Hiring Progress Steps */}
        {isNotSelected ? (
          <View style={cardStyles.finalStatus}>
            <MaterialCommunityIcons
              name="close-circle"
              size={15}
              color="#B42318"
            />
            <Text style={cardStyles.finalStatusText}>
              Application not selected
            </Text>
          </View>
        ) : (
          <View style={cardStyles.bars}>
            {[0, 1, 2, 3, 4].map((i) => (
              <View
                key={i}
                style={[
                  cardStyles.bar,
                  {
                    backgroundColor: i < s.steps ? s.bar : "#E1E5F2",
                  },
                ]}
              />
            ))}
          </View>
        )}

        {/* Bottom Section: Inline Job Status, Employment Type, Location, and Applied Date */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginTop: 12,
            borderTopWidth: 1,
            borderTopColor: "#EEF0F8",
            paddingTop: 10,
            gap: 6,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              flexShrink: 1,
              flexWrap: "wrap",
            }}
          >
            <View
              style={[
                cardStyles.inlineStatusPill,
                {
                  backgroundColor: isClosed ? "#FEE4E2" : "#D1FADF",
                },
              ]}
            >
              <Text
                style={[
                  cardStyles.inlineStatusText,
                  {
                    color: isClosed ? "#B42318" : "#027A48",
                  },
                ]}
              >
                {jobStatusLabel}
              </Text>
            </View>

            <View style={styles.jobCardMeta}>
              <Text style={styles.jobCardTag}>
                {job.type || job.job_type || "Full-Time"}
              </Text>
            </View>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                flexShrink: 1,
              }}
            >
              <FontAwesome6 name="location-dot" size={11} color="#7381A2" />
              <Text style={{ fontSize: 11, color: "#7381A2" }} numberOfLines={1}>
                {job.location}
              </Text>
            </View>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Octicons name="calendar" size={11} color="#7381A2" />
            <Text style={{ fontSize: 11, color: "#7381A2", fontWeight: "600" }}>
              Applied {appliedDateStr}
            </Text>
          </View>
        </View>
      </TouchableOpacity>

      {/* Interview Schedule Details Section */}
      {hasInterview && (
        <View style={[cardStyles.interviewSection, { marginTop: 12, zIndex: 1 }]}>
          <View style={cardStyles.interviewHeader}>
            <View style={cardStyles.interviewHeaderLeft}>
              <MaterialCommunityIcons
                name="calendar-clock"
                size={18}
                color="#6D28D9"
              />
              <Text style={cardStyles.interviewTitle}>
                Interview Schedule
              </Text>
            </View>

            <View
              style={[
                cardStyles.interviewBadge,
                {
                  backgroundColor: interviewDetailsSent
                    ? "#DCFCE7"
                    : "#FEF3C7",
                },
              ]}
            >
              <Text
                style={[
                  cardStyles.interviewBadgeText,
                  {
                    color: interviewDetailsSent ? "#166534" : "#92400E",
                  },
                ]}
              >
                {interviewDetailsSent ? "CONFIRMED" : "SCHEDULED"}
              </Text>
            </View>
          </View>

          <View style={cardStyles.interviewInfoRow}>
            <MaterialCommunityIcons
              name="calendar-month-outline"
              size={16}
              color="#6D28D9"
            />
            <Text style={cardStyles.interviewInfoText}>
              {formatInterviewDate(application.interviewAt)}
            </Text>
          </View>

          <View style={cardStyles.interviewInfoRow}>
            <MaterialCommunityIcons
              name="clock-outline"
              size={16}
              color="#6D28D9"
            />
            <Text style={cardStyles.interviewInfoText}>
              {formatInterviewTime(application.interviewAt)}
            </Text>
          </View>

          {interviewDetailsSent && hasReply ? (
            <View style={cardStyles.interviewInstructions}>
              <View style={cardStyles.instructionsHeader}>
                <MaterialCommunityIcons
                  name="message-text-outline"
                  size={15}
                  color="#6D28D9"
                />
                <Text style={cardStyles.instructionsTitle}>
                  Employer Instructions
                </Text>
              </View>
              <Text style={cardStyles.instructionsText}>
                {application.replyMessage}
              </Text>
            </View>
          ) : (
            <View style={cardStyles.pendingInstructions}>
              <MaterialCommunityIcons
                name="information-outline"
                size={14}
                color="#92400E"
              />
              <Text style={cardStyles.pendingInstructionsText}>
                {interviewDetailsSent
                  ? "The employer has not provided additional instructions."
                  : "Waiting for employer confirmation."}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* General Employer Reply Accordion Inside Card */}
      {showEmployerReply && (
        <View style={{ zIndex: 1 }}>
          <View style={cardStyles.divider} />

          <TouchableOpacity
            style={cardStyles.replyButton}
            onPress={() => setShowReply((prev) => !prev)}
            activeOpacity={0.75}
          >
            <View style={cardStyles.replyButtonLeft}>
              <MaterialCommunityIcons
                name="message-text-outline"
                size={16}
                color="#2623D3"
              />
              <Text style={cardStyles.replyButtonText}>
                {showReply ? "Hide Employer Reply" : "View Employer Reply"}
              </Text>
            </View>

            <MaterialCommunityIcons
              name={showReply ? "chevron-up" : "chevron-down"}
              size={18}
              color="#2623D3"
            />
          </TouchableOpacity>

          {showReply && (
            <View style={cardStyles.replyBox}>
              <Text style={cardStyles.replyLabel}>Message from Employer</Text>
              <Text style={cardStyles.replyMessage}>
                {application.replyMessage}
              </Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const cardStyles = StyleSheet.create({
  bars: {
    flexDirection: "row",
    gap: 4,
    marginTop: 10,
  },
  bar: {
    flex: 1,
    height: 4.5,
    borderRadius: 3,
  },
  finalStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 10,
  },
  finalStatusText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#B42318",
  },
  inlineStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  inlineStatusText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  divider: {
    height: 1,
    backgroundColor: "#EEF0F8",
    marginTop: 12,
    marginBottom: 10,
  },
  interviewSection: {
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    padding: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  interviewHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  interviewHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
  },
  interviewTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: "#4C1D95",
  },
  interviewBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 16,
  },
  interviewBadgeText: {
    fontSize: 9,
    fontWeight: "800",
  },
  interviewInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  interviewInfoText: {
    flex: 1,
    fontSize: 11,
    color: "#334155",
    fontWeight: "600",
  },
  interviewInstructions: {
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    padding: 10,
    gap: 4,
    marginTop: 2,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  instructionsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  instructionsTitle: {
    fontSize: 11,
    fontWeight: "800",
    color: "#4C1D95",
  },
  instructionsText: {
    fontSize: 11,
    color: "#475569",
    lineHeight: 18,
  },
  pendingInstructions: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 5,
    marginTop: 2,
  },
  pendingInstructionsText: {
    flex: 1,
    fontSize: 10,
    color: "#92400E",
    lineHeight: 15,
  },
  replyButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 2,
  },
  replyButtonLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  replyButtonText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#2623D3",
  },
  replyBox: {
    backgroundColor: "#F6F8FF",
    borderRadius: 10,
    padding: 10,
    marginTop: 8,
    borderWidth: 1,
    borderColor: "#E0E7FF",
  },
  replyLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#111C4B",
    marginBottom: 4,
  },
  replyMessage: {
    fontSize: 12,
    color: "#4B5563",
    lineHeight: 18,
  },
});