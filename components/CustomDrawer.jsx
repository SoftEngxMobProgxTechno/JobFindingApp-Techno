import { Feather, Octicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import styles from "./drawerStyles";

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
    console.error("CustomDrawer decrypt_texts failed:", error);
    return new Map();
  }

  if (!Array.isArray(data)) {
    console.warn("CustomDrawer decrypt_texts returned non-array:", data);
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

export default function CustomDrawer(props) {
  const router = useRouter();
  const { currentUser, logout } = useAuth();

  const [verificationStatus, setVerificationStatus] =
    useState(null);
  const [displayName, setDisplayName] = useState("");
  const [displayEmail, setDisplayEmail] = useState("");

  const isAdmin =
    String(currentUser?.role || "").toLowerCase() === "admin";

  const isEmployer =
    String(currentUser?.role || "")
      .toLowerCase()
      .includes("employer");

  const drawerOpen =
    props.state?.history?.some(
      (item) => item.type === "drawer"
    ) || false;

  useEffect(() => {
    let active = true;

    const syncDecryptedIdentity = async () => {
      const rawCompany = currentUser?.companyName || "";
      const rawName = currentUser?.name || "";
      const rawEmail = currentUser?.email || "";

      const decryptedMap = await decryptValues([
        rawCompany,
        rawName,
        rawEmail,
      ]);

      if (!active) return;

      const resolvedCompany = resolveDecrypted(rawCompany, decryptedMap);
      const resolvedName = resolveDecrypted(rawName, decryptedMap);
      const resolvedEmail = resolveDecrypted(rawEmail, decryptedMap);

      const chosenName =
        (isEmployer && resolvedCompany) ||
        resolvedName ||
        "Your Account";

      setDisplayName(chosenName);
      setDisplayEmail(resolvedEmail || "");
    };

    syncDecryptedIdentity();

    return () => {
      active = false;
    };
  }, [
    currentUser?.companyName,
    currentUser?.name,
    currentUser?.email,
    isEmployer,
    drawerOpen,
  ]);

  const name = displayName || "Your Account";
  const email = displayEmail || "";

  const initials =
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "YA";

  useEffect(() => {
    if (!isEmployer || !currentUser?.id) {
      setVerificationStatus(null);
      return;
    }

    let active = true;

    const loadVerification = async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("verification_status")
        .eq("id", currentUser.id)
        .single();

      if (!active) return;

      if (error) {
        setVerificationStatus(null);
        return;
      }

      setVerificationStatus(
        data?.verification_status || "Unverified"
      );
    };

    loadVerification();

    return () => {
      active = false;
    };
  }, [currentUser?.id, isEmployer, drawerOpen]);

  const normalizedStatus = String(
    verificationStatus || ""
  ).toLowerCase();

  const getVerificationBadge = () => {
    switch (normalizedStatus) {
      case "verified":
        return {
          label: "Verified",
          color: "#15803D",
          background: "#DCFCE7",
          icon: "check-circle",
        };

      case "pending":
        return {
          label: "Pending",
          color: "#B45309",
          background: "#FEF3C7",
          icon: "clock",
        };

      case "rejected":
        return {
          label: "Rejected",
          color: "#B91C1C",
          background: "#FEE2E2",
          icon: "x-circle",
        };

      default:
        return {
          label: "Unverified",
          color: "#64748B",
          background: "#F1F5F9",
          icon: "alert-circle",
        };
    }
  };

  const badge = getVerificationBadge();

  const handleLogout = async () => {
    props.navigation.closeDrawer();

    try {
      const result = await logout();

      if (result?.success === false) {
        throw new Error(
          result.message || "Unable to log out."
        );
      }

      router.replace("/login");
    } catch (error) {
      Alert.alert(
        "Logout Failed",
        error.message || "Please try again."
      );
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Brand */}
        <View style={styles.brandRow}>
          <Image
            source={require("../assets/images/inJob-horizontal-dark.png")}
            style={styles.logo}
            resizeMode="contain"
          />

          <TouchableOpacity
            onPress={() => props.navigation.closeDrawer()}
            accessibilityLabel="Close menu"
          >
            <Feather
              name="x"
              size={23}
              color="#111C4B"
            />
          </TouchableOpacity>
        </View>

        <Text style={styles.tagline}>
          Find your next opportunity
        </Text>

        {/* Account Information */}
        <View style={styles.accountRow}>
          <View
            style={[
              styles.avatar,
              {
                overflow: "hidden",
                backgroundColor: currentUser?.avatar_url ? "transparent" : "#FFD166",
                justifyContent: "center",
                alignItems: "center",
              },
            ]}
          >
            {currentUser?.avatar_url ? (
              <Image
                source={{ uri: currentUser.avatar_url }}
                style={{ width: "100%", height: "100%" }}
              />
            ) : (
              <Text style={{ color: "#111C4B", fontSize: 15, fontWeight: "800" }}>
                {initials}
              </Text>
            )}
          </View>

          <View
            style={[
              styles.accountInfo,
              { flex: 1, minWidth: 0 },
            ]}
          >
            <View style={localStyles.nameContainer}>
              <Text style={localStyles.accountName}>
                {name}
              </Text>

              {isEmployer && (
                <View
                  style={[
                    localStyles.verificationBadge,
                    {
                      backgroundColor: badge.background,
                    },
                  ]}
                >
                  <Feather
                    name={badge.icon}
                    size={11}
                    color={badge.color}
                  />

                  <Text
                    style={[
                      localStyles.badgeText,
                      { color: badge.color },
                    ]}
                  >
                    {badge.label}
                  </Text>
                </View>
              )}
            </View>

            <Text style={styles.role}>
              {isAdmin
                ? "Administrator"
                : isEmployer
                ? "Employer"
                : "Job Seeker"}
            </Text>

            {!!email && (
              <Text
                style={styles.email}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {email}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.divider} />

        {/* Logout */}
        <TouchableOpacity
          style={styles.menuItem}
          onPress={handleLogout}
        >
          <Feather
            name="log-out"
            size={21}
            color="#E13F58"
          />

          <Text style={styles.logoutText}>
            Log Out
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Footer */}
      <View style={styles.footer}>
        <Octicons
          name="briefcase"
          size={24}
          color="#2623D3"
        />

        <Text style={styles.footerText}>
          More opportunities. A brighter future.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const localStyles = StyleSheet.create({
  nameContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 7,
    rowGap: 5,
    width: "100%",
  },

  accountName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111C4B",
    flexShrink: 1,
  },

  verificationBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
    flexShrink: 0,
  },

  badgeText: {
    fontSize: 10,
    fontWeight: "700",
  },
});