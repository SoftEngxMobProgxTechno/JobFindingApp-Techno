import {
  Feather,
  FontAwesome6,
  MaterialCommunityIcons,
  Octicons,
} from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { STATUS } from "./ApplicationCard";
import styles from "./stylesIn";

const IN_PROGRESS_STATUSES = [
  "Application Submitted",
  "Under Review",
  "Interview Stage",
  "Awaiting Final Decision",
];

export default function JobApplicantsCard({ applicant, onPress }) {
  const [imgFailed, setImgFailed] = useState(false);

  const s = STATUS[applicant.status] || STATUS["Application Submitted"];
  const isNotSelected = applicant.status === "Not Selected";
  const isInProgress = IN_PROGRESS_STATUSES.includes(applicant.status);
  const attachmentCount = Array.isArray(applicant.attachmentPaths)
    ? applicant.attachmentPaths.length
    : 0;

  const rawAvatar =
    applicant?.avatarUrl ||
    applicant?.avatar_url ||
    applicant?.profiles?.avatar_url ||
    "";

  const avatarUri =
    typeof rawAvatar === "string" && rawAvatar.trim().length > 0
      ? rawAvatar.trim()
      : null;

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUri]);

  const showImage = Boolean(avatarUri) && !imgFailed;

  const initials =
    (applicant.applicantName || "AP")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "AP";

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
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
      {/* Top-Right Status Pill */}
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
          {applicant.status}
        </Text>
      </View>

      {/* Frosted Glow Circles matching ApplicationCard */}
      <View
        style={{
          position: "absolute",
          top: -30,
          left: -34,
          width: 100,
          height: 100,
          borderRadius: 55,
          backgroundColor: "#E9ECFF",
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

      {/* Top Section: Applicant Avatar, Name & Applied Job */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-start",
          gap: 10,
          paddingRight: 105,
          zIndex: 1,
        }}
      >
        <View
          style={[
            styles.jobCardIconBox,
            {
              backgroundColor: showImage ? "transparent" : "#FFD166",
              overflow: "hidden",
            },
          ]}
        >
          {showImage ? (
            <Image
              source={{ uri: avatarUri }}
              style={{ width: "100%", height: "100%" }}
              resizeMode="cover"
              onError={() => setImgFailed(true)}
            />
          ) : (
            <Text
              style={{
                color: "#111C4B",
                fontSize: 14,
                fontWeight: "800",
              }}
            >
              {initials}
            </Text>
          )}
        </View>

        <View style={{ flex: 1, gap: 4, alignSelf: "center" }}>
          <Text style={styles.jobCardTitle} numberOfLines={1}>
            {applicant.applicantName}
          </Text>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <FontAwesome6 name="briefcase" size={11} color="#2623D3" />
            <Text
              style={[
                styles.jobCardCompany,
                { color: "#2623D3", fontWeight: "600" },
              ]}
              numberOfLines={1}
            >
              {applicant.jobTitle}
            </Text>
          </View>
        </View>
      </View>

      {/* Hiring Pipeline Progress */}
      {isNotSelected ? (
        <View style={[cardStyles.finalStatus, { zIndex: 1 }]}>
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
        <View style={[cardStyles.bars, { zIndex: 1 }]}>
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

      {/* Optional Application Note Preview */}
      {!!applicant.application_message && (
        <View style={[cardStyles.noteBox, { zIndex: 1 }]}>
          <Text style={cardStyles.noteText} numberOfLines={2}>
            "{applicant.application_message}"
          </Text>
        </View>
      )}

      {/* Bottom Metadata Row */}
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
          zIndex: 1,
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
                backgroundColor: isInProgress ? "#DBEAFE" : "#EEF2FF",
              },
            ]}
          >
            <Text
              style={[
                cardStyles.inlineStatusText,
                {
                  color: isInProgress ? "#1D4ED8" : "#2623D3",
                },
              ]}
            >
              {isInProgress ? "IN PROGRESS" : "CLOSED"}
            </Text>
          </View>

          <View style={cardStyles.attachmentPill}>
            <Feather name="paperclip" size={11} color="#2623D3" />
            <Text style={cardStyles.attachmentText}>
              {attachmentCount}{" "}
              {attachmentCount === 1 ? "file" : "files"}
            </Text>
          </View>

          {!!applicant.applicantID && (
            <Text style={cardStyles.idText} numberOfLines={1}>
              ID: {applicant.applicantID.slice(0, 8)}
            </Text>
          )}
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Octicons name="calendar" size={11} color="#7381A2" />
          <Text
            style={{ fontSize: 11, color: "#7381A2", fontWeight: "600" }}
          >
            {applicant.date_applied}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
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
  noteBox: {
    backgroundColor: "#F6F8FF",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 10,
    borderWidth: 1,
    borderColor: "#EEF0F8",
  },
  noteText: {
    fontSize: 12,
    color: "#4B5563",
    lineHeight: 17,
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
  attachmentPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#EEF2FF",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  attachmentText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#2623D3",
  },
  idText: {
    fontSize: 11,
    color: "#7381A2",
    fontWeight: "500",
  },
});