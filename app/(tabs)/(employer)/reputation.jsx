import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { TopNav } from "../../../components/Navigations";
import styles from "../../../components/stylesEmployer";
import {
  getMyAccountabilityDeadlines,
  getMyReputation,
  getMyReputationHistory,
  getReputationTier,
} from "../../../lib/employer/reputation";

const DEADLINE_LABELS = {
  application_review_3d: "Initial application review",
  under_review_followup_5d: "Under Review follow-up",
  interview_details_2d_before: "Interview details",
  post_interview_status_1d: "Post-interview status",
  final_decision_3d: "Final hiring decision",
};

function formatDate(dateString) {
  if (!dateString) return "Not available";

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return "Not available";

  return date.toLocaleString("en-PH", {
    timeZone: "Asia/Manila",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getDeadlineStatus(deadline) {
  if (deadline.resolved_at) {
    return {
      label: "Completed",
      color: "#15803D",
      background: "#DCFCE7",
      icon: "check-circle",
    };
  }

  if (deadline.missed_at || deadline.penalty_applied_at) {
    return {
      label: "Missed",
      color: "#B91C1C",
      background: "#FEE2E2",
      icon: "alert-circle",
    };
  }

  if (new Date(deadline.due_at).getTime() < Date.now()) {
    return {
      label: "Overdue",
      color: "#B45309",
      background: "#FEF3C7",
      icon: "clock-alert-outline",
    };
  }

  return {
    label: "Pending",
    color: "#2563EB",
    background: "#DBEAFE",
    icon: "clock-outline",
  };
}

function getScoreColor(score) {
  if (score >= 90) return "#15803D";
  if (score >= 75) return "#2563EB";
  if (score >= 60) return "#A16207";
  if (score >= 40) return "#C2410C";
  return "#B91C1C";
}

export default function EmployerReputation() {
  const [reputation, setReputation] = useState(null);
  const [history, setHistory] = useState([]);
  const [deadlines, setDeadlines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const loadReputation = async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setErrorMessage("");

    try {
      const [reputationData, historyData, deadlineData] =
        await Promise.all([
          getMyReputation(),
          getMyReputationHistory(30),
          getMyAccountabilityDeadlines(),
        ]);

      setReputation(reputationData);
      setHistory(historyData || []);
      setDeadlines(deadlineData || []);
    } catch (error) {
      console.error("Reputation dashboard error:", error);

      setErrorMessage(
        error.message || "Unable to load your reputation information."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadReputation();

      return undefined;
    }, [])
  );

  const score =
    reputation?.score !== null && reputation?.score !== undefined
      ? Number(reputation.score)
      : null;

  const tier = score !== null ? getReputationTier(score) : null;
  const scoreColor = score !== null ? getScoreColor(score) : "#8993A8";

  const completedDeadlines = deadlines.filter(
    (item) => item.resolved_at
  ).length;

  const pendingDeadlines = deadlines.filter((item) => {
    const status = getDeadlineStatus(item).label;
    return status === "Pending" || status === "Overdue";
  }).length;

  const missedDeadlines = deadlines.filter(
    (item) => item.missed_at || item.penalty_applied_at
  ).length;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <TopNav />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.reputationScrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadReputation(true)}
            colors={["#2623D3"]}
          />
        }
      >
        <View style={styles.header}>
          <Text style={styles.reputationPageTitle}>
            Employer Reputation
          </Text>

          <Text style={styles.reputationPageSubtitle}>
            Track your reliability score and how consistently you handle
            applications.
          </Text>
        </View>

        {loading ? (
          <View style={styles.reputationLoadingContainer}>
            <ActivityIndicator size="large" color="#2623D3" />
            <Text style={styles.reputationLoadingText}>
              Loading reputation...
            </Text>
          </View>
        ) : errorMessage ? (
          <View style={styles.errorBanner}>
            <Ionicons
              name="alert-circle-outline"
              size={25}
              color="#B91C1C"
            />

            <Text style={styles.errorBannerTitle}>
              Unable to load reputation
            </Text>

            <Text style={styles.errorBannerText}>
              {errorMessage}
            </Text>
          </View>
        ) : (
          <>
            {/* Reputation Score */}
            <View style={styles.reputationScoreCard}>
              <View style={styles.reputationScoreCardHeader}>
                <Text style={styles.reputationScoreCardTitle}>
                  Your Reputation Score
                </Text>

                <MaterialCommunityIcons
                  name="shield-check"
                  size={25}
                  color="#2623D3"
                />
              </View>

              {score !== null ? (
                <>
                  <View style={styles.reputationBigScoreRow}>
                    <Text
                      style={[
                        styles.reputationBigScore,
                        { color: scoreColor },
                      ]}
                    >
                      {score}
                    </Text>

                    <Text style={styles.reputationBigOutOf}>
                      /100
                    </Text>
                  </View>

                  <View style={styles.reputationProgressBg}>
                    <View
                      style={{
                        width: `${Math.max(0, Math.min(score, 100))}%`,
                        height: "100%",
                        backgroundColor: scoreColor,
                        borderRadius: 10,
                      }}
                    />
                  </View>

                  <View
                    style={[
                      styles.reputationTierBadge,
                      { backgroundColor: `${scoreColor}15` },
                    ]}
                  >
                    <Text
                      style={[
                        styles.reputationTierBadgeText,
                        { color: scoreColor },
                      ]}
                    >
                      {tier}
                    </Text>
                  </View>

                  <Text style={styles.reputationDescription}>
                    Your score reflects how consistently you review
                    applications, communicate with applicants, and complete
                    hiring decisions.
                  </Text>
                </>
              ) : (
                <Text style={styles.reputationUnavailableText}>
                  Your reputation record is not available yet. Your score
                  will appear here once your employer reputation record has
                  been initialized.
                </Text>
              )}
            </View>

            {/* Accountability Summary */}
            <Text style={styles.reputationOverviewTitle}>
              Accountability Overview
            </Text>

            <View style={styles.reputationSummaryRow}>
              <SummaryCard
                label="Completed"
                value={completedDeadlines}
                color="#15803D"
                background="#DCFCE7"
                icon="check-circle-outline"
              />

              <SummaryCard
                label="Pending"
                value={pendingDeadlines}
                color="#2563EB"
                background="#DBEAFE"
                icon="clock-outline"
              />

              <SummaryCard
                label="Missed"
                value={missedDeadlines}
                color="#B91C1C"
                background="#FEE2E2"
                icon="alert-circle-outline"
              />
            </View>

            {/* Accountability Deadlines */}
            <SectionHeader
              title="Accountability Deadlines"
              subtitle="Track your responsibilities for each application."
            />

            <View style={styles.reputationListCard}>
              {deadlines.length === 0 ? (
                <EmptyState message="No accountability deadlines yet. Deadlines will appear here when applicants submit applications or enter other hiring stages." />
              ) : (
                deadlines.map((deadline, index) => {
                  const status = getDeadlineStatus(deadline);
                  const isLast = index === deadlines.length - 1;

                  return (
                    <View
                      key={deadline.id}
                      style={[
                        styles.deadlineItem,
                        isLast && styles.deadlineItemLast,
                      ]}
                    >
                      <View style={styles.deadlineItemTop}>
                        <View style={styles.empInfoContent}>
                          <Text style={styles.deadlineTitle}>
                            {DEADLINE_LABELS[deadline.deadline_type] ||
                              deadline.deadline_type}
                          </Text>

                          <Text style={styles.deadlineDueText}>
                            Due: {formatDate(deadline.due_at)}
                          </Text>

                          {deadline.resolved_at ? (
                            <Text style={styles.deadlineCompletedText}>
                              Completed: {formatDate(deadline.resolved_at)}
                            </Text>
                          ) : null}
                        </View>

                        <View
                          style={[
                            styles.deadlineStatusBadge,
                            { backgroundColor: status.background },
                          ]}
                        >
                          <MaterialCommunityIcons
                            name={status.icon}
                            size={13}
                            color={status.color}
                          />

                          <Text
                            style={[
                              styles.deadlineStatusText,
                              { color: status.color },
                            ]}
                          >
                            {status.label}
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </View>

            {/* Reputation History */}
            <SectionHeader
              title="Reputation History"
              subtitle="Recent changes to your reputation score."
            />

            <View style={styles.reputationHistoryCard}>
              {history.length === 0 ? (
                <EmptyState message="No reputation activity has been recorded yet. Your score changes will appear here." />
              ) : (
                history.map((item, index) => {
                  const points = Number(item.points_change || 0);
                  const positive = points > 0;
                  const neutral = points === 0;
                  const isLast = index === history.length - 1;

                  const iconBg = positive
                    ? "#DCFCE7"
                    : neutral
                      ? "#EEF2FF"
                      : "#FEE2E2";

                  const pointColor = positive
                    ? "#15803D"
                    : neutral
                      ? "#7381A2"
                      : "#B91C1C";

                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.historyItem,
                        isLast && styles.historyItemLast,
                      ]}
                    >
                      <View
                        style={[
                          styles.historyIconCircle,
                          { backgroundColor: iconBg },
                        ]}
                      >
                        <Ionicons
                          name={
                            positive
                              ? "trending-up"
                              : neutral
                                ? "remove"
                                : "trending-down"
                          }
                          size={17}
                          color={
                            positive
                              ? "#15803D"
                              : neutral
                                ? "#2623D3"
                                : "#B91C1C"
                          }
                        />
                      </View>

                      <View style={styles.empInfoContent}>
                        <Text style={styles.historyTitle}>
                          {item.description || "Reputation updated"}
                        </Text>

                        <Text style={styles.historyDate}>
                          {formatDate(item.created_at)}
                        </Text>

                        {item.score_after !== null &&
                        item.score_after !== undefined ? (
                          <Text style={styles.historyScoreAfter}>
                            Score after: {item.score_after}/100
                          </Text>
                        ) : null}
                      </View>

                      <Text
                        style={[
                          styles.historyPoints,
                          { color: pointColor },
                        ]}
                      >
                        {positive ? "+" : ""}
                        {points}
                      </Text>
                    </View>
                  );
                })
              )}
            </View>

            {/* Score Guide */}
            <View style={styles.reputationGuideCard}>
              <Text style={styles.reputationGuideTitle}>
                Reputation Score Guide
              </Text>

              <TierRow label="Highly Reliable" range="90–100" />
              <TierRow label="Reliable" range="75–89" />
              <TierRow label="Fair" range="60–74" />
              <TierRow label="Needs Improvement" range="40–59" />
              <TierRow label="Poor Reliability" range="0–39" />
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function SummaryCard({ label, value, color, background, icon }) {
  return (
    <View style={styles.reputationSummaryCard}>
      <View
        style={[
          styles.reputationSummaryIconBox,
          { backgroundColor: background },
        ]}
      >
        <MaterialCommunityIcons
          name={icon}
          size={17}
          color={color}
        />
      </View>

      <Text style={styles.reputationSummaryValue}>{value}</Text>

      <Text style={styles.reputationSummaryLabel}>{label}</Text>
    </View>
  );
}

function SectionHeader({ title, subtitle }) {
  return (
    <View style={styles.reputationSectionHeader}>
      <Text style={styles.reputationSectionTitle}>{title}</Text>

      <Text style={styles.reputationSectionSubtitle}>{subtitle}</Text>
    </View>
  );
}

function EmptyState({ message }) {
  return (
    <View style={styles.reputationEmptyBox}>
      <MaterialCommunityIcons
        name="clipboard-text-clock-outline"
        size={28}
        color="#A1AAC0"
      />

      <Text style={styles.reputationEmptyText}>{message}</Text>
    </View>
  );
}

function TierRow({ label, range }) {
  return (
    <View style={styles.tierRow}>
      <Text style={styles.tierLabel}>{label}</Text>

      <Text style={styles.tierRange}>{range}</Text>
    </View>
  );
}