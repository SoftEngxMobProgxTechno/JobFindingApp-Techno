import { Feather } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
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

const ACTION_FILTERS = [
  "All",
  "login",
  "logout",
  "user_repeated_signup",
  "token_refreshed",
  "token_revoked",
];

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

function getActionBadge(action) {
  const act = String(action || "").toLowerCase();
  if (act === "login") {
    return { bg: "#E6F7EE", fg: "#15803D", label: "LOGIN" };
  }
  if (act === "logout") {
    return { bg: "#EEF2FF", fg: "#2623D3", label: "LOGOUT" };
  }
  if (act.includes("revoked") || act.includes("repeated")) {
    return { bg: "#FDE8EB", fg: "#E13F58", label: act.replaceAll("_", " ").toUpperCase() };
  }
  return { bg: "#FFF4DB", fg: "#B7791F", label: act.replaceAll("_", " ").toUpperCase() };
}

export default function AdminAuditLogs() {
  const [logs, setLogs] = useState([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const loadLogs = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setErrorMessage("");

    try {
      const { data, error } = await supabase.rpc("get_admin_audit_logs", {
        p_limit: 150,
      });

      if (error) throw error;
      setLogs(data || []);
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
        return String(item.action).toLowerCase() === filter.toLowerCase();
      })
      .filter((item) => {
        const text =
          `${item.actor_username || ""} ${item.action || ""} ${item.log_type || ""} ${item.id || ""}`.toLowerCase();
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
          <Text style={adminStyles.title}>Security Audit Logs</Text>
          <Text style={adminStyles.subtitle}>
            Monitor authentication activity, session events, and account access logs.
          </Text>
        </View>

        <TextInput
          style={adminStyles.search}
          placeholder="Search actor email, action, or log ID"
          placeholderTextColor="#9AA6C1"
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
        />

        <View style={adminStyles.chips}>
          {ACTION_FILTERS.map((item) => {
            const selected = filter === item;
            return (
              <TouchableOpacity
                key={item}
                style={[
                  adminStyles.chip,
                  selected && adminStyles.chipActive,
                ]}
                onPress={() => setFilter(item)}
              >
                <Text
                  style={[
                    adminStyles.chipText,
                    selected && adminStyles.chipTextActive,
                  ]}
                >
                  {item === "All" ? "All Events" : item.replaceAll("_", " ")}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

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
                {/* Table Header */}
                <View style={local.tableHeader}>
                  <Text style={[local.headerCell, { width: 155 }]}>TIMESTAMP</Text>
                  <Text style={[local.headerCell, { width: 150 }]}>ACTION</Text>
                  <Text style={[local.headerCell, { width: 210 }]}>ACTOR (USER)</Text>
                  <Text style={[local.headerCell, { width: 95 }]}>TYPE</Text>
                  <Text style={[local.headerCell, { width: 110 }]}>IP ADDRESS</Text>
                  <Text style={[local.headerCell, { width: 100 }]}>LOG ID</Text>
                </View>

                {/* Table Rows */}
                {visibleLogs.map((entry, idx) => {
                  const badge = getActionBadge(entry.action);
                  const isEven = idx % 2 === 0;

                  return (
                    <View
                      key={entry.id}
                      style={[
                        local.tableRow,
                        { backgroundColor: isEven ? "#FFFFFF" : "#F8F9FE" },
                      ]}
                    >
                      <Text style={[local.cellText, { width: 155, color: "#475569" }]}>
                        {formatTimestamp(entry.created_at)}
                      </Text>

                      <View style={{ width: 150, justifyContent: "center" }}>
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
                          { width: 210, fontWeight: "600", color: "#111C4B" },
                        ]}
                        numberOfLines={1}
                      >
                        {entry.actor_username}
                      </Text>

                      <Text
                        style={[
                          local.cellText,
                          { width: 95, textTransform: "capitalize", color: "#6876A6" },
                        ]}
                      >
                        {entry.log_type}
                      </Text>

                      <Text style={[local.cellText, { width: 110, color: "#6876A6" }]}>
                        {entry.ip_address || "N/A"}
                      </Text>

                      <Text
                        style={[
                          local.cellText,
                          { width: 100, fontFamily: "monospace", color: "#8994B4" },
                        ]}
                      >
                        {String(entry.id).slice(0, 8)}...
                      </Text>
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        )}

        <View style={local.footerRow}>
          <Feather name="lock" size={13} color="#8994B4" />
          <Text style={local.footerNote}>
            Showing {visibleLogs.length} immutable security events from auth.audit_log_entries
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const local = StyleSheet.create({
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
  cellText: {
    fontSize: 12,
    paddingRight: 8,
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
});