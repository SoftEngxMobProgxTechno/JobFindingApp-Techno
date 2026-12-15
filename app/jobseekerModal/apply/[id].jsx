import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useApplications } from "../../../context/ApplicationsContext";
import { useAuth } from "../../../context/AuthContext";
import { supabase } from "../../../lib/supabase";

async function decryptValues(values) {
  const unique = Array.from(
    new Set(
      (values || []).filter(
        (v) => typeof v === "string" && v.trim().length > 0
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

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_FILES = 10;

const ALLOWED_EXTENSIONS = [
  "pdf",
  "doc",
  "docx",
  "jpg",
  "jpeg",
  "png",
];

const formatSize = (size) =>
  size == null
    ? "Unknown size"
    : `${(size / 1024 / 1024).toFixed(2)} MB`;

export default function ApplyForJob() {
  const { id } = useLocalSearchParams();
  const router = useRouter();

  const { currentUser } = useAuth();
  const { hasApplied, refreshApplications } = useApplications();

  const [job, setJob] = useState(null);
  const [loadingJob, setLoadingJob] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [alreadyApplied, setAlreadyApplied] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState(null);
  const [checkingApplication, setCheckingApplication] = useState(true);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState({});

  const nameEditedRef = useRef(false);
  const emailEditedRef = useRef(false);

  useEffect(() => {
    let active = true;

    const hydrateApplicantFields = async () => {
      const rawName = currentUser?.name || "";
      const rawEmail = currentUser?.email || "";

      if (!rawName && !rawEmail) return;

      const decryptedMap = await decryptValues([rawName, rawEmail]);
      if (!active) return;

      const resolvedName = resolveDecrypted(rawName, decryptedMap) || "";
      const resolvedEmail = resolveDecrypted(rawEmail, decryptedMap) || "";

      if (!nameEditedRef.current && resolvedName) {
        setFullName(resolvedName);
      }
      if (!emailEditedRef.current && resolvedEmail) {
        setEmail(resolvedEmail);
      }
    };

    hydrateApplicantFields();

    return () => {
      active = false;
    };
  }, [currentUser?.name, currentUser?.email]);

  const clearError = (key) => {
    setErrors((previous) => ({
      ...previous,
      [key]: undefined,
    }));
  };

  // Kuhaon ang job gikan sa Supabase.
  useEffect(() => {
    let active = true;

    const loadJob = async () => {
      setLoadingJob(true);

      const { data, error } = await supabase
        .from("jobLists")
        .select(`
          id,
          title,
          location,
          job_type,
          employer_id,
          status,
          profiles:employer_id (
            name,
            avatar_url
          )
        `)
        .eq("id", id)
        .eq("status", "Open")
        .maybeSingle();

      if (!active) return;

      if (error) {
        setJob(null);
      } else if (data) {
        const decryptedMap = await decryptValues([data.profiles?.name]);
        if (!active) return;

        setJob({
          ...data,
          profiles: data.profiles
            ? {
                ...data.profiles,
                name: resolveDecrypted(data.profiles.name, decryptedMap),
              }
            : null,
        });
      } else {
        setJob(null);
      }

      setLoadingJob(false);
    };

    if (id) {
      loadJob();
    } else {
      setLoadingJob(false);
    }

    return () => {
      active = false;
    };
  }, [id]);

  // I-check kung naka-apply na ang user.
  useEffect(() => {
    let active = true;

    const checkApplication = async () => {
      setCheckingApplication(true);

      if (!currentUser?.id || !id) {
        if (active) setCheckingApplication(false);
        return;
      }

      const { data, error } = await supabase
        .from("applications")
        .select("id, status, rejected_at, created_at")
        .eq("job_id", id)
        .eq("applicant_id", currentUser.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!active) return;

      if (error) {
      } else if (data) {
        const isRejected = data.status?.toLowerCase() === "rejected";
        const rejectedAt = data.rejected_at;
        const endsAt = rejectedAt
          ? new Date(new Date(rejectedAt).getTime() + 30 * 24 * 60 * 60 * 1000)
          : null;

        if (isRejected && endsAt && Date.now() >= endsAt.getTime()) {
          setAlreadyApplied(false);
          setCooldownUntil(null);
        } else {
          setAlreadyApplied(true);
          setCooldownUntil(isRejected ? endsAt : null);
        }
      } else {
        setAlreadyApplied(false);
        setCooldownUntil(null);
      }

      setCheckingApplication(false);
    };

    checkApplication();

    return () => {
      active = false;
    };
  }, [id, currentUser?.id]);

  // Pili og attachments.
  const pickAttachments = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          "application/pdf",
          "application/msword",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "image/jpeg",
          "image/png",
        ],
        multiple: true,
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      const next = [...attachments];
      const rejected = [];

      for (const file of result.assets) {
        const extension = file.name
          ?.split(".")
          .pop()
          ?.toLowerCase();

        const duplicate = next.some(
          (item) =>
            item.name === file.name &&
            item.size === file.size
        );

        if (!ALLOWED_EXTENSIONS.includes(extension)) {
          rejected.push(`${file.name}: unsupported format`);
        } else if (file.size == null) {
          rejected.push(`${file.name}: file size unavailable`);
        } else if (file.size > MAX_FILE_SIZE) {
          rejected.push(`${file.name}: exceeds 10 MB`);
        } else if (duplicate) {
          rejected.push(`${file.name}: already attached`);
        } else if (next.length >= MAX_FILES) {
          rejected.push(`${file.name}: maximum of 10 files`);
        } else {
          next.push({
            name: file.name,
            uri: file.uri,
            size: file.size,
            mimeType: file.mimeType,
          });
        }
      }

      setAttachments(next);

      if (next.length > 0) {
        clearError("attachments");
      }

      if (rejected.length > 0) {
        Alert.alert(
          "Some files were not added",
          rejected.join("\n")
        );
      }
    } catch (error) {
      Alert.alert(
        "Attachment Failed",
        "We couldn't open those files. Please try again."
      );
    }
  };

  const removeAttachment = (uri) => {
    setAttachments((previous) =>
      previous.filter((file) => file.uri !== uri)
    );
  };

  // Basahon ang file gamit ang URI.
  const readAttachment = async (attachment) => {
    try {
      const response = await fetch(attachment.uri);

      if (!response.ok) {
        throw new Error("Unable to read selected file.");
      }

      const fileData = await response.arrayBuffer();

      if (!fileData || fileData.byteLength === 0) {
        throw new Error("Selected file is empty.");
      }

      if (fileData.byteLength > MAX_FILE_SIZE) {
        throw new Error("File exceeds the 10 MB limit.");
      }

      return fileData;
    } catch (error) {
      throw new Error(
        `Cannot read "${attachment.name}". Please select the file again.`
      );
    }
  };

  const handleSubmit = async () => {
    if (submitting || checkingApplication) return;

    const nextErrors = {};

    if (!fullName.trim()) {
      nextErrors.fullName = "Please enter your full name.";
    }

    if (!email.trim()) {
      nextErrors.email = "Please enter your email.";
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      nextErrors.email = "Please enter a valid email.";
    }

    if (attachments.length === 0) {
      nextErrors.attachments = "Please attach at least one file.";
    }

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      Alert.alert(
        "Validation Error",
        "Please check your information."
      );
      return;
    }

    if (!currentUser?.id || !job?.id) {
      Alert.alert(
        "Error",
        "Please log in and select a valid job."
      );
      return;
    }

    if (alreadyApplied || hasApplied(job.id)) {
      Alert.alert(
        "Application Unavailable",
        cooldownUntil
          ? `You can apply again on ${cooldownUntil.toLocaleDateString()}.`
          : "You already have an active or accepted application for this job."
      );
      return;
    }

    setSubmitting(true);

    const uploadedPaths = [];
    let applicationSaved = false;
    let insertAttempted = false;

    try {
      // Siguraduhon nga open pa ang job.
      const { data: openJob, error: jobError } = await supabase
        .from("jobLists")
        .select("id")
        .eq("id", job.id)
        .eq("status", "Open")
        .maybeSingle();

      if (jobError) throw jobError;

      if (!openJob) {
        throw new Error(
          "This job is no longer accepting applications."
        );
      }

      // I-check usab kung naka-apply na.
      const { data: existing, error: checkError } = await supabase
        .from("applications")
        .select("id, status, rejected_at, created_at")
        .eq("job_id", job.id)
        .eq("applicant_id", currentUser.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (checkError) throw checkError;

      if (existing) {
        const rejectedAt = existing.rejected_at;
        const cooldownEndsAt = rejectedAt
          ? new Date(new Date(rejectedAt).getTime() + 30 * 24 * 60 * 60 * 1000)
          : null;
        const canReapply =
          existing.status?.toLowerCase() === "rejected" &&
          cooldownEndsAt &&
          Date.now() >= cooldownEndsAt.getTime();

        if (!canReapply) {
          setAlreadyApplied(true);
          setCooldownUntil(cooldownEndsAt);
          throw new Error(
            cooldownEndsAt
              ? `You can apply again on ${cooldownEndsAt.toLocaleDateString()}.`
              : "You already have an active or accepted application for this job."
          );
        }
      }

      // I-upload ang attachments sa private bucket.
      for (const attachment of attachments) {
        const fileData = await readAttachment(attachment);

        const extension = attachment.name
          .split(".")
          .pop()
          .toLowerCase();

        const fileName =
          `${Date.now()}-${Math.random()
            .toString(36)
            .slice(2)}.${extension}`;

        const path =
          `${currentUser.id}/${job.id}/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from("application-documents")
          .upload(path, fileData, {
            contentType:
              attachment.mimeType || "application/octet-stream",
            upsert: false,
          });

        if (uploadError) throw uploadError;

        uploadedPaths.push(path);
      }

      // I-save ang application sa database.
      insertAttempted = true;

      const { error: insertError } = await supabase
        .from("applications")
        .insert({
          job_id: job.id,
          applicant_id: currentUser.id,
          full_name: fullName.trim(),
          email: email.trim(),
          note: note.trim(),
          attachment_paths: uploadedPaths,
        });

      if (insertError) throw insertError;

      applicationSaved = true;
      setAlreadyApplied(true);

      try {
        await refreshApplications();
      } catch (refreshError) {
      }

      Alert.alert(
        "Application Sent",
        "You can track your application in the Applications tab.",
        [
          {
            text: "View Applications",
            onPress: () => router.replace("/jobApps"),
          },
        ]
      );
    } catch (error) {
      if (
        !applicationSaved &&
        !insertAttempted &&
        uploadedPaths.length > 0
      ) {
        const { error: cleanupError } =
          await supabase.storage
            .from("application-documents")
            .remove(uploadedPaths);

        if (cleanupError) {
          console.log(
            "Cleanup error:",
            cleanupError.message
          );
        }
      }

      const duplicate = error.code === "23505";

      if (duplicate) {
        setAlreadyApplied(true);
      }

      Alert.alert(
        duplicate ? "Already Applied" : "Submission Failed",
        duplicate
          ? "You already submitted an application for this job."
          : error.message || "Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const applied = alreadyApplied || (job ? hasApplied(job.id) : false);
  const companyName = job?.profiles?.name || "Employer";
  const avatarUrl = job?.profiles?.avatar_url || null;
  const initials =
    companyName
      .split(" ")
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "CO";

  return (
    <SafeAreaView
      style={styles.container}
      edges={["top", "bottom"]}
    >
      <StatusBar barStyle="light-content" backgroundColor="#2623D3" />

      {/* Matched Job Details Header Banner */}
      <View style={styles.headerBanner}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => router.back()}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Feather name="arrow-left" size={22} color="#FFFFFF" />
        </TouchableOpacity>

        <Text style={styles.topTitle}>Apply for Job</Text>

        <View style={styles.headerSpacer} />
      </View>

      {loadingJob ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2623D3" />
        </View>
      ) : !job ? (
        <View style={styles.center}>
          <View style={styles.emptyCard}>
            <MaterialCommunityIcons
              name="briefcase-off-outline"
              size={34}
              color="#94A3B8"
            />
            <Text style={styles.emptyTitle}>Job not found</Text>
            <Text style={styles.emptySub}>
              This position may be closed or unavailable.
            </Text>
          </View>
        </View>
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={Platform.OS === "ios" ? 12 : 0}
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Target Role Summary Card with Mesh Accents */}
            <View style={styles.roleSummaryCard}>
              <View style={styles.glowTopLeft} />
              <View style={styles.glowBottomRight} />

              <View style={styles.roleTopRow}>
                <View
                  style={[
                    styles.avatarBox,
                    {
                      backgroundColor: avatarUrl ? "transparent" : "#FFD166",
                    },
                  ]}
                >
                  {avatarUrl ? (
                    <Image
                      source={{ uri: avatarUrl }}
                      style={styles.avatarImage}
                    />
                  ) : (
                    <Text style={styles.avatarInitials}>{initials}</Text>
                  )}
                </View>

                <View style={styles.roleTextCol}>
                  <View style={styles.pillRow}>
                    <View style={styles.activePill}>
                      <Text style={styles.activePillText}>OPEN</Text>
                    </View>
                    {!!job.job_type && (
                      <View style={styles.typePill}>
                        <Text style={styles.typePillText}>{job.job_type}</Text>
                      </View>
                    )}
                  </View>

                  <Text style={styles.jobTitle} numberOfLines={2}>
                    {job.title}
                  </Text>

                  <Text style={styles.jobCompany} numberOfLines={1}>
                    {companyName}
                    {job.location ? ` · ${job.location}` : ""}
                  </Text>
                </View>
              </View>
            </View>

            {/* Section 1: Applicant Details */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <Feather name="user" size={16} color="#2623D3" />
                <Text style={styles.sectionTitle}>Applicant Details</Text>
              </View>

              <Text style={styles.label}>Full Name</Text>
              <TextInput
                style={[
                  styles.input,
                  errors.fullName && styles.inputError,
                ]}
                placeholder="Enter your full legal name"
                placeholderTextColor="#9AA1B2"
                value={fullName}
                onChangeText={(text) => {
                  nameEditedRef.current = true;
                  setFullName(text);
                  clearError("fullName");
                }}
              />
              {!!errors.fullName && (
                <Text style={styles.error}>{errors.fullName}</Text>
              )}

              <Text style={styles.label}>Email Address</Text>
              <TextInput
                style={[
                  styles.input,
                  errors.email && styles.inputError,
                ]}
                placeholder="example@email.com"
                placeholderTextColor="#9AA1B2"
                value={email}
                keyboardType="email-address"
                autoCapitalize="none"
                onChangeText={(text) => {
                  emailEditedRef.current = true;
                  setEmail(text);
                  clearError("email");
                }}
              />
              {!!errors.email && (
                <Text style={styles.error}>{errors.email}</Text>
              )}
            </View>

            {/* Section 2: Credentials & Attachments */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRowBetween}>
                <View style={styles.sectionHeader}>
                  <Feather name="paperclip" size={16} color="#2623D3" />
                  <Text style={styles.sectionTitle}>Supporting Documents</Text>
                </View>

                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>
                    {attachments.length}/{MAX_FILES}
                  </Text>
                </View>
              </View>

              <Text style={styles.uploadHint}>
                Attach your resume, CV, or credentials. Accepted: PDF, DOC,
                DOCX, JPG, PNG (up to 10 MB each).
              </Text>

              <TouchableOpacity
                style={[
                  styles.uploadBox,
                  errors.attachments && styles.inputError,
                  attachments.length >= MAX_FILES && styles.uploadDisabled,
                ]}
                activeOpacity={0.8}
                onPress={pickAttachments}
                disabled={attachments.length >= MAX_FILES || submitting}
              >
                <View style={styles.uploadIconCircle}>
                  <MaterialCommunityIcons
                    name="file-plus-outline"
                    size={26}
                    color="#2623D3"
                  />
                </View>

                <Text style={styles.uploadText}>
                  {attachments.length >= MAX_FILES
                    ? "Maximum attachments reached"
                    : "Select Files to Attach"}
                </Text>

                <Text style={styles.uploadSubtext}>
                  Tap to browse your device storage
                </Text>
              </TouchableOpacity>

              {!!errors.attachments && (
                <Text style={styles.error}>{errors.attachments}</Text>
              )}

              {attachments.map((file) => (
                <View key={file.uri} style={styles.fileRow}>
                  <View style={styles.fileIconBadge}>
                    <Feather name="file-text" size={18} color="#2623D3" />
                  </View>

                  <View style={styles.fileInfo}>
                    <Text style={styles.fileName} numberOfLines={1}>
                      {file.name}
                    </Text>
                    <Text style={styles.fileSize}>{formatSize(file.size)}</Text>
                  </View>

                  <TouchableOpacity
                    onPress={() => removeAttachment(file.uri)}
                    disabled={submitting}
                    accessibilityLabel={`Remove ${file.name}`}
                    style={styles.removeButton}
                  >
                    <Feather name="x" size={18} color="#B42318" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>

            {/* Section 3: Cover / Application Note */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <Feather name="edit-3" size={16} color="#2623D3" />
                <Text style={styles.sectionTitle}>Application Letter</Text>
              </View>

              <Text style={styles.uploadHint}>
                Highlight relevant experience, availability, or why you fit this
                role.
              </Text>

              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Write a brief, formal note to the hiring team..."
                placeholderTextColor="#9AA1B2"
                value={note}
                onChangeText={setNote}
                multiline
                textAlignVertical="top"
              />
            </View>
          </ScrollView>

          {/* Bottom Action Footer */}
          <View style={styles.footer}>
            {applied && cooldownUntil && (
              <Text style={styles.cooldownText}>
                You can reapply on {cooldownUntil.toLocaleDateString()}.
              </Text>
            )}

            <TouchableOpacity
              style={[
                styles.submit,
                (applied || submitting || checkingApplication) &&
                  styles.submitDisabled,
              ]}
              activeOpacity={0.85}
              disabled={applied || submitting || checkingApplication}
              onPress={handleSubmit}
            >
              <Text style={styles.submitText}>
                {submitting
                  ? "Submitting Application..."
                  : checkingApplication
                    ? "Checking Status..."
                    : applied
                      ? "Application Submitted"
                      : "Submit Application"}
              </Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#2623D3",
  },
  headerBanner: {
    backgroundColor: "#2623D3",
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backBtn: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  topTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  headerSpacer: {
    width: 32,
    height: 32,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    backgroundColor: "#F6F8FF",
  },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#EEF0F8",
    gap: 8,
    width: "100%",
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111C4B",
  },
  emptySub: {
    fontSize: 13,
    color: "#7381A2",
    textAlign: "center",
  },
  content: {
    padding: 16,
    paddingBottom: 28,
    gap: 14,
    backgroundColor: "#F6F8FF",
    flexGrow: 1,
  },
  roleSummaryCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E4E8F5",
    overflow: "hidden",
    position: "relative",
  },
  glowTopLeft: {
    position: "absolute",
    top: -32,
    left: -32,
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#EEF2FF",
    opacity: 0.9,
    pointerEvents: "none",
  },
  glowBottomRight: {
    position: "absolute",
    bottom: -45,
    right: -35,
    width: 115,
    height: 115,
    borderRadius: 60,
    backgroundColor: "#E0E7FF",
    opacity: 0.5,
    pointerEvents: "none",
  },
  roleTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    zIndex: 1,
  },
  avatarBox: {
    width: 52,
    height: 52,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  avatarInitials: {
    fontSize: 15,
    fontWeight: "800",
    color: "#111C4B",
  },
  roleTextCol: {
    flex: 1,
    gap: 4,
  },
  pillRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  activePill: {
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  activePillText: {
    fontSize: 9,
    fontWeight: "800",
    color: "#166534",
    letterSpacing: 0.4,
  },
  typePill: {
    backgroundColor: "#EEF2FF",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  typePillText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#2623D3",
  },
  jobTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111C4B",
  },
  jobCompany: {
    fontSize: 12,
    fontWeight: "600",
    color: "#5B6788",
  },
  sectionCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "#EEF0F8",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionHeaderRowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#111C4B",
  },
  countBadge: {
    backgroundColor: "#EEF2FF",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#2623D3",
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: "#14204A",
    marginTop: 14,
    marginBottom: 6,
  },
  input: {
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 13,
    color: "#111C4B",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  inputError: {
    borderColor: "#B42318",
    backgroundColor: "#FFF8F8",
  },
  textArea: {
    height: 140,
    paddingTop: 12,
    marginTop: 6,
  },
  uploadHint: {
    fontSize: 11,
    color: "#7381A2",
    marginTop: 6,
    marginBottom: 10,
    lineHeight: 17,
  },
  uploadBox: {
    backgroundColor: "#F6F8FF",
    borderRadius: 14,
    paddingVertical: 18,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#C7D2FE",
  },
  uploadDisabled: {
    opacity: 0.6,
  },
  uploadIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#EEF2FF",
    alignItems: "center",
    justifyContent: "center",
  },
  uploadText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#2623D3",
  },
  uploadSubtext: {
    fontSize: 11,
    color: "#7381A2",
  },
  fileRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    padding: 10,
    marginTop: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  fileIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#EEF2FF",
    alignItems: "center",
    justifyContent: "center",
  },
  fileInfo: {
    flex: 1,
  },
  fileName: {
    fontSize: 12,
    fontWeight: "700",
    color: "#111C4B",
  },
  fileSize: {
    fontSize: 11,
    color: "#7381A2",
    marginTop: 2,
  },
  removeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#FEE4E2",
    alignItems: "center",
    justifyContent: "center",
  },
  error: {
    fontSize: 11,
    fontWeight: "600",
    color: "#B42318",
    marginTop: 5,
  },
  footer: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: "#EEF0F8",
  },
  cooldownText: {
    color: "#B42318",
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 8,
  },
  submit: {
    backgroundColor: "#2623D3",
    borderRadius: 14,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  submitDisabled: {
    backgroundColor: "#A1AAC0",
  },
  submitText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
});