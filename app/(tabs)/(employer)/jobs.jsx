import { FontAwesome6, Ionicons, Octicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TopNav } from "../../../components/Navigations";
import styles from "../../../components/stylesEmployer";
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

function getTimeAgo(dateString) {
  if (!dateString) return "";

  const now = new Date();
  const created = new Date(dateString);
  const diffInSeconds = Math.floor((now - created) / 1000);

  const diffInMinutes = Math.floor(diffInSeconds / 60);
  const diffInHours = Math.floor(diffInMinutes / 60);
  const diffInDays = Math.floor(diffInHours / 24);
  const diffInMonths = Math.floor(diffInDays / 30);
  const diffInYears = Math.floor(diffInDays / 365);

  if (diffInSeconds < 60) return "Just now";
  if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
  if (diffInHours < 24) return `${diffInHours}h ago`;
  if (diffInDays === 0) return "Today";
  if (diffInDays === 1) return "Yesterday";
  if (diffInDays < 30) return `${diffInDays} days ago`;
  if (diffInMonths === 1) return "1 month ago";
  if (diffInMonths < 12) return `${diffInMonths} months ago`;
  if (diffInYears === 1) return "1 year ago";
  return `${diffInYears} years ago`;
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

function EmployerJobCard({ job, onPress }) {
  const { amount, interval } = parseSalary(job.salary);
  const isOpen = job.status === "open";
  const avatarUrl = job?.avatar_url || null;
  const companyName = job?.companyName || "My Company";
  const applicantCount = Number(job.applicantsCount || 0);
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
          padding: 0,
          overflow: "hidden",
          position: "relative",
        },
      ]}
    >
      {/* Top-Right Corner Status Badge */}
      <View
        style={[
          styles.jobStatusPill,
          isOpen ? styles.jobStatusPillOpen : styles.jobStatusPillClosed,
          {
            position: "absolute",
            top: 0,
            right: -1,
            zIndex: 3,
            borderTopRightRadius: 17,
            borderBottomLeftRadius: 12,
            borderTopLeftRadius: 0,
            borderBottomRightRadius: 0,
            paddingHorizontal: 10,
            paddingVertical: 5,
          },
        ]}
      >
        <Text
          style={[
            styles.jobStatusPillText,
            isOpen
              ? styles.jobStatusPillTextOpen
              : styles.jobStatusPillTextClosed,
          ]}
        >
          {String(job.status || "open").toUpperCase()}
        </Text>
      </View>

      {/* Subtle Decorative Shapes */}
      <View
        style={{
          position: "absolute",
          top: -30,
          left: -34,
          width: 100,
          height: 100,
          borderRadius: 55,
          backgroundColor: "#EEF2FF",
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
        style={{ flex: 1, zIndex: 1, padding: 14 }}
      >
        {/* Top Section */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-start",
            gap: 10,
            paddingRight: 52,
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
            <Text style={styles.jobCardTitle} numberOfLines={2}>
              {job.title}
            </Text>

            <Text style={styles.jobCardCompany} numberOfLines={1}>
              {companyName}
            </Text>
          </View>

          {/* Right Column: Time ago aligned on the right */}
          <View
            style={{
              alignItems: "flex-end",
              justifyContent: "flex-end",
              alignSelf: "stretch",
              marginRight: -52,
              paddingTop: 22,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 3,
              }}
            >
              <Octicons name="clock-fill" size={9} color="#7381A2" />
              <Text style={{ fontSize: 10, color: "#7381A2" }}>
                {getTimeAgo(job.created_at)}
              </Text>
            </View>
          </View>
        </View>

        {/* Bottom Section: Tag, Total Applicants, Salary */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginTop: 12,
            borderTopWidth: 1,
            borderTopColor: "#EEF0F8",
            paddingTop: 10,
            gap: 8,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              flexShrink: 1,
            }}
          >
            <View style={styles.jobCardMeta}>
              <Text style={styles.jobCardTag}>
                {job.position || job.job_type}
              </Text>
            </View>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
              }}
            >
              <FontAwesome6 name="users" size={11} color="#2623D3" />
              <Text style={styles.jobCardApplicantsText}>
                {applicantCount} Total applicants
              </Text>
            </View>
          </View>

          <Text style={styles.jobCardSalary} numberOfLines={1}>
            <Text style={{ fontSize: 12, fontWeight: "700" }}>{amount}</Text>
            {!!interval && (
              <Text style={{ color: "#7381A2", fontSize: 11 }}>
                {interval}
              </Text>
            )}
          </Text>
        </View>
      </TouchableOpacity>
    </View>
  );
}

export default function EmployerJobsScreen() {
  const [jobs, setJobs] = useState([]);
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [modalVisible, setModalVisible] = useState(false);

  // Create Form State
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [position, setPosition] = useState("Full-Time");
  const [salaryMin, setSalaryMin] = useState("");
  const [salaryMax, setSalaryMax] = useState("");
  const [salaryInterval, setSalaryInterval] = useState("mo");
  const [description, setDescription] = useState("");

  // Posting Allowance State
  const [postingInfo, setPostingInfo] = useState({
    freeTrialAvailable: true,
    plan: null,
    monthlyLimit: 0,
    postsUsed: 0,
    remaining: 0,
    requiresPayPerPost: false,
  });

  const [usePayPerPost, setUsePayPerPost] = useState(false);

  // Featured Job State
  const [useFeatured, setUseFeatured] = useState(false);

  // Requirements Pills State
  const [reqInput, setReqInput] = useState("");
  const [selectedRequirements, setSelectedRequirements] = useState([]);

  // Skill Pills State
  const [skillInput, setSkillInput] = useState("");
  const [selectedSkills, setSelectedSkills] = useState([]);

  const loadPostingInfo = async () => {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError) throw userError;
    if (!user) throw new Error("Please log in again.");

    const { data: billing, error: billingError } = await supabase
      .from("employer_billing_accounts")
      .select("free_trial_used")
      .eq("employer_id", user.id)
      .maybeSingle();

    if (billingError) throw billingError;

    const freeTrialAvailable = !billing?.free_trial_used;

    if (freeTrialAvailable) {
      setPostingInfo({
        freeTrialAvailable: true,
        plan: null,
        monthlyLimit: 0,
        postsUsed: 0,
        remaining: 0,
        requiresPayPerPost: false,
      });

      setUsePayPerPost(false);
      return;
    }

    const { data: subscription, error: subscriptionError } = await supabase
      .from("employer_subscriptions")
      .select("plan, monthly_post_limit, expires_at")
      .eq("employer_id", user.id)
      .eq("status", "Active")
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();

    if (subscriptionError) throw subscriptionError;

    let postsUsed = 0;
    let remaining = 0;

    if (subscription) {
      const dateParts = new Intl.DateTimeFormat("en", {
        timeZone: "Asia/Manila",
        year: "numeric",
        month: "2-digit",
      }).formatToParts(new Date());

      const year = dateParts.find((part) => part.type === "year").value;
      const month = dateParts.find((part) => part.type === "month").value;
      const monthStart = `${year}-${month}-01`;

      const { data: usage, error: usageError } = await supabase
        .from("employer_monthly_usage")
        .select("posts_used")
        .eq("employer_id", user.id)
        .eq("month_start", monthStart)
        .maybeSingle();

      if (usageError) throw usageError;

      postsUsed = usage?.posts_used || 0;
      remaining = Math.max(0, subscription.monthly_post_limit - postsUsed);
    }

    const requiresPayPerPost = !subscription || remaining <= 0;

    setPostingInfo({
      freeTrialAvailable: false,
      plan: subscription?.plan || null,
      monthlyLimit: subscription?.monthly_post_limit || 0,
      postsUsed,
      remaining,
      requiresPayPerPost,
    });

    setUsePayPerPost(false);
  };

  const formatSalaryRange = (inputStr, interval) => {
    if (!inputStr) return "Negotiable";

    const cleaned = String(inputStr)
      .replace(/[₱pP][hH][pP]?|[₱,]/gi, "")
      .replace(/\s+/g, " ")
      .trim();

    const parts = cleaned.split("-");
    let formattedResult = "";

    if (parts.length === 2) {
      const min = parseFloat(parts[0].trim());
      const max = parseFloat(parts[1].trim());

      if (!isNaN(min) && !isNaN(max)) {
        const formatVal = (val) => {
          if (val >= 1000) {
            const inK = val / 1000;
            return Number.isInteger(inK) ? `${inK}k` : `${inK.toFixed(1)}k`;
          }
          return `${val}`;
        };

        formattedResult = `₱${formatVal(min)} - ${formatVal(max)}`;
      }
    }

    if (!formattedResult) {
      const singleVal = parseFloat(cleaned);
      if (!isNaN(singleVal)) {
        if (singleVal >= 1000) {
          const inK = singleVal / 1000;
          formattedResult = `₱${Number.isInteger(inK) ? `${inK}k` : `${inK.toFixed(1)}k`}`;
        } else {
          formattedResult = `₱${singleVal}`;
        }
      } else {
        formattedResult = `₱${cleaned}`;
      }
    }

    const activeInterval = interval === "yr" ? "yr" : "mo";
    return `${formattedResult} / ${activeInterval}`;
  };

  const handlePostJob = async () => {
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) throw new Error("Please log in again.");

      const { data: profile, error } = await supabase
        .from("profiles")
        .select("role, verification_status")
        .eq("id", user.id)
        .single();

      if (error) throw error;

      if (profile.role !== "Employer") {
        Alert.alert("Access Denied", "Only employers can post jobs.");
        return;
      }

      switch (profile.verification_status) {
        case "Verified":
          await loadPostingInfo();
          setUseFeatured(false);
          setModalVisible(true);
          break;

        case "Pending":
          Alert.alert(
            "Verification Pending",
            "Your employer verification is still under review."
          );
          break;

        case "Rejected":
        case "Not Submitted":
          Alert.alert(
            "Verification Required",
            "You must verify your employer account before posting jobs.",
            [
              { text: "Cancel", style: "cancel" },
              {
                text: "Get Verified",
                onPress: () => router.push("/employerModal/getVerified"),
              },
            ]
          );
          break;

        default:
          Alert.alert(
            "Verification Required",
            "Your verification status could not be confirmed."
          );
      }
    } catch (error) {
      Alert.alert(
        "Error",
        error.message || "Unable to check verification status."
      );
    }
  };

  const loadJobs = async () => {
    setLoadingJobs(true);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!user) {
        setJobs([]);
        return;
      }

      const { data, error } = await supabase
        .from("jobLists")
        .select("*")
        .eq("employer_id", user.id)
        .eq("is_archived", false)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const { data: profileRow, error: profileError } = await supabase
        .from("profiles")
        .select("avatar_url")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      const { data: verification, error: verificationError } = await supabase
        .from("employer_verifications")
        .select("company_name")
        .eq("employer_id", user.id)
        .eq("status", "Verified")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (verificationError) throw verificationError;

      const decryptedMap = await decryptValues([verification?.company_name]);
      const resolvedCompanyName =
        resolveDecrypted(verification?.company_name, decryptedMap) ||
        "My Company";

      const jobList = data || [];
      const jobIds = jobList.map((job) => job.id);

      let applications = [];

      if (jobIds.length > 0) {
        const { data: applicationData, error: applicationsError } =
          await supabase
            .from("applications")
            .select("job_id")
            .in("job_id", jobIds);

        if (applicationsError) throw applicationsError;

        applications = applicationData || [];
      }

      const applicantCounts = {};
      applications.forEach((application) => {
        const jobId = application.job_id;
        applicantCounts[jobId] = (applicantCounts[jobId] || 0) + 1;
      });

      setJobs(
        jobList.map((job) => ({
          ...job,
          position: job.job_type,
          companyName: resolvedCompanyName,
          avatar_url: profileRow?.avatar_url || null,
          applicantsCount: applicantCounts[job.id] || 0,
          skillRequirements: job.skills || "",
          status: (job.status || "open").toLowerCase(),
        }))
      );
    } catch (error) {
      Alert.alert("Error", error.message || "Unable to load jobs.");
    } finally {
      setLoadingJobs(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadJobs();
    }, [])
  );

  const filteredJobs = jobs.filter((job) => {
    const keyword = searchQuery.trim().toLowerCase();
    if (!keyword) return true;
    return [job.title, job.companyName, job.position, job.skills, job.status]
      .map((val) => String(val || "").toLowerCase())
      .some((field) => field.includes(keyword));
  });

  const handleAddRequirement = (reqToAdd) => {
    const formatted = reqToAdd.trim();

    if (formatted && !selectedRequirements.includes(formatted)) {
      setSelectedRequirements([...selectedRequirements, formatted]);
    }

    setReqInput("");
  };

  const handleRemoveRequirement = (reqToRemove) => {
    setSelectedRequirements(
      selectedRequirements.filter((r) => r !== reqToRemove)
    );
  };

  const handleAddSkill = (skillToAdd) => {
    const formatted = skillToAdd.trim();

    if (formatted && !selectedSkills.includes(formatted)) {
      setSelectedSkills([...selectedSkills, formatted]);
    }

    setSkillInput("");
  };

  const handleRemoveSkill = (skillToRemove) => {
    setSelectedSkills(selectedSkills.filter((s) => s !== skillToRemove));
  };

  const handleCreateJob = async () => {
    if (publishing) return;

    if (
      !title.trim() ||
      !location.trim() ||
      !description.trim() ||
      !salaryMin.trim() ||
      !salaryMax.trim()
    ) {
      Alert.alert(
        "Missing Fields",
        "Fill in the title, location, description and salary range."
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

    if (postingInfo.requiresPayPerPost && !usePayPerPost) {
      Alert.alert(
        "Additional Posting Required",
        "Your free trial or monthly posting allowance is unavailable. Please agree to the ₱99 additional posting option to continue."
      );
      return;
    }

    setPublishing(true);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        Alert.alert("Login Required", "Please log in first.");
        setPublishing(false);
        return;
      }

      const rawSalaryInput = `${cleanMinStr} - ${cleanMaxStr}`;
      const finalSalaryString = formatSalaryRange(
        rawSalaryInput,
        salaryInterval
      );

      const { data, error } = await supabase.rpc("create_employer_job", {
        p_job: {
          title: title.trim(),
          description: description.trim(),
          location: location.trim(),
          job_type: position,
          salary: finalSalaryString,
          requirements: selectedRequirements.join(", "),
          skills: selectedSkills.join(", "),
        },
        p_use_pay_per_post: usePayPerPost,
      });

      if (error) throw error;

      let featuredActivated = false;
      let featuredError = null;

      if (useFeatured) {
        const { error: featureRpcError } = await supabase.rpc(
          "feature_employer_job",
          {
            p_job_id: data.job_id,
          }
        );

        if (featureRpcError) {
          featuredError = featureRpcError;
        } else {
          featuredActivated = true;
        }
      }

      setModalVisible(false);

      setTitle("");
      setLocation("");
      setPosition("Full-Time");
      setSalaryMin("");
      setSalaryMax("");
      setSalaryInterval("mo");
      setDescription("");
      setReqInput("");
      setSkillInput("");
      setSelectedRequirements([]);
      setSelectedSkills([]);
      setUsePayPerPost(false);
      setUseFeatured(false);

      await loadJobs();

      const message =
        data.posting_type === "Free Trial"
          ? "Your first job post was published using your free trial."
          : data.posting_type === "Subscription"
            ? "Your job post was published using your monthly allowance."
            : "Your job post was published. ₱99 additional posting was recorded as a simulated MVP transaction.";

      if (useFeatured && featuredActivated) {
        Alert.alert(
          "Job Published and Featured!",
          `${message}\n\nYour job is now Featured for 30 days. The ₱49 promotion was recorded as a simulated MVP transaction.`
        );
      } else if (useFeatured && featuredError) {
        Alert.alert(
          "Job Published",
          `${message}\n\nHowever, the Featured promotion could not be activated. You can try featuring this job again from My Job Postings.`
        );
      } else {
        Alert.alert("Success", message);
      }
    } catch (error) {
      Alert.alert(
        "Unable to Publish",
        error.message || "Please try again."
      );
    } finally {
      setPublishing(false);
    }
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

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F6F7FB" }} edges={["top"]}>
      <TopNav />

      {/* Header Banner */}
      <View style={styles.employerHeader}>
        <View style={{ flex: 1, marginRight: 10 }}>
          <Text style={styles.employerHeaderTitle}>My Job Postings</Text>
          <Text style={styles.employerHeaderSubtitle}>
            Manage and review active vacancies
          </Text>
        </View>

        <TouchableOpacity
          style={styles.employerPostBtn}
          onPress={handlePostJob}
          activeOpacity={0.85}
        >
          <Ionicons name="add" size={18} color="#FFF" />
          <Text style={styles.employerPostBtnText}>Post Job</Text>
        </TouchableOpacity>
      </View>

      {/* Search My Job List Bar */}
      <View
        style={{
          paddingHorizontal: 14,

          paddingBottom: 12,
          zIndex: 2,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: "#FFFFFF",
            borderRadius: 14,
            borderWidth: 1,
            borderColor: "#E2E8F0",
            paddingHorizontal: 12,
            height: 44,
            gap: 6,
          }}
        >
          <Ionicons name="search-outline" size={18} color="#7381A2" />

          <TextInput
            style={{
              flex: 1,
              fontSize: 13,
              color: "#111C4B",
              paddingVertical: 0,
            }}
            placeholder="Search my job list..."
            placeholderTextColor="#7381A2"
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
          />

          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery("")} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color="#7381A2" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Job List Feed */}
      <FlatList
        style={{ flex: 1 }}
        data={filteredJobs}
        refreshing={loadingJobs}
        onRefresh={loadJobs}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={[styles.jobsListContent, { gap: 10, paddingBottom: 24 }]}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.jobsEmptyState}>
            <Ionicons name="briefcase-outline" size={48} color="#CBD5E1" />
            <Text style={styles.jobsEmptyText}>
              {searchQuery.trim()
                ? "No matching job postings found"
                : "No job postings yet"}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <EmployerJobCard
            job={item}
            onPress={() => router.push(`/employerModal/jobList/${item.id}`)}
          />
        )}
      />

      {/* Create Job Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={false}
        presentationStyle="fullScreen"
        onRequestClose={() => setModalVisible(false)}
      >
        <SafeAreaView
          style={styles.employerModalContainer}
          edges={["bottom", "left", "right"]}
        >
          <View style={styles.employerModalTopBar}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={styles.employerModalHeading}>
                Create Job Vacancy
              </Text>
              <Text style={styles.employerModalSubheading}>
                Fill in details to publish your listing
              </Text>
            </View>

            <TouchableOpacity
              onPress={() => setModalVisible(false)}
              style={styles.employerCloseModalBtn}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close modal"
            >
              <Ionicons name="close" size={22} color="#111C4B" />
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={styles.employerFormScrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Section 1: Posting Allowance & Promotion */}
            <View style={styles.employerSectionCard}>
              <Text style={styles.employerSectionCardTitle}>
                Publishing & Promotion
              </Text>
              <Text style={styles.employerSectionCardHint}>
                Review your posting allowance and optional feed boost
              </Text>

              <View style={styles.allowanceBox}>
                <Text style={styles.allowanceTitle}>Posting Allowance</Text>

                {postingInfo.freeTrialAvailable ? (
                  <Text style={styles.allowanceTrialText}>
                    Your first job post is FREE! Your one-time free trial will be
                    used.
                  </Text>
                ) : postingInfo.remaining > 0 ? (
                  <>
                    <Text style={styles.allowancePlanText}>
                      {postingInfo.plan} Plan
                    </Text>

                    <Text style={styles.allowanceRemainingText}>
                      {postingInfo.remaining} of {postingInfo.monthlyLimit}{" "}
                      monthly posts remaining.
                    </Text>

                    <Text style={styles.allowanceHintText}>
                      This job will use one of your included monthly posts.
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={styles.allowanceExhaustedText}>
                      {postingInfo.plan
                        ? `Your ${postingInfo.plan} monthly posting allowance has been used.`
                        : "Your free trial has already been used and you do not have an active subscription."}
                    </Text>

                    <TouchableOpacity
                      onPress={() => setUsePayPerPost(!usePayPerPost)}
                      style={styles.checkboxRow}
                      activeOpacity={0.8}
                    >
                      <Ionicons
                        name={usePayPerPost ? "checkbox" : "square-outline"}
                        size={22}
                        color={usePayPerPost ? "#2623D3" : "#64748B"}
                      />

                      <Text style={styles.checkboxLabel}>
                        Use additional job post — ₱99
                      </Text>
                    </TouchableOpacity>

                    <Text style={styles.simulatedNote}>
                      This is a simulated transaction for the MVP demonstration.
                    </Text>
                  </>
                )}
              </View>

              <View style={styles.featuredBox}>
                <TouchableOpacity
                  onPress={() => setUseFeatured(!useFeatured)}
                  style={styles.checkboxRow}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name={useFeatured ? "checkbox" : "square-outline"}
                    size={22}
                    color={useFeatured ? "#D97706" : "#64748B"}
                  />

                  <View style={styles.featuredContent}>
                    <Text style={styles.featuredTitle}>
                      Feature this job — ₱49
                    </Text>

                    <Text style={styles.featuredSubtitle}>
                      Give your job priority placement in the Job Seeker feed.
                    </Text>
                  </View>
                </TouchableOpacity>

                <View style={styles.featuredFooterBox}>
                  <Text style={styles.featuredDescription}>
                    Featured jobs display a Featured badge and receive priority
                    placement for 30 days.
                  </Text>

                  <Text style={styles.featuredSimulatedNote}>
                    This is a simulated transaction for the MVP demonstration.
                  </Text>
                </View>
              </View>
            </View>

            {/* Section 2: Role & Compensation */}
            <View style={styles.employerSectionCard}>
              <Text style={styles.employerSectionCardTitle}>Role Details</Text>
              <Text style={styles.employerSectionCardHint}>
                Core information candidates see on your job card
              </Text>

              <Text
                style={[styles.employerLabel, styles.employerLabelFirst]}
              >
                Job Title
              </Text>
              <TextInput
                style={styles.employerInput}
                placeholder="e.g. Senior Full Stack Developer"
                placeholderTextColor="#94A3B8"
                value={title}
                onChangeText={setTitle}
              />

              <Text style={styles.employerLabel}>Job Location</Text>
              <TextInput
                style={styles.employerInput}
                placeholder="e.g. Cagayan de Oro / Remote"
                placeholderTextColor="#94A3B8"
                value={location}
                onChangeText={setLocation}
              />

              <Text style={styles.employerLabel}>Employment Type</Text>
              <View style={styles.employerToggleRow}>
                {["Full-Time", "Part-Time", "Contract", "Internship"].map(
                  (type) => (
                    <TouchableOpacity
                      key={type}
                      style={[
                        styles.employerToggleChip,
                        position === type && styles.employerToggleChipActive,
                      ]}
                      onPress={() => setPosition(type)}
                      activeOpacity={0.85}
                    >
                      <Text
                        style={[
                          styles.employerToggleChipText,
                          position === type &&
                            styles.employerToggleChipTextActive,
                        ]}
                      >
                        {type}
                      </Text>
                    </TouchableOpacity>
                  )
                )}
              </View>

              <Text style={styles.employerLabel}>
                Salary Range (Automatic Formatting)
              </Text>

              <View style={styles.employerSalaryRow}>
                <View style={styles.employerCurrencyBox}>
                  <Text style={styles.employerCurrencyText}>₱</Text>
                </View>

                <TextInput
                  style={[styles.employerInput, styles.employerSalaryInput]}
                  placeholder="Min (e.g. 40k)"
                  placeholderTextColor="#94A3B8"
                  keyboardType="numeric"
                  value={salaryMin}
                  onChangeText={setSalaryMin}
                />

                <Text style={styles.salarySeparator}>to</Text>

                <TextInput
                  style={[styles.employerInput, styles.employerSalaryInput]}
                  placeholder="Max (e.g. 60k)"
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

              <Text style={styles.employerLabel}>Job Description</Text>
              <TextInput
                style={[styles.employerInput, styles.employerDescriptionInput]}
                multiline
                placeholder="Describe core responsibilities and team context..."
                placeholderTextColor="#94A3B8"
                value={description}
                onChangeText={setDescription}
              />
            </View>

            {/* Section 3: Requirements & Skills */}
            <View style={styles.employerSectionCard}>
              <Text style={styles.employerSectionCardTitle}>
                Qualifications & Skills
              </Text>
              <Text style={styles.employerSectionCardHint}>
                Add credentials and key skills to help match applicants
              </Text>

              <Text
                style={[styles.employerLabel, styles.employerLabelFirst]}
              >
                Requirements & Credentials
              </Text>

              <View style={styles.employerSkillInputContainer}>
                <TextInput
                  style={styles.employerTagTextInput}
                  placeholder="Type requirement & press enter..."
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

              <Text
                style={[styles.employerLabel, styles.employerLabelSpaced]}
              >
                Key Skill Requirements
              </Text>

              <View style={styles.employerSkillInputContainer}>
                <TextInput
                  style={styles.employerTagTextInput}
                  placeholder="Type skill & press enter..."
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
          </ScrollView>

          {/* Sticky Bottom Action Footer */}
          <View style={styles.detailsFooter}>
            <TouchableOpacity
              style={styles.detailsApply}
              onPress={handleCreateJob}
              disabled={publishing}
              activeOpacity={0.85}
            >
              {publishing ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.detailsApplyText}>
                  Publish Job Listing
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}