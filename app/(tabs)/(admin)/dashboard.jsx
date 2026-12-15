import { Feather } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TopNav } from "../../../components/Navigations";
import adminStyles from "../../../components/adminStyles";
import { useAuth } from "../../../context/AuthContext";
import { supabase } from "../../../lib/supabase";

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

  if (error) {
    console.error("AdminDashboard decrypt_texts failed:", error);
    return new Map();
  }

  if (!Array.isArray(data)) {
    console.warn("AdminDashboard decrypt_texts returned non-array:", data);
    return new Map();
  }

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

function Stat({ icon, value, label, tint }) {
  return (
    <View style={local.stat}>
      <View style={[local.statIcon, { backgroundColor: tint + "22" }]}>
        <Feather name={icon} size={18} color={tint} />
      </View>
      <Text style={local.statValue}>{value}</Text>
      <Text style={local.statLabel}>{label}</Text>
    </View>
  );
}

export default function AdminDashboard() {
  const { currentUser } = useAuth();
  const [stats, setStats] = useState({
    users: 0,
    employers: 0,
    seekers: 0,
    pending: 0,
    verified: 0,
    rejected: 0,
  });
  const [displayName, setDisplayName] = useState("");
  const [displayEmail, setDisplayEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;

    const syncIdentity = async () => {
      const rawName = currentUser?.name || "";
      const rawEmail = currentUser?.email || "";

      const decryptedMap = await decryptValues([rawName, rawEmail]);
      if (!active) return;

      const resolvedName = resolveDecrypted(rawName, decryptedMap) || "";
      const resolvedEmail = resolveDecrypted(rawEmail, decryptedMap) || "";

      setDisplayName(resolvedName);
      setDisplayEmail(resolvedEmail);
    };

    syncIdentity();

    return () => {
      active = false;
    };
  }, [currentUser?.name, currentUser?.email]);

  const loadStats = async () => {
    setLoading(true);
    setErrorMessage("");

    try {
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, role");

      if (profilesError) throw profilesError;

      const { data: requests, error: requestsError } = await supabase
        .from("employer_verifications")
        .select("status, reviewed_by");

      if (requestsError) throw requestsError;

      const members = (profiles || []).filter(
        (user) => String(user.role).toLowerCase() !== "admin"
      );

      const employers = members.filter(
        (user) => String(user.role).toLowerCase() === "employer"
      );

      const seekers = members.filter(
        (user) => String(user.role).toLowerCase() === "job seeker"
      );

      const mine = (requests || []).filter(
        (request) => request.reviewed_by === currentUser?.id
      );

      setStats({
        users: members.length,
        employers: employers.length,
        seekers: seekers.length,
        pending: (requests || []).filter(
          (request) => request.status === "Pending"
        ).length,
        verified: mine.filter(
          (request) => request.status === "Verified"
        ).length,
        rejected: mine.filter(
          (request) => request.status === "Rejected"
        ).length,
      });
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadStats();
    }, [currentUser?.id])
  );

  const safeName =
    displayName && !displayName.startsWith("v1:") ? displayName.trim() : "";
  const firstName = safeName ? safeName.split(/\s+/)[0] : "Admin";
  const safeEmail =
    displayEmail && !displayEmail.startsWith("v1:")
      ? displayEmail.trim()
      : "";

  return (
    <SafeAreaView style={adminStyles.container} edges={["top"]}>
      <TopNav />
      <ScrollView
        contentContainerStyle={adminStyles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View>
          <Text style={adminStyles.title}>Welcome, {firstName}</Text>
          <Text style={adminStyles.subtitle}>
            {safeEmail
              ? `Administrator dashboard · ${safeEmail}`
              : "Administrator dashboard"}
          </Text>
        </View>

        {loading && <ActivityIndicator color="#2623D3" />}

        {!!errorMessage && (
          <Text style={{ color: "#E13F58" }}>{errorMessage}</Text>
        )}

        <View style={local.grid}>
          <Stat icon="users" value={stats.users} label="Total users" tint="#2623D3" />
          <Stat icon="briefcase" value={stats.employers} label="Employers" tint="#0E9F6E" />
          <Stat icon="user" value={stats.seekers} label="Job seekers" tint="#7C3AED" />
          <Stat icon="clock" value={stats.pending} label="Pending verification" tint="#B7791F" />
        </View>

        <Text style={adminStyles.sectionTitle}>Your activity</Text>
        <View style={adminStyles.card}>
          <View style={adminStyles.rowBetween}>
            <Text style={adminStyles.name}>Employers you verified</Text>
            <Text style={[adminStyles.name, { color: "#15803D" }]}>
              {stats.verified}
            </Text>
          </View>
          <View style={adminStyles.rowBetween}>
            <Text style={adminStyles.name}>Employers you rejected</Text>
            <Text style={[adminStyles.name, { color: "#E13F58" }]}>
              {stats.rejected}
            </Text>
          </View>
        </View>

        <Text style={adminStyles.sectionTitle}>Quick actions</Text>
        <TouchableOpacity
          style={[adminStyles.card, adminStyles.rowBetween]}
          onPress={() => router.push("/(tabs)/(admin)/verifications")}
        >
          <View style={adminStyles.row}>
            <Feather name="shield" size={20} color="#2623D3" />
            <View>
              <Text style={adminStyles.name}>Verify employers</Text>
              <Text style={adminStyles.meta}>
                {stats.pending} waiting for review
              </Text>
            </View>
          </View>
          <Feather name="chevron-right" size={20} color="#9AA6C1" />
        </TouchableOpacity>

        <TouchableOpacity
          style={[adminStyles.card, adminStyles.rowBetween]}
          onPress={() => router.push("/(tabs)/(admin)/users")}
        >
          <View style={adminStyles.row}>
            <Feather name="user-check" size={20} color="#2623D3" />
            <View>
              <Text style={adminStyles.name}>Manage users</Text>
              <Text style={adminStyles.meta}>
                View, suspend or re-activate accounts
              </Text>
            </View>
          </View>
          <Feather name="chevron-right" size={20} color="#9AA6C1" />
        </TouchableOpacity>
        <TouchableOpacity
          style={[adminStyles.card, adminStyles.rowBetween]}
          onPress={() => router.push("/(tabs)/(admin)/auditLogs")}
        >
          <View style={adminStyles.row}>
            <Feather name="activity" size={20} color="#2623D3" />
            <View>
              <Text style={adminStyles.name}>Security audit logs</Text>
              <Text style={adminStyles.meta}>
                Review login, logout & authentication events
              </Text>
            </View>
          </View>
          <Feather name="chevron-right" size={20} color="#9AA6C1" />
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const local = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  stat: {
    width: "47.8%",
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E7EBFA",
  },
  statIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  statValue: {
    fontSize: 24,
    fontWeight: "700",
    color: "#111C4B",
  },
  statLabel: {
    fontSize: 12,
    color: "#67759A",
    marginTop: 2,
  },
});