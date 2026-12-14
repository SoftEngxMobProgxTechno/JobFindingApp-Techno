import {
  Feather,
  FontAwesome6,
  Ionicons,
  MaterialCommunityIcons,
  Octicons,
} from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getTimeAgo } from "../../../components/JobCard";
import styles from "../../../components/stylesIn";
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

const SUGGESTED_SKILLS = [
  "React Native",
  "React.js",
  "Node.js",
  "TypeScript",
  "JavaScript",
  "UI/UX Design",
  "Figma",
  "Python",
  "PostgreSQL",
  "Flutter",
  "Tailwind CSS",
];

const SUGGESTED_REQUIREMENTS = [
  "Bachelor's Degree in IT/CS",
  "2+ Years Experience",
  "Strong Portfolio",
  "Good Communication Skills",
  "Problem Solving Mindset",
  "Team Collaboration",
];

const EMPLOYMENT_TYPES = ["Full-Time", "Part-Time", "Contract", "Internship"];

function parseSalary(salaryStr) {
  if (!salaryStr) return { amount: "Negotiable", interval: "" };

  const match = String(salaryStr).match(/^(.*?)(\s*(?:\/|per)\s*[a-zA-Z]+)$/i);

  if (match) {
    return {
      amount: match[1].trim(),
      interval: match[2].trim(),
    };
  }

  return { amount: String(salaryStr).trim(), interval: "" };
}

function parseSalaryRangeForEdit(salaryStr) {
  if (!salaryStr || String(salaryStr).toLowerCase() === "negotiable") {
    return { min: "", max: "", interval: "mo" };
  }

  const raw = String(salaryStr);
  const intervalMatch = raw.match(/\/\s*(mo|yr)\b/i);
  const interval = intervalMatch ? intervalMatch[1].toLowerCase() : "mo";

  const withoutInterval = raw.replace(/\/\s*[a-zA-Z]+\s*$/i, "").trim();
  const numberMatches = withoutInterval.match(/\d+(?:\.\d+)?\s*[kK]?/g) || [];

  const parseToken = (token) => {
    const cleaned = token.replace(/,/g, "").trim();
    if (/k$/i.test(cleaned)) {
      const num = parseFloat(cleaned.replace(/k$/i, ""));
      return Number.isFinite(num) ? String(num * 1000) : "";
    }
    const num = parseFloat(cleaned);
    return Number.isFinite(num) ? String(num) : "";
  };

  if (numberMatches.length >= 2) {
    return {
      min: parseToken(numberMatches[0]),
      max: parseToken(numberMatches[1]),
      interval,
    };
  }

  if (numberMatches.length === 1) {
    const single = parseToken(numberMatches[0]);
    return { min: single, max: single, interval };
  }

  return { min: "", max: "", interval };
}

function formatSalaryRange(minVal, maxVal, interval) {
  const formatVal = (val) => {
    if (val >= 1000) {
      const inK = val / 1000;
      return Number.isInteger(inK) ? `${inK}k` : `${inK.toFixed(1)}k`;
    }
    return `${val}`;
  };

  const formattedResult =
    minVal === maxVal
      ? `₱${formatVal(minVal)}`
      : `₱${formatVal(minVal)} - ${formatVal(maxVal)}`;

  const activeInterval = interval === "yr" ? "yr" : "mo";
  return `${formattedResult} / ${activeInterval}`;
}

function splitToList(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (!value) return [];
  return String(value)
    .split(/,|\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function EmployerJobDetails() {
  const { id } = useLocalSearchParams();
  const router = useRouter();

  const [job, setJob] = useState(null);
  const [companyName, setCompanyName] = useState("My Company");
  const [companyAvatar, setCompanyAvatar] = useState(null);
  const [applicantsCount, setApplicantsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Edit Modal State
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [position, setPosition] = useState("Full-Time");
  const [salaryMin, setSalaryMin] = useState("");
  const [salaryMax, setSalaryMax] = useState("");
  const [salaryInterval, setSalaryInterval] = useState("mo");
  const [status, setStatus] = useState("Open");
  const [description, setDescription] = useState("");

  // Requirements & Skills Pills State
  const [reqInput, setReqInput] = useState("");
  const [selectedRequirements, setSelectedRequirements] = useState([]);
  const [skillInput, setSkillInput] = useState("");
  const [selectedSkills, setSelectedSkills] = useState([]);

  const syncFormFromJob = (jobRecord) => {
    const parsedRange = parseSalaryRangeForEdit(jobRecord?.salary);
    const normalizedStatus =
      String(jobRecord?.status || "Open").toLowerCase() === "closed"
        ? "Closed"
        : "Open";

    setTitle(jobRecord?.title || "");
    setLocation(jobRecord?.location || "");
    setPosition(jobRecord?.job_type || "Full-Time");
    setSalaryMin(parsedRange.min);
    setSalaryMax(parsedRange.max);
    setSalaryInterval(parsedRange.interval);
    setStatus(normalizedStatus);
    setDescription(jobRecord?.description || "");
    setReqInput("");
    setSelectedRequirements(splitToList(jobRecord?.requirements));
    setSkillInput("");
    setSelectedSkills(splitToList(jobRecord?.skills));
  };

  const fetchJobDetails = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");
    setCompanyName("My Company");
    setCompanyAvatar(null);

    try {
      const { data: jobData, error: jobError } = await supabase
        .from("jobLists")
        .select(
          `
          *,
          profiles:employer_id (
            name,
            avatar_url
          )
        `
        )
        .eq("id", id)
        .maybeSingle();

      if (jobError) throw jobError;

      if (!jobData) {
        setJob(null);
        return;
      }

      setJob(jobData);
      syncFormFromJob(jobData);

      let verificationCompany = null;
      const resolvedAvatar = jobData.profiles?.avatar_url || null;

      if (jobData.employer_id) {
        const { data: verificationData, error: verificationError } =
          await supabase
            .from("employer_verifications")
            .select("company_name")
            .eq("employer_id", jobData.employer_id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();

        if (!verificationError && verificationData?.company_name) {
          verificationCompany = verificationData.company_name;
        }
      }

      const decryptedMap = await decryptValues([
        verificationCompany,
        jobData.profiles?.name,
      ]);

      const resolvedCompany =
        resolveDecrypted(verificationCompany, decryptedMap) ||
        resolveDecrypted(jobData.profiles?.name, decryptedMap) ||
        "My Company";

      const { count, error: appsError } = await supabase
        .from("applications")
        .select("id", { count: "exact", head: true })
        .eq("job_id", jobData.id);

      setCompanyName(resolvedCompany);
      setCompanyAvatar(resolvedAvatar);
      setApplicantsCount(!appsError && typeof count === "number" ? count : 0);
    } catch (error) {
      setErrorMessage(error.message || "Unable to load job details.");
      setJob(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      if (id) {
        fetchJobDetails();
      } else {
        setJob(null);
        setLoading(false);
      }
    }, [id, fetchJobDetails])
  );

  const handleAddRequirement = (reqToAdd) => {
    const formatted = reqToAdd.trim();
    if (formatted && !selectedRequirements.includes(formatted)) {
      setSelectedRequirements((prev) => [...prev, formatted]);
    }
    setReqInput("");
  };

  const handleRemoveRequirement = (reqToRemove) => {
    setSelectedRequirements((prev) => prev.filter((r) => r !== reqToRemove));
  };

  const handleAddSkill = (skillToAdd) => {
    const formatted = skillToAdd.trim();
    if (formatted && !selectedSkills.includes(formatted)) {
      setSelectedSkills((prev) => [...prev, formatted]);
    }
    setSkillInput("");
  };

  const handleRemoveSkill = (skillToRemove) => {
    setSelectedSkills((prev) => prev.filter((s) => s !== skillToRemove));
  };

  const handleUpdateJob = async () => {
    if (saving || !job) return;

    if (
      !title.trim() ||
      !location.trim() ||
      !description.trim() ||
      !salaryMin.trim() ||
      !salaryMax.trim()
    ) {
      Alert.alert(
        "Missing Fields",
        "Please fill in the job title, location, salary range, and description."
      );
      return;
    }

    const cleanMinStr = salaryMin.replace(/[^0-9.]/g, "");
    const cleanMaxStr = salaryMax.replace(/[^0-9.]/g, "");
    const min = Number(cleanMinStr);
    const max = Number(cleanMaxStr);

    if (
      !Number.isFinite(min) ||
      !Number.isFinite(max) ||
      min < 0 ||
      max < min
    ) {
      Alert.alert(
        "Invalid Salary",
        "Enter a valid minimum and maximum salary."
      );
      return;
    }

    const finalSalaryString = formatSalaryRange(min, max, salaryInterval);

    setSaving(true);
    try {
      const { data: updatedRow, error } = await supabase
        .from("jobLists")
        .update({
          title: title.trim(),
          location: location.trim(),
          job_type: position,
          salary: finalSalaryString,
          status,
          description: description.trim(),
          requirements: selectedRequirements.join(", "),
          skills: selectedSkills.join(", "),
        })
        .eq("id", job.id)
        .select("*")
        .single();

      if (error) throw error;

      setJob((prev) => ({
        ...prev,
        ...updatedRow,
      }));
      setEditModalVisible(false);
      Alert.alert("Updated", "Job listing updated successfully.");
    } catch (error) {
      Alert.alert("Error", error.message || "Unable to update job listing.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteJob = () => {
    if (!job || deleting) return;

    Alert.alert(
      "Delete Job Listing",
      "Are you sure you want to remove this job posting? This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setDeleting(true);
            try {
              const { error } = await supabase
                .from("jobLists")
                .update({ is_archived: true })
                .eq("id", job.id);

              if (error) throw error;

              Alert.alert("Deleted", "Job position removed.");
              router.back();
            } catch (error) {
              Alert.alert(
                "Error",
                error.message || "Unable to delete job posting."
              );
            } finally {
              setDeleting(false);
            }
          },
        },
      ]
    );
  };

  const matchingReqSuggestions =
    reqInput.trim().length > 0
      ? SUGGESTED_REQUIREMENTS.filter(
          (r) =>
            r.toLowerCase().includes(reqInput.toLowerCase()) &&
            !selectedRequirements.includes(r)
        )
      : [];

  const matchingSkillSuggestions =
    skillInput.trim().length > 0
      ? SUGGESTED_SKILLS.filter(
          (s) =>
            s.toLowerCase().includes(skillInput.toLowerCase()) &&
            !selectedSkills.includes(s)
        )
      : [];

  const requirementsList = splitToList(job?.requirements);
  const skillsList = splitToList(job?.skills);

  const companyInitials =
    companyName
      .split(" ")
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "CO";

  const { amount: salaryAmount, interval: salaryIntervalLabel } = parseSalary(
    job?.salary
  );
  const isOpen = String(job?.status || "open").toLowerCase() === "open";
  const hasApplicants = applicantsCount > 0;
  const applicantsButtonLabel = hasApplicants
    ? `${applicantsCount} Total Applicants`
    : "No Applicants";

  return (
    <SafeAreaView
      style={[styles.detailsContainer, { backgroundColor: "#2623D3" }]}
      edges={["top", "bottom"]}
    >
      <StatusBar barStyle="light-content" backgroundColor="#2623D3" />

      {/* Top Banner */}
      <View style={styles.detailsHeaderBanner}>
        <TouchableOpacity
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Feather name="arrow-left" size={22} color="#FFFFFF" />
        </TouchableOpacity>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          {job ? (
            <>
              <TouchableOpacity
                onPress={() => {
                  syncFormFromJob(job);
                  setEditModalVisible(true);
                }}
                accessibilityRole="button"
                accessibilityLabel="Edit job"
              >
                <Feather name="edit-2" size={19} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleDeleteJob}
                disabled={deleting}
                accessibilityRole="button"
                accessibilityLabel="Delete job"
              >
                <Feather name="trash-2" size={19} color="#FCA5A5" />
              </TouchableOpacity>
            </>
          ) : (
            <View style={{ width: 22 }} />
          )}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.detailsScrollContent}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <ActivityIndicator
            size="large"
            color="#FFFFFF"
            style={{ marginTop: 40 }}
          />
        ) : !job ? (
          <View
            style={[
              styles.detailsPanel,
              {
                borderWidth: 1,
                borderColor: "#EEF0F8",
              },
            ]}
          >
            <Text style={styles.detailsTitle}>Job not found</Text>
            <Text style={styles.detailsBody}>
              {errorMessage || "This job posting is unavailable."}
            </Text>
          </View>
        ) : (
          <View style={styles.jobDetailsCard}>
            {/* Overlapping Company Avatar */}
            <View
              style={[
                styles.jobDetailsPfp,
                {
                  overflow: "hidden",
                  backgroundColor: companyAvatar ? "transparent" : "#FFD166",
                },
              ]}
            >
              {companyAvatar ? (
                <Image
                  source={{ uri: companyAvatar }}
                  style={{ width: "100%", height: "100%" }}
                />
              ) : (
                <Text
                  style={[styles.jobDetailsInitialText, { color: "#111C4B" }]}
                >
                  {companyInitials}
                </Text>
              )}
            </View>

            {/* Status Pill */}
            <View
              style={{
                backgroundColor: isOpen ? "#ccf2e0" : "#ffd3d3",
                paddingHorizontal: 18,
                paddingVertical: 12,
                borderTopEndRadius: 20,
                borderBottomStartRadius: 20,
                alignSelf: "flex-end",
              }}
            >
              <Text
                style={{
                  color: isOpen ? "#166534" : "#991B1B",
                  fontSize: 12,
                  fontWeight: "700",
                }}
              >
                {String(job.status || "OPEN").toUpperCase()}
              </Text>
            </View>

            <Text style={styles.jobDetailsTitle}>{job.title}</Text>
            <Text style={styles.jobDetailsCompany}>{companyName}</Text>

            {/* Location and Time Ago */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                alignSelf: "center",
                marginTop: 4,
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
              >
                <FontAwesome6 name="location-dot" size={13} color="#7D87A0" />
                <Text style={{ color: "#7D87A0", fontSize: 13 }}>
                  {job.location}
                </Text>
              </View>

              <Text style={{ color: "#4947E8" }}>•</Text>

              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
              >
                <Octicons name="clock-fill" size={12} color="#7D87A0" />
                <Text style={{ color: "#7D87A0", fontSize: 13 }}>
                  {getTimeAgo(job.created_at)}
                </Text>
              </View>
            </View>

            <View
              style={{
                flexDirection: "column",
                gap: 12,
                padding: 12,
                alignItems: "stretch",
                marginTop: 8,
              }}
            >
              {/* Salary and Employment Type */}
              <View style={styles.detailsStatsRow}>
                <View style={styles.detailsStatBox}>
                  <View style={styles.detailsStatIconBox}>
                    <MaterialCommunityIcons
                      name="wallet-outline"
                      size={20}
                      color="#2623D3"
                    />
                  </View>

                  <View style={styles.textCont}>
                    <Text style={styles.detailsStatLabel}>Salary</Text>
                    <Text style={styles.detailsStatValue}>
                      {salaryAmount}
                      {!!salaryIntervalLabel && (
                        <Text
                          style={{
                            fontSize: 11,
                            color: "#8590A5",
                            fontWeight: "400",
                          }}
                        >
                          {" "}
                          {salaryIntervalLabel}
                        </Text>
                      )}
                    </Text>
                  </View>
                </View>

                <View style={styles.detailsStatBox}>
                  <View style={styles.detailsStatIconBox}>
                    <Feather name="briefcase" size={20} color="#2623D3" />
                  </View>

                  <View style={styles.textCont}>
                    <Text style={styles.detailsStatLabel}>Employment Type</Text>
                    <Text style={styles.detailsStatValue}>
                      {job.job_type || "Full-Time"}
                    </Text>
                  </View>
                </View>
              </View>

              {/* About the Role */}
              <View style={styles.detailsCardSection}>
                <View style={styles.detailsSectionHeaderRow}>
                  <Feather name="file-text" size={18} color="#2623D3" />
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: "800",
                      color: "#111C4B",
                    }}
                  >
                    About the Role
                  </Text>
                </View>

                <Text
                  style={{
                    fontSize: 13,
                    color: "#56617B",
                    lineHeight: 20,
                  }}
                >
                  {job.description || "No description provided."}
                </Text>
              </View>

              {/* Requirements and Credentials */}
              <View style={styles.detailsCardSection}>
                <View style={styles.detailsSectionHeaderRow}>
                  <Feather name="check-circle" size={18} color="#2623D3" />
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: "800",
                      color: "#111C4B",
                    }}
                  >
                    Requirements & Credentials
                  </Text>
                </View>

                <View style={{ gap: 8 }}>
                  {requirementsList.length > 0 ? (
                    requirementsList.map((req, index) => (
                      <View key={index} style={styles.detailsReqItemBox}>
                        <View style={styles.detailsReqCheckCircle}>
                          <Feather name="check" size={11} color="#FFFFFF" />
                        </View>
                        <Text
                          style={{
                            fontSize: 13,
                            color: "#111C4B",
                            fontWeight: "500",
                            flex: 1,
                          }}
                        >
                          {req}
                        </Text>
                      </View>
                    ))
                  ) : (
                    <Text style={{ fontSize: 13, color: "#7381A2" }}>
                      No requirements specified.
                    </Text>
                  )}
                </View>
              </View>

              {/* Required Skills */}
              <View style={styles.detailsCardSection}>
                <View style={styles.detailsSectionHeaderRow}>
                  <MaterialCommunityIcons
                    name="clipboard-check-outline"
                    size={19}
                    color="#2623D3"
                  />
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: "800",
                      color: "#111C4B",
                    }}
                  >
                    Key Skill Requirements
                  </Text>
                </View>

                {skillsList.length > 0 ? (
                  <View style={styles.profileChipWrap}>
                    {skillsList.map((skill, index) => (
                      <View
                        key={`${skill}-${index}`}
                        style={styles.detailsSkillBadge}
                      >
                        <Text style={styles.detailsSkillBadgeText}>{skill}</Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text style={{ fontSize: 13, color: "#7381A2" }}>
                    No skills specified for this job.
                  </Text>
                )}
              </View>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Bottom Primary Action Footer */}
      {job && (
        <View
          style={[
            styles.detailsFooter,
            {
              backgroundColor: "#F6F8FF",
              padding: 16,
            },
          ]}
        >
          <TouchableOpacity
            style={[
              styles.detailsApply,
              {
                flexDirection: "row",
                justifyContent: "center",
                gap: 8,
              },
            ]}
            activeOpacity={0.85}
            onPress={() => router.push("/(tabs)/(employer)/applicants")}
          >
            <Ionicons
              name={hasApplicants ? "people" : "people-outline"}
              size={18}
              color="#FFFFFF"
            />
            <Text style={styles.detailsApplyText}>{applicantsButtonLabel}</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Edit Job Modal */}
      <Modal
        visible={editModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={styles.profileModalShade}>
          <View style={[styles.profileModalCard, { maxHeight: "90%" }]}>
            <View style={styles.employerModalHeader}>
              <Text style={styles.employerModalTitle}>Edit Job Position</Text>
              <TouchableOpacity
                onPress={() => setEditModalVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Close edit modal"
              >
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.profileFieldGroup}>
                <Text style={styles.profileFieldLabel}>Job Title</Text>
                <TextInput
                  style={styles.profileInput}
                  value={title}
                  onChangeText={setTitle}
                  placeholder="e.g. Junior Frontend Developer"
                  placeholderTextColor="#94A3B8"
                />
              </View>

              <View style={styles.profileFieldGroup}>
                <Text style={styles.profileFieldLabel}>Location</Text>
                <TextInput
                  style={styles.profileInput}
                  value={location}
                  onChangeText={setLocation}
                  placeholder="e.g. Cagayan de Oro / Remote"
                  placeholderTextColor="#94A3B8"
                />
              </View>

              <View style={styles.profileFieldGroup}>
                <Text style={styles.profileFieldLabel}>Employment Type</Text>
                <View style={styles.employerToggleRow}>
                  {EMPLOYMENT_TYPES.map((type) => {
                    const isSelected = position === type;
                    return (
                      <TouchableOpacity
                        key={type}
                        style={[
                          styles.employerToggleChip,
                          isSelected && styles.employerToggleChipActive,
                        ]}
                        onPress={() => setPosition(type)}
                        activeOpacity={0.85}
                      >
                        <Text
                          style={[
                            styles.employerToggleChipText,
                            isSelected && styles.employerToggleChipTextActive,
                          ]}
                        >
                          {type}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Status with Open / Closed Color Identification */}
              <View style={styles.profileFieldGroup}>
                <Text style={styles.profileFieldLabel}>Status</Text>
                <View style={styles.employerToggleRow}>
                  {["Open", "Closed"].map((option) => {
                    const selected = status === option;
                    const isOpenOption = option === "Open";

                    const chipStyle = isOpenOption
                      ? {
                          backgroundColor: selected ? "#15803D" : "#DCFCE7",
                          borderColor: selected ? "#15803D" : "#86EFAC",
                        }
                      : {
                          backgroundColor: selected ? "#B91C1C" : "#FEE2E2",
                          borderColor: selected ? "#B91C1C" : "#FCA5A5",
                        };

                    const textStyle = {
                      color: selected
                        ? "#FFFFFF"
                        : isOpenOption
                          ? "#166534"
                          : "#991B1B",
                    };

                    return (
                      <TouchableOpacity
                        key={option}
                        style={[styles.employerToggleChip, chipStyle]}
                        onPress={() => setStatus(option)}
                        activeOpacity={0.85}
                      >
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 6,
                          }}
                        >
                          <View
                            style={{
                              width: 8,
                              height: 8,
                              borderRadius: 4,
                              backgroundColor: selected
                                ? "#FFFFFF"
                                : isOpenOption
                                  ? "#16A34A"
                                  : "#DC2626",
                            }}
                          />
                          <Text
                            style={[styles.employerToggleChipText, textStyle]}
                          >
                            {option}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Salary Range (Matches Create Job Vacancy) */}
              <View style={styles.profileFieldGroup}>
                <Text style={styles.profileFieldLabel}>
                  Salary Range (Automatic Formatting)
                </Text>
                <View style={styles.employerSalaryRow}>
                  <View style={styles.employerCurrencyBox}>
                    <Text style={styles.employerCurrencyText}>₱</Text>
                  </View>

                  <TextInput
                    style={[
                      styles.profileInput,
                      { flex: 1, height: 44, marginTop: 0 },
                    ]}
                    placeholder="Min (e.g. 25000)"
                    placeholderTextColor="#94A3B8"
                    keyboardType="numeric"
                    value={salaryMin}
                    onChangeText={setSalaryMin}
                  />

                  <Text style={styles.salarySeparator}>to</Text>

                  <TextInput
                    style={[
                      styles.profileInput,
                      { flex: 1, height: 44, marginTop: 0 },
                    ]}
                    placeholder="Max (e.g. 40000)"
                    placeholderTextColor="#94A3B8"
                    keyboardType="numeric"
                    value={salaryMax}
                    onChangeText={setSalaryMax}
                  />

                  <TouchableOpacity
                    style={styles.employerIntervalBadge}
                    onPress={() =>
                      setSalaryInterval(salaryInterval === "mo" ? "yr" : "mo")
                    }
                    activeOpacity={0.85}
                  >
                    <Text style={styles.employerIntervalText}>
                      /{salaryInterval}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.profileFieldGroup}>
                <Text style={styles.profileFieldLabel}>About the Role</Text>
                <TextInput
                  style={[
                    styles.profileInput,
                    styles.profileInputMultiline,
                    { height: 96, textAlignVertical: "top", paddingTop: 12 },
                  ]}
                  multiline
                  value={description}
                  onChangeText={setDescription}
                  placeholder="Describe core responsibilities and team context..."
                  placeholderTextColor="#94A3B8"
                />
              </View>

              {/* Requirements & Credentials Pills */}
              <View style={styles.profileFieldGroup}>
                <Text style={styles.profileFieldLabel}>
                  Requirements & Credentials
                </Text>
                <View style={styles.employerSkillInputContainer}>
                  <TextInput
                    style={[styles.employerTagTextInput, { flex: 1 }]}
                    placeholder="Type requirement and press enter..."
                    placeholderTextColor="#94A3B8"
                    value={reqInput}
                    onChangeText={setReqInput}
                    onSubmitEditing={() => handleAddRequirement(reqInput)}
                  />
                  <TouchableOpacity
                    onPress={() => handleAddRequirement(reqInput)}
                    style={styles.employerAddSkillBtn}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="add" size={16} color="#FFF" />
                  </TouchableOpacity>
                </View>

                {matchingReqSuggestions.length > 0 && (
                  <View style={styles.employerSuggestionsDropdown}>
                    {matchingReqSuggestions.map((suggestion) => (
                      <TouchableOpacity
                        key={suggestion}
                        style={styles.employerSuggestionItem}
                        onPress={() => handleAddRequirement(suggestion)}
                        activeOpacity={0.8}
                      >
                        <Ionicons
                          name="checkmark-circle-outline"
                          size={14}
                          color="#2623D3"
                        />
                        <Text style={styles.employerSuggestionText}>
                          {suggestion}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {selectedRequirements.length > 0 && (
                  <View style={styles.employerPillsContainer}>
                    {selectedRequirements.map((req) => (
                      <View
                        key={req}
                        style={[
                          styles.employerSkillPill,
                          styles.employerRequirementPill,
                        ]}
                      >
                        <Ionicons
                          name="checkmark-circle"
                          size={13}
                          color="#111C4B"
                        />
                        <Text
                          style={[
                            styles.employerSkillPillText,
                            styles.employerRequirementPillText,
                          ]}
                        >
                          {req}
                        </Text>
                        <TouchableOpacity
                          onPress={() => handleRemoveRequirement(req)}
                          hitSlop={6}
                        >
                          <Ionicons
                            name="close-circle"
                            size={15}
                            color="#64748B"
                          />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )}
              </View>

              {/* Key Skill Requirements Pills */}
              <View style={styles.profileFieldGroup}>
                <Text style={styles.profileFieldLabel}>
                  Key Skill Requirements
                </Text>
                <View style={styles.employerSkillInputContainer}>
                  <TextInput
                    style={[styles.employerTagTextInput, { flex: 1 }]}
                    placeholder="Type skill and press enter..."
                    placeholderTextColor="#94A3B8"
                    value={skillInput}
                    onChangeText={setSkillInput}
                    onSubmitEditing={() => handleAddSkill(skillInput)}
                  />
                  <TouchableOpacity
                    onPress={() => handleAddSkill(skillInput)}
                    style={styles.employerAddSkillBtn}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="add" size={16} color="#FFF" />
                  </TouchableOpacity>
                </View>

                {matchingSkillSuggestions.length > 0 && (
                  <View style={styles.employerSuggestionsDropdown}>
                    {matchingSkillSuggestions.map((suggestion) => (
                      <TouchableOpacity
                        key={suggestion}
                        style={styles.employerSuggestionItem}
                        onPress={() => handleAddSkill(suggestion)}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="sparkles" size={13} color="#2623D3" />
                        <Text style={styles.employerSuggestionText}>
                          {suggestion}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {selectedSkills.length > 0 && (
                  <View style={styles.employerPillsContainer}>
                    {selectedSkills.map((skill) => (
                      <View key={skill} style={styles.employerSkillPill}>
                        <Text style={styles.employerSkillPillText}>{skill}</Text>
                        <TouchableOpacity
                          onPress={() => handleRemoveSkill(skill)}
                          hitSlop={6}
                        >
                          <Ionicons
                            name="close-circle"
                            size={15}
                            color="#2623D3"
                          />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )}
              </View>

              <TouchableOpacity
                style={styles.profileSaveBtn}
                onPress={handleUpdateJob}
                disabled={saving}
                activeOpacity={0.85}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.profileSaveBtnText}>Save Changes</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}