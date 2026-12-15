import {
  Feather,
  FontAwesome6,
  MaterialCommunityIcons,
  Octicons,
} from "@expo/vector-icons";
import {
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StatusBar,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getTimeAgo } from "../../../components/JobCard";
import styles from "../../../components/stylesIn";
import { useApplications } from "../../../context/ApplicationsContext";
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

const APPLICATION_STATUS_CONFIG = {
  "Application Submitted": {
    bg: "#FFF3CF",
    fg: "#7A4E00",
  },
  "Under Review": {
    bg: "#DBEAFE",
    fg: "#1D4ED8",
  },
  "Interview Stage": {
    bg: "#EDE9FE",
    fg: "#6D28D9",
  },
  "Awaiting Final Decision": {
    bg: "#FEF3C7",
    fg: "#92400E",
  },
  Hired: {
    bg: "#DCFCE7",
    fg: "#166534",
  },
  "Not Selected": {
    bg: "#FDE8E8",
    fg: "#B42318",
  },
};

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

export default function JobDetails() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { currentUser, toggleBookmark } = useAuth();

  const { hasApplied } = useApplications();
  const applied = hasApplied(id);

  const [job, setJob] = useState(null);
  const [companyName, setCompanyName] = useState("Employer");
  const [companyAvatar, setCompanyAvatar] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [employerReputation, setEmployerReputation] = useState(null);
  const [applicationStatus, setApplicationStatus] = useState("Application Submitted");

  const savedJobs = currentUser?.savedJobs || [];
  const isSaved = savedJobs.some(
    (savedId) => String(savedId) === String(id)
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;

      const fetchJobAndApplication = async () => {
        setLoading(true);
        setErrorMessage("");
        setEmployerReputation(null);
        setCompanyName("Employer");
        setCompanyAvatar(null);

        try {
          // 1. Fetch Job Details
          const { data: jobData, error: jobError } = await supabase
            .from("jobLists")
            .select(`
              *,
              profiles:employer_id (
                name,
                avatar_url
              )
            `)
            .eq("id", id)
            .maybeSingle();

          if (!active) return;

          if (jobError) {
            throw jobError;
          }

          if (!jobData) {
            setJob(null);
            return;
          }

          setJob(jobData);

          // 2. Fetch User Application Status if applied
          const {
            data: { user },
          } = await supabase.auth.getUser();

          if (user?.id) {
            const { data: appData } = await supabase
              .from("applications")
              .select("status")
              .eq("applicant_id", user.id)
              .eq("job_id", id)
              .maybeSingle();

            if (appData?.status) {
              setApplicationStatus(appData.status);
            }
          }

          let verificationRecord = null;
          let resolvedAvatar = jobData.profiles?.avatar_url || null;

          if (jobData.employer_id) {
            const {
              data: verificationData,
              error: verificationError,
            } = await supabase
              .from("employer_verifications")
              .select("company_name")
              .eq("employer_id", jobData.employer_id)
              .order("created_at", { ascending: false })
              .limit(1)
              .maybeSingle();

            if (!active) return;

            if (!verificationError && verificationData?.company_name) {
              verificationRecord = verificationData;
            } else if (verificationError) {
              console.warn(
                "Unable to load verified company name:",
                verificationError.message
              );
            }
          }

          const decryptedMap = await decryptValues([
            jobData.profiles?.name,
            verificationRecord?.company_name,
          ]);

          if (!active) return;

          const decryptedProfileName = resolveDecrypted(
            jobData.profiles?.name,
            decryptedMap
          );
          const decryptedVerifiedCompany = resolveDecrypted(
            verificationRecord?.company_name,
            decryptedMap
          );
          const resolvedCompany =
            decryptedVerifiedCompany || decryptedProfileName || "Employer";

          setCompanyName(resolvedCompany);
          setCompanyAvatar(resolvedAvatar);

          if (jobData.employer_id) {
            const {
              data: reputationData,
              error: reputationError,
            } = await supabase
              .from("employer_reputation")
              .select("employer_id, score")
              .eq("employer_id", jobData.employer_id)
              .maybeSingle();

            if (!active) return;

            if (!reputationError && reputationData) {
              const score = Number(reputationData.score);
              const details = getReputationDetails(score);

              setEmployerReputation(
                Number.isFinite(score) && details
                  ? {
                      score,
                      tier: details.label,
                      color: details.color,
                      bg: details.bg,
                    }
                  : null
              );
            } else if (reputationError) {
              console.warn(
                "Unable to load employer reputation:",
                reputationError.message
              );
            }
          }
        } catch (error) {
          console.error("Job details loading error:", error);

          if (active) {
            setErrorMessage(
              error.message || "Unable to load job details."
            );
            setJob(null);
          }
        } finally {
          if (active) {
            setLoading(false);
          }
        }
      };

      if (id) {
        fetchJobAndApplication();
      } else {
        setJob(null);
        setLoading(false);
      }

      return () => {
        active = false;
      };
    }, [id])
  );

  const handleApply = () => {
    router.push({
      pathname: "/jobseekerModal/apply/[id]",
      params: { id: String(id) },
    });
  };

  const requirements = Array.isArray(job?.requirements)
    ? job.requirements
    : job?.requirements
      ? job.requirements.split(/,|\n/).map((r) => r.trim()).filter(Boolean)
      : [];

  const skills = Array.isArray(job?.skills)
    ? job.skills
    : job?.skills
      ? job.skills.split(/,|\n/).map((s) => s.trim()).filter(Boolean)
      : [];

  const profileSkills = Array.isArray(currentUser?.skills)
    ? currentUser.skills
    : [];

  const normalizedProfileSkills = profileSkills.map((skill) =>
    String(skill).trim().toLowerCase()
  );

  const matchedSkills = skills.filter((skill) =>
    normalizedProfileSkills.includes(String(skill).trim().toLowerCase())
  );

  const missingSkills = skills.filter(
    (skill) =>
      !normalizedProfileSkills.includes(String(skill).trim().toLowerCase())
  );

  const matchPercentage =
    skills.length > 0
      ? Math.round((matchedSkills.length / skills.length) * 100)
      : 0;

  const companyInitial = companyName
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "CO";

  const { amount: salaryAmount, interval: salaryInterval } = parseSalary(
    job?.salary
  );

  const statusStyle =
    APPLICATION_STATUS_CONFIG[applicationStatus] || {
      bg: "#E2E8F0",
      fg: "#475569",
    };

  return (
    <SafeAreaView
      style={[styles.detailsContainer, { backgroundColor: "#2623D3" }]}
      edges={["top", "bottom"]}
    >
      <StatusBar
        barStyle="light-content"
        backgroundColor="#2623D3"
      />

      <View style={styles.detailsHeaderBanner}>
        <TouchableOpacity onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color="#FFFFFF" />
        </TouchableOpacity>

        <Text style={styles.detailsHeaderTitle}>
          Job Details
        </Text>

        <TouchableOpacity
          onPress={() => toggleBookmark(id)}
          accessibilityRole="button"
          accessibilityLabel={isSaved ? "Remove saved job" : "Save job"}
        >
          <MaterialCommunityIcons
            name={isSaved ? "bookmark" : "bookmark-outline"}
            size={24}
            color={isSaved ? "#FFD166" : "#c2cade"}
          />
        </TouchableOpacity>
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
            <Text style={styles.detailsTitle}>
              Job not found
            </Text>
            <Text style={styles.detailsBody}>
              {errorMessage || "This job is unavailable."}
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.jobDetailsCard}>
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
                  <Text style={[styles.jobDetailsInitialText, { color: "#111C4B" }]}>
                    {companyInitial}
                  </Text>
                )}
              </View>

              <View
                style={{
                  backgroundColor:
                    job.status?.toLowerCase() === "open"
                      ? "#ccf2e0"
                      : "#ffd3d3",
                  paddingHorizontal: 18,
                  paddingVertical: 12,
                  borderTopEndRadius: 20,
                  borderBottomStartRadius: 20,
                  alignSelf: "flex-end",
                }}
              >
                <Text
                  style={{
                    color:
                      job.status?.toLowerCase() === "open"
                        ? "#166534"
                        : "#991B1B",
                    fontSize: 12,
                    fontWeight: "700",
                  }}
                >
                  {job.status?.toUpperCase()}
                </Text>
              </View>

              <Text style={styles.jobDetailsTitle}>
                {job.title}
              </Text>

              <Text style={styles.jobDetailsCompany}>
                {companyName}
              </Text>

              {/* Consistent Pill-Styled Employer Reputation Badge */}
              {employerReputation ? (
                <View
                  style={{
                    alignSelf: "center",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 20,
                    backgroundColor: employerReputation.bg,
                  }}
                >
                  <MaterialCommunityIcons
                    name="shield-check"
                    size={14}
                    color={employerReputation.color}
                  />

                  <Text
                    style={{
                      color: employerReputation.color,
                      fontSize: 12,
                      fontWeight: "700",
                    }}
                  >
                    {employerReputation.tier} · {employerReputation.score}
                  </Text>
                </View>
              ) : null}

              {/* Location & Time Ago Row */}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  alignSelf: "center",
                  marginTop: 4,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                  <FontAwesome6
                    name="location-dot"
                    size={13}
                    color="#7D87A0"
                  />
                  <Text style={{ color: "#7D87A0", fontSize: 13 }}>
                    {job.location}
                  </Text>
                </View>

                <Text style={{ color: "#4947E8" }}>•</Text>

                <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                  <Octicons
                    name="clock-fill"
                    size={12}
                    color="#7D87A0"
                  />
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
                <View style={styles.detailsStatsRow}>
                  {/* Salary Box */}
                  <View style={styles.detailsStatBox}>
                    <View style={styles.detailsStatIconBox}>
                      <MaterialCommunityIcons
                        name="wallet-outline"
                        size={20}
                        color="#2623D3"
                      />
                    </View>

                    <View style={styles.textCont}>
                      <Text style={styles.detailsStatLabel}>
                        Salary
                      </Text>

                      <Text style={styles.detailsStatValue}>
                        {salaryAmount}

                        {!!salaryInterval && (
                          <Text
                            style={{
                              fontSize: 11,
                              color: "#8590A5",
                              fontWeight: "400",
                            }}
                          >
                            {" "}{salaryInterval}
                          </Text>
                        )}
                      </Text>
                    </View>
                  </View>

                  {/* Employment Type Box */}
                  <View style={styles.detailsStatBox}>
                    <View style={styles.detailsStatIconBox}>
                      <Feather
                        name="briefcase"
                        size={20}
                        color="#2623D3"
                      />
                    </View>

                    <View style={styles.textCont}>
                      <Text style={styles.detailsStatLabel}>
                        Employment Type
                      </Text>

                      <Text style={styles.detailsStatValue}>
                        {job.job_type || "Full-Time"}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* About the Role */}
                <View style={styles.detailsCardSection}>
                  <View style={styles.detailsSectionHeaderRow}>
                    <Feather
                      name="file-text"
                      size={18}
                      color="#2623D3"
                    />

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

                {/* Requirements & Credentials */}
                <View style={styles.detailsCardSection}>
                  <View style={styles.detailsSectionHeaderRow}>
                    <Feather
                      name="check-circle"
                      size={18}
                      color="#2623D3"
                    />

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
                    {requirements.length > 0 ? (
                      requirements.map((req, index) => (
                        <View
                          key={index}
                          style={styles.detailsReqItemBox}
                        >
                          <View style={styles.detailsReqCheckCircle}>
                            <Feather
                              name="check"
                              size={11}
                              color="#FFFFFF"
                            />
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
                      <Text
                        style={{
                          fontSize: 13,
                          color: "#7381A2",
                        }}
                      >
                        No requirements specified.
                      </Text>
                    )}
                  </View>
                </View>

                {/* Skill Matching Checklist */}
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
                      Skill Matching Checklist
                    </Text>
                  </View>

                  {skills.length > 0 ? (
                    <>
                      {/* Match Percentage */}
                      <View
                        style={{
                          backgroundColor: "#F2F4FF",
                          padding: 14,
                          borderRadius: 12,
                          gap: 10,
                        }}
                      >
                        <View
                          style={{
                            flexDirection: "row",
                            justifyContent: "space-between",
                            alignItems: "center",
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 13,
                              fontWeight: "600",
                              color: "#56617B",
                            }}
                          >
                            Your Skill Match
                          </Text>

                          <Text
                            style={{
                              fontSize: 20,
                              fontWeight: "800",
                              color: "#2623D3",
                            }}
                          >
                            {matchPercentage}%
                          </Text>
                        </View>

                        {/* Progress Bar */}
                        <View
                          style={{
                            height: 9,
                            backgroundColor: "#DDE1F0",
                            borderRadius: 10,
                            overflow: "hidden",
                          }}
                        >
                          <View
                            style={{
                              width: `${matchPercentage}%`,
                              height: "100%",
                              backgroundColor: "#2623D3",
                              borderRadius: 10,
                            }}
                          />
                        </View>

                        <Text
                          style={{
                            fontSize: 12,
                            color: "#56617B",
                          }}
                        >
                          {matchedSkills.length} of {skills.length} required
                          skills matched
                        </Text>
                      </View>

                      {/* Checklist */}
                      <View style={{ gap: 10, marginTop: 14 }}>
                        {skills.map((skill, index) => {
                          const isMatched =
                            normalizedProfileSkills.includes(
                              String(skill).trim().toLowerCase()
                            );

                          return (
                            <View
                              key={`${skill}-${index}`}
                              style={{
                                flexDirection: "row",
                                alignItems: "center",
                                padding: 12,
                                borderRadius: 10,
                                borderWidth: 1,
                                borderColor: isMatched
                                  ? "#B7E4CC"
                                  : "#E4E7F0",
                                backgroundColor: isMatched
                                  ? "#F0FAF4"
                                  : "#FFFFFF",
                                gap: 10,
                              }}
                            >
                              <Feather
                                name={
                                  isMatched
                                    ? "check-circle"
                                    : "circle"
                                }
                                size={19}
                                color={
                                  isMatched ? "#16A34A" : "#A1AAC0"
                                }
                              />

                              <Text
                                style={{
                                  flex: 1,
                                  fontSize: 13,
                                  fontWeight: "600",
                                  color: "#111C4B",
                                }}
                              >
                                {skill}
                              </Text>

                              <Text
                                style={{
                                  fontSize: 11,
                                  fontWeight: "700",
                                  color: isMatched
                                    ? "#15803D"
                                    : "#8993A8",
                                }}
                              >
                                {isMatched ? "MATCHED" : "NOT MATCHED"}
                              </Text>
                            </View>
                          );
                        })}
                      </View>

                      {/* Missing Skills */}
                      {missingSkills.length > 0 && (
                        <View
                          style={{
                            marginTop: 14,
                            padding: 12,
                            backgroundColor: "#FFF8E8",
                            borderRadius: 10,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: "700",
                              color: "#946200",
                              marginBottom: 5,
                            }}
                          >
                            Skills not yet listed in your profile
                          </Text>

                          <Text
                            style={{
                              fontSize: 12,
                              color: "#80652C",
                              lineHeight: 19,
                            }}
                          >
                            {missingSkills.join(", ")}
                          </Text>
                        </View>
                      )}

                      {profileSkills.length === 0 && (
                        <Text
                          style={{
                            fontSize: 12,
                            color: "#7381A2",
                            marginTop: 12,
                            lineHeight: 18,
                          }}
                        >
                          You haven't added any skills to your profile yet.
                          Add your skills in your profile to see your match.
                        </Text>
                      )}
                    </>
                  ) : (
                    <Text
                      style={{
                        fontSize: 13,
                        color: "#7381A2",
                      }}
                    >
                      No skills specified for this job.
                    </Text>
                  )}
                </View>
              </View>
            </View>
          </>
        )}
      </ScrollView>

      {job?.status === "Open" && (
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
              applied && { backgroundColor: statusStyle.bg },
            ]}
            activeOpacity={0.8}
            disabled={applied}
            onPress={handleApply}
          >
            <Text
              style={[
                styles.detailsApplyText,
                applied && { color: statusStyle.fg },
              ]}
            >
              {applied ? applicationStatus : "Apply Now"}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
}