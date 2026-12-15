import { Feather } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TopNav } from "../../../components/Navigations";
import adminStyles from "../../../components/adminStyles";
import { supabase } from "../../../lib/supabase";

const TYPE_FILTERS = [
  { key: "All", label: "All Events" },
  { key: "auth", label: "Auth & Session" },
  { key: "security", label: "Security" },
  { key: "admin", label: "Admin" },
  { key: "job", label: "Jobs" },
  { key: "application", label: "Applications" },
  { key: "profile", label: "Profiles" },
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

function formatTimestamp(ts) {
  if (!ts) return "—";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "—";

  return d.toLocaleString("en-PH", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatRoleLabel(role) {
  const r = String(role || "").toLowerCase();
  if (r === "admin") return "Admin";
  if (r === "employer") return "Employer";
  if (r === "job seeker" || r === "jobseeker") return "Job Seeker";
  if (r === "system") return "System";
  return "User";
}

function getActionBadge(action) {
  const act = String(action || "").toLowerCase();
  if (
    act === "login" ||
    act === "employer_verified" ||
    act === "account_reactivated" ||
    act === "job_created"
  ) {
    return {
      bg: "#E6F7EE",
      fg: "#15803D",
      label: act.replaceAll("_", " ").toUpperCase(),
    };
  }
  if (act === "logout" || act === "application_submitted") {
    return {
      bg: "#EEF2FF",
      fg: "#2623D3",
      label: act.replaceAll("_", " ").toUpperCase(),
    };
  }
  if (
    act.includes("revoked") ||
    act.includes("repeated") ||
    act.includes("failed") ||
    act.includes("suspended") ||
    act.includes("rejected") ||
    act.includes("deleted")
  ) {
    return {
      bg: "#FDE8EB",
      fg: "#E13F58",
      label: act.replaceAll("_", " ").toUpperCase(),
    };
  }
  return {
    bg: "#FFF4DB",
    fg: "#B7791F",
    label: act.replaceAll("_", " ").toUpperCase() || "EVENT",
  };
}

function getInitials(nameOrEmail) {
  const cleaned = String(nameOrEmail || "").trim();
  if (!cleaned) return "SY";
  const base = cleaned.includes("@") ? cleaned.split("@")[0] : cleaned;
  const parts = base.replace(/[._-]+/g, " ").split(/\s+/).filter(Boolean);
  return (
    parts
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "US"
  );
}

function ActorCell({ entry }) {
  const [imgError, setImgError] = useState(false);

  const isSystem = String(entry.actor_role || "").toLowerCase() === "system";
  const email =
    entry.actor_username ||
    (isSystem ? "Automated System Process" : "Unknown email");
  const fullName =
    entry.actor_name ||
    (isSystem
      ? "System"
      : email.includes("@")
      ? email.split("@")[0]
      : "Unknown User");
  const avatarUrl =
    typeof entry.actor_avatar_url === "string" && entry.actor_avatar_url.trim()
      ? entry.actor_avatar_url.trim()
      : null;

  const showAvatar = Boolean(avatarUrl) && !imgError;

  return (
    <View style={[local.actorCell, { width: 255 }]}>
      <View
        style={[
          local.avatarBox,
          {
            backgroundColor: showAvatar
              ? "transparent"
              : isSystem
              ? "#E2E8F0"
              : "#FFD166",
          },
        ]}
      >
        {showAvatar ? (
          <Image
            source={{ uri: avatarUrl }}
            style={local.avatarImg}
            resizeMode="cover"
            onError={() => setImgError(true)}
          />
        ) : isSystem ? (
          <Feather name="cpu" size={16} color="#334155" />
        ) : (
          <Text style={local.avatarInitials}>
            {getInitials(fullName || email)}
          </Text>
        )}
      </View>

      <View style={local.actorMeta}>
        <View style={local.actorNameRow}>
          <Text style={local.actorName} numberOfLines={1}>
            {fullName}
          </Text>
          <View style={local.rolePill}>
            <Text style={local.rolePillText}>
              {formatRoleLabel(entry.actor_role)}
            </Text>
          </View>
        </View>
        <Text style={local.actorEmail} numberOfLines={1}>
          {email}
        </Text>
      </View>
    </View>
  );
}

function DetailField({ label, value, mono = false }) {
  return (
    <View style={local.modalField}>
      <Text style={local.modalFieldLabel}>{label}</Text>
      <Text
        selectable
        style={[
          local.modalFieldValue,
          mono && { fontFamily: "monospace", fontSize: 12 },
        ]}
      >
        {value || "—"}
      </Text>
    </View>
  );
}

export default function AdminAuditLogs() {
  const [logs, setLogs] = useState([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [selectedLog, setSelectedLog] = useState(null);

  const loadLogs = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setErrorMessage("");

    try {
      const { data, error } = await supabase.rpc("get_admin_audit_logs", {
        p_limit: 150,
      });

      if (error) throw error;

      const rawRows = Array.isArray(data) ? data : [];
      const decryptedMap = await decryptValues(
        rawRows.flatMap((row) => [row.actor_name, row.actor_username])
      );

      const enriched = rawRows.map((row) => {
        const decryptedName = resolveDecrypted(row.actor_name || "", decryptedMap);
        const decryptedEmail = resolveDecrypted(
          row.actor_username || "",
          decryptedMap
        );

        return {
          ...row,
          actor_name: decryptedName || "",
          actor_username: decryptedEmail || "",
          actor_avatar_url: resolveAvatarUrl(row.actor_avatar_url),
        };
      });

      setLogs(enriched);
    } catch (error) {
      setErrorMessage(error.message || "Unable to load audit logs.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadLogs();
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadLogs(false);
  };

  const visibleLogs = useMemo(() => {
    return logs
      .filter((item) => {
        if (filter === "All") return true;
        const type = String(item.log_type || "").toLowerCase();
        if (filter === "auth") {
          return type === "auth" || type === "token" || type === "user";
        }
        return type === filter.toLowerCase();
      })
      .filter((item) => {
        const text = `${item.actor_name || ""} ${item.actor_username || ""} ${
          item.actor_role || ""
        } ${item.action || ""} ${item.log_type || ""} ${item.id || ""} ${
          item.target_id || ""
        }`.toLowerCase();
        return text.includes(query.trim().toLowerCase());
      });
  }, [logs, filter, query]);

  return (
    <SafeAreaView style={adminStyles.container} edges={["top"]}>
      <TopNav />

      <ScrollView
        contentContainerStyle={adminStyles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View>
          <Text style={adminStyles.title}>Security & Activity Audit Logs</Text>
          <Text style={adminStyles.subtitle}>
            Tap any log row to inspect full actor metadata, target IDs, and event payload.
          </Text>
        </View>

        <TextInput
          style={adminStyles.search}
          placeholder="Search actor name, email, role, action, or log ID"
          placeholderTextColor="#9AA6C1"
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={local.chipScroll}
        >
          {TYPE_FILTERS.map((item) => {
            const selected = filter === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                style={[
                  adminStyles.chip,
                  selected && adminStyles.chipActive,
                ]}
                onPress={() => setFilter(item.key)}
              >
                <Text
                  style={[
                    adminStyles.chipText,
                    selected && adminStyles.chipTextActive,
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {loading && (
          <ActivityIndicator
            size="large"
            color="#2623D3"
            style={{ marginTop: 20 }}
          />
        )}

        {!!errorMessage && (
          <View style={adminStyles.card}>
            <Text style={{ color: "#E13F58" }}>{errorMessage}</Text>
            <TouchableOpacity onPress={() => loadLogs()}>
              <Text style={{ color: "#2623D3", marginTop: 10, fontWeight: "600" }}>
                Try again
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {!loading && !errorMessage && visibleLogs.length === 0 && (
          <Text style={adminStyles.empty}>
            No audit log entries match your filter.
          </Text>
        )}

        {!loading && !errorMessage && visibleLogs.length > 0 && (
          <View style={local.tableWrapper}>
            <ScrollView horizontal showsHorizontalScrollIndicator={true}>
              <View>
                {/* Column Order: Actor - Timestamp - Action - Type - IP Address */}
                <View style={local.tableHeader}>
                  <Text style={[local.headerCell, { width: 255 }]}>ACTOR</Text>
                  <Text style={[local.headerCell, { width: 155 }]}>TIMESTAMP</Text>
                  <Text style={[local.headerCell, { width: 175 }]}>ACTION</Text>
                  <Text style={[local.headerCell, { width: 100 }]}>TYPE</Text>
                  <Text style={[local.headerCell, { width: 115 }]}>IP ADDRESS</Text>
                </View>

                {visibleLogs.map((entry, idx) => {
                  const badge = getActionBadge(entry.action);
                  const isEven = idx % 2 === 0;

                  return (
                    <TouchableOpacity
                      key={`${entry.id}-${idx}`}
                      activeOpacity={0.75}
                      onPress={() => setSelectedLog(entry)}
                      style={[
                        local.tableRow,
                        { backgroundColor: isEven ? "#FFFFFF" : "#F8F9FE" },
                      ]}
                    >
                      <ActorCell entry={entry} />

                      <Text
                        style={[
                          local.cellText,
                          { width: 155, color: "#475569" },
                        ]}
                      >
                        {formatTimestamp(entry.created_at)}
                      </Text>

                      <View style={{ width: 175, justifyContent: "center" }}>
                        <View
                          style={[
                            local.actionBadge,
                            { backgroundColor: badge.bg },
                          ]}
                        >
                          <Text
                            style={[local.actionBadgeText, { color: badge.fg }]}
                            numberOfLines={1}
                          >
                            {badge.label}
                          </Text>
                        </View>
                      </View>

                      <Text
                        style={[
                          local.cellText,
                          {
                            width: 100,
                            textTransform: "capitalize",
                            color: "#6876A6",
                          },
                        ]}
                      >
                        {entry.log_type || "—"}
                      </Text>

                      <View style={[local.ipCell, { width: 115 }]}>
                        <Text
                          style={[local.cellText, { color: "#6876A6" }]}
                          numberOfLines={1}
                        >
                          {entry.ip_address || "—"}
                        </Text>
                        <Feather name="chevron-right" size={14} color="#9AA6C1" />
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        )}

        <View style={local.footerRow}>
          <Feather name="lock" size={13} color="#8994B4" />
          <Text style={local.footerNote}>
            Showing {visibleLogs.length} immutable security & platform audit events
          </Text>
        </View>
      </ScrollView>

      {/* Tap-to-Inspect Log Detail Modal */}
      <Modal
        visible={Boolean(selectedLog)}
        animationType="slide"
        transparent
        onRequestClose={() => setSelectedLog(null)}
      >
        <View style={local.modalBackdrop}>
          <View style={local.modalCard}>
            <View style={local.modalHeader}>
              <Text style={local.modalTitle}>Audit Log Details</Text>
              <TouchableOpacity
                onPress={() => setSelectedLog(null)}
                hitSlop={10}
              >
                <Feather name="x" size={22} color="#111C4B" />
              </TouchableOpacity>
            </View>

            {selectedLog && (
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ gap: 12, paddingBottom: 12 }}
              >
                <DetailField
                  label="Action"
                  value={String(selectedLog.action || "—").replaceAll("_", " ").toUpperCase()}
                />
                <DetailField
                  label="Timestamp"
                  value={formatTimestamp(selectedLog.created_at)}
                />
                <DetailField
                  label="Actor Name"
                  value={selectedLog.actor_name || formatRoleLabel(selectedLog.actor_role)}
                />
                <DetailField
                  label="Actor Email / Username"
                  value={selectedLog.actor_username || "—"}
                />
                <DetailField
                  label="Actor Role"
                  value={formatRoleLabel(selectedLog.actor_role)}
                />
                <DetailField
                  label="Event Type"
                  value={selectedLog.log_type || "—"}
                />
                <DetailField
                  label="IP Address"
                  value={selectedLog.ip_address || "Not captured (mobile / proxy)"}
                />
                <DetailField
                  label="Log ID"
                  value={selectedLog.id}
                  mono
                />
                <DetailField
                  label="Actor ID"
                  value={selectedLog.actor_id || "—"}
                  mono
                />
                <DetailField
                  label="Target"
                  value={
                    selectedLog.target_table
                      ? `${selectedLog.target_table}${
                          selectedLog.target_id ? ` (${selectedLog.target_id})` : ""
                        }`
                      : "—"
                  }
                  mono
                />
                <View style={local.modalField}>
                  <Text style={local.modalFieldLabel}>Event Payload (JSON)</Text>
                  <View style={local.payloadBox}>
                    <Text selectable style={local.payloadText}>
                      {JSON.stringify(selectedLog.payload || {}, null, 2)}
                    </Text>
                  </View>
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const local = StyleSheet.create({
  chipScroll: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 2,
  },
  tableWrapper: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E7EBFA",
    overflow: "hidden",
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#2623D3",
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: "center",
  },
  headerCell: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#EEF0F8",
  },
  actorCell: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingRight: 10,
  },
  avatarBox: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    flexShrink: 0,
  },
  avatarImg: {
    width: "100%",
    height: "100%",
  },
  avatarInitials: {
    color: "#111C4B",
    fontSize: 12,
    fontWeight: "800",
  },
  actorMeta: {
    flex: 1,
    justifyContent: "center",
  },
  actorNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  actorName: {
    fontSize: 12,
    fontWeight: "700",
    color: "#111C4B",
    flexShrink: 1,
  },
  rolePill: {
    backgroundColor: "#EEF2FF",
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  rolePillText: {
    fontSize: 9,
    fontWeight: "700",
    color: "#2623D3",
  },
  actorEmail: {
    fontSize: 11,
    color: "#6876A6",
    marginTop: 2,
  },
  cellText: {
    fontSize: 12,
    paddingRight: 8,
  },
  ipCell: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  actionBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  actionBadgeText: {
    fontSize: 10,
    fontWeight: "800",
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 4,
  },
  footerNote: {
    fontSize: 11,
    color: "#8994B4",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.5)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: "85%",
    gap: 14,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#EEF0F8",
    paddingBottom: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#111C4B",
  },
  modalField: {
    gap: 3,
  },
  modalFieldLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#6876A6",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  modalFieldValue: {
    fontSize: 13,
    color: "#111C4B",
    fontWeight: "500",
  },
  payloadBox: {
    backgroundColor: "#F8F9FE",
    borderWidth: 1,
    borderColor: "#E7EBFA",
    borderRadius: 10,
    padding: 12,
    marginTop: 4,
  },
  payloadText: {
    fontFamily: "monospace",
    fontSize: 11,
    color: "#334155",
  },
});