import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { Action, AdminCollection, Filters, colors, ui, useAdminList } from "./AdminUI";
import React, {
  useEffect,
  useState,
  useContext,
  useCallback,
} from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  SafeAreaView,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Platform,
  Modal,
  KeyboardAvoidingView,
  useWindowDimensions
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import PressToRevealPasswordInput from "../../components/PressToRevealPasswordInput";
import { MaterialIcons } from "@expo/vector-icons";
import { UserContext } from "../../context/UserContext";
import { useNotification } from "../../context/NotificationContext";
import { useAdminAlerts } from "../../context/AdminAlertContext";
import { deleteOwnAccount, getUserById } from "../../service/UserService";
import { getAllApplications, updateApplicationStatus } from "../../service/ApplicationService";
import ApplicationStatusBadge from "../../components/ApplicationStatusBadge";
import { APPLICATION_STATUSES, applicationTypeLabel } from "../../utils/applications";
import { useNavigation } from "@react-navigation/native";
import { clearAll as clearMediaCache } from "../../service/MediaCacheService";
import CachedImage from "../../components/CachedImage";
import { changePassword } from "../../service/AuthService";
import { LanguageContext } from "../../context/LanguageContext";
import { useFocusEffect } from "@react-navigation/native";
import i18n from "../../../i18n";
import { formatName } from "../../utils/formatName";
import { showAlert } from "../../utils/showAlert";
import AppUpdateStatusIcon from "../../components/AppUpdateStatusIcon";
import TermsModal, { TERMS_COPY } from "../../components/TermsAndConditions";
import { parseServerDate } from "../../utils/serverDate";

export default function ProfilePage() {
  const { user, setUser, logout } = useContext(UserContext);
  const navigation = useNavigation();
  const [userDetails, setUserDetails] = useState([]);
  const [profileImage, setProfileImage] = useState(null);
  const [email, setEmail] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [termsVisible, setTermsVisible] = useState(false);
  const { language, toggleLanguage } = useContext(LanguageContext);
  const { handleDeactivatePushToken } = useNotification();
  const { newMemberCount } = useAdminAlerts();
  const termsCopy = TERMS_COPY[language] || TERMS_COPY.en;

  const { width, fontScale } = useWindowDimensions();
  const isWideScreen = width >= 768;

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => <AppUpdateStatusIcon />,
    });
  }, [navigation, language]);

  useFocusEffect(
    useCallback(() => {
      if (!user?.id) return;

      const fetchUserData = async () => {
        try {
          const data = await getUserById(user.id);
          // Kept as the stored object path rather than a signed URL: this screen
          // reloads on every focus, and a fresh signature each time would make the
          // same avatar look like a new picture and be downloaded again.
          setProfileImage(data.profileImage || null);
          // Shown under the avatar rather than as a detail row: it's the login
          // identity, not something the user edits here.
          setEmail(data.email || "");

          setUserDetails([
            {
              key: "1",
              icon: "person-outline",
              label: "name",
              value: formatName(data.firstName, data.lastName),
            },
            {
              key: "2",
              icon: "cake",
              label: "birthday",
              value: data.birthday,
            },
          ]);
        } catch (error) {
          console.error("Error fetching user data:", error);
        }
      };

      fetchUserData();
    }, [user])
  );

  const tools = [
    { label: "membersAndRoles", color: colors.teal, tint: colors.mint, items: [
      ["manageUsers", "ManageUsers", "groups"],
      ["manageAdmins", "ManageAdmins", "admin-panel-settings"],
      ["manageInstructors", "ManageInstructors", "school"],
    ] },
    { label: "adminOperations", color: colors.blue, tint: colors.sky, items: [
      ["applicationsInbox", "ManageApplications", "description"],
      ["manageEvents", "ManageEvents", "event"],
      ["manageReporting", "ManageReporting", "flag"],
    ] },
    { label: "adminMedia", color: colors.amber, tint: colors.sand, items: [
      ["manageNews", "ManageAnnouncements", "campaign"],
      ["manageVideos", "ManageVideos", "videocam"],
      ["manageEventPics", "ManagePictures", "image"],
    ] },
  ];
  const teaching = { label: "instructorControls", color: colors.teal, tint: colors.mint, items: [
    ["courseManagement", "CourseManagement", "library-books"],
    ["courseStats", "CourseStats", "insights"],
    ["quizGrading", "QuizGrading", "grading"],
  ] };

  const renderTools = ({ label, color, tint, items }) => (
    <View key={label} style={styles.toolGroup}>
      <Text style={[ui.meta, { fontWeight: "700" }]}>{i18n.t(label)}</Text>
      <View style={styles.gridContainer}>
        {items.map(([titleKey, screen, icon]) => (
          <TouchableOpacity
            key={screen}
            accessibilityRole="button"
            style={[styles.optionButton, { flexBasis: fontScale > 1.45 ? 145 : 88 }]}
            onPress={() => navigation.navigate(screen)}
          >
            <View style={[styles.toolIcon, { backgroundColor: tint }]}>
              <MaterialIcons name={icon} size={24} color={color} />
            </View>
            <Text style={styles.optionText}>{i18n.t(titleKey)}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const handlePressLogout = async () => {
  try {
    await handleDeactivatePushToken();
    // Clear cached chat media so it doesn't linger on a shared device after logout.
    await clearMediaCache();
    await logout();

    // Navigate first
    navigation.reset({
      index: 0,
      routes: [{ name: "Welcome" }],
    });

    // Fix URL for web
    if (Platform.OS === "web") {
      window.history.replaceState({}, "", "/");
    }

    // Then show success message
    showAlert(i18n.t("success"), i18n.t("logoutSuccess"));

  } catch (error) {
    console.error("Error logging out:", error);
  }
};

  const confirmDeleteOwnAccount = () => {
    if (deletingAccount) return;
    if (user?.admin) {
      showAlert(i18n.t("error"), i18n.t("deleteOwnAccountAdminBlocked"), [
        { text: i18n.t("ok") },
      ]);
      return;
    }
    showAlert(
      i18n.t("deleteOwnAccountTitle"),
      i18n.t("deleteOwnAccountMessage"),
      [
        { text: i18n.t("cancel"), style: "cancel" },
        {
          text: i18n.t("continue"),
          style: "destructive",
          onPress: confirmDeleteOwnAccountFinal,
        },
      ]
    );
  };

  const confirmDeleteOwnAccountFinal = () => {
    showAlert(
      i18n.t("deleteOwnAccountFinalTitle"),
      i18n.t("deleteOwnAccountFinalMessage"),
      [
        { text: i18n.t("cancel"), style: "cancel" },
        {
          text: i18n.t("deleteOwnAccount"),
          style: "destructive",
          onPress: doDeleteOwnAccount,
        },
      ]
    );
  };

  const doDeleteOwnAccount = async () => {
    if (deletingAccount) return;
    setDeletingAccount(true);
    let completed = false;
    try {
      try {
        await handleDeactivatePushToken();
      } catch (pushError) {
        console.warn("Failed to deactivate push token before account deletion:", pushError);
      }

      await deleteOwnAccount();
      await logout();

      navigation.reset({
        index: 0,
        routes: [{ name: "Welcome" }],
      });

      if (Platform.OS === "web") {
        window.history.replaceState({}, "", "/");
      }

      showAlert(i18n.t("success"), i18n.t("deleteOwnAccountSuccess"));
      completed = true;
    } catch (error) {
      console.error("Error deleting account:", error);
      const message =
        typeof error?.response?.data === "string"
          ? error.response.data
          : i18n.t("deleteOwnAccountFailed");
      showAlert(i18n.t("error"), message, [{ text: i18n.t("ok") }]);
    } finally {
      if (!completed) {
        setDeletingAccount(false);
      }
    }
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.guestContent}>
          <View style={styles.profileHeader}>
            <View style={styles.profileCircle}>
              <Ionicons name="person-circle" size={100} color="#6e6e6e" />
            </View>
          </View>

          <View style={styles.profileContainer}>
            <TouchableOpacity style={styles.detailContainer} onPress={toggleLanguage}>
              <MaterialIcons
                name="language"
                size={24}
                color="#007AFF"
                style={styles.detailIcon}
              />
              <View style={styles.detailTextContainer}>
                <Text style={styles.detailLabel}>{i18n.t("changeLanguage")}</Text>
                <Text style={styles.detailValue}>
                  {i18n.t("language")}: {i18n.t(language === "en" ? "english" : "chinese")}
                </Text>
              </View>
              <Ionicons name="repeat-outline" size={25} color="#aaa" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.detailContainer}
              onPress={() => navigation.navigate("OtherSettings")}
            >
              <MaterialIcons
                name="tune"
                size={24}
                color="#007AFF"
                style={styles.detailIcon}
              />
              <View style={styles.detailTextContainer}>
                <Text style={styles.detailLabel}>{i18n.t("otherSettings")}</Text>
                <Text style={styles.detailValue}>{i18n.t("otherSettingsHint")}</Text>
              </View>
              <MaterialIcons name="chevron-right" size={30} color="#aaa" />
            </TouchableOpacity>
          </View>

          <View style={styles.guestPrompt}>
            <Text style={styles.guestPromptText}>{i18n.t("guestUnlockMessage")}</Text>
            <TouchableOpacity
              style={styles.editButton}
              onPress={() => navigation.navigate("Login")}
            >
              <Text style={styles.buttonText}>{i18n.t("loginToUnlock")}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.profileHeader}>
          <View style={styles.profileCircle}>
            {profileImage ? (
              <CachedImage
                uri={profileImage}
                type="profile"
                style={styles.profileImage}
              />
            ) : (
              <Ionicons name="person-circle" size={100} color="#6e6e6e" />
            )}
          </View>
          {!!email && <Text style={styles.headerEmail}>{email}</Text>}
        </View>

        {user?.admin && (
          <>
            <View style={ui.between}>
              <Text style={styles.subHeader}>{i18n.t("adminControls")}</Text>
              {newMemberCount > 0 && (
                <Action tone="primary" icon="person-add-outline"
                  label={i18n.t("newRegistrations") + " · " + newMemberCount}
                  onPress={() => navigation.navigate("ManageUsers", { pendingOnly: true })} />
              )}
            </View>
            <View style={styles.toolGroups}>{tools.map(renderTools)}</View>
          </>
        )}
        {(user?.admin || user?.instructor) && <View style={styles.toolGroups}>{renderTools(teaching)}</View>}

        <View style={styles.profileContainer}>
          <Text style={[styles.subHeader, isWideScreen && styles.subHeaderWide]}>{i18n.t("profile")}</Text>
          {userDetails.map((detail, index) => (
            <View key={index} style={styles.detailContainer}>
              <MaterialIcons
                name={detail.icon}
                size={24}
                color="#007AFF"
                style={styles.detailIcon}
              />
              <View style={styles.detailTextContainer}>
                <Text style={styles.detailLabel}>{i18n.t(detail.label)}</Text>
                <Text style={styles.detailValue}>{detail.value}</Text>
              </View>
            </View>
          ))}

          <TouchableOpacity
            style={styles.detailContainer}
            onPress={() => navigation.navigate("ChangePassword")}
          >
            <MaterialIcons
              name="lock-outline"
              size={24}
              color="#007AFF"
              style={styles.detailIcon}
            />
            <View style={styles.detailTextContainer}>
              <Text style={styles.detailLabel}>{i18n.t("security")}</Text>
              <Text style={styles.detailValue}>{i18n.t("changePassword")}</Text>
            </View>
            <MaterialIcons
              name="chevron-right"
              size={30}
              color="#aaa"
              style={{ marginLeft: 10 }}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.detailContainer}
            onPress={toggleLanguage}
          >
            <MaterialIcons
              name="language"
              size={24}
              color="#007AFF"
              style={styles.detailIcon}
            />
            <View style={styles.detailTextContainer}>
              <Text style={styles.detailLabel}>{i18n.t("changeLanguage")}</Text>
              <Text style={styles.detailValue}>
                {i18n.t("language")}:{" "}
                {i18n.t(language === "en" ? "english" : "chinese")}
              </Text>
            </View>
            <Ionicons
              name="repeat-outline"
              size={25}
              color="#aaa"
              style={{ marginRight: 5 }}
            />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.editButton}
          onPress={() => navigation.navigate("EditProfile")}
        >
          <Text style={styles.buttonText}>{i18n.t("editProfile")}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.editButton}
          onPress={() => navigation.navigate("OtherSettings")}
        >
          <Text style={styles.buttonText}>{i18n.t("otherSettings")}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handlePressLogout}
        >
          <Text style={styles.buttonText}>{i18n.t("logout")}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.termsEntry}
          onPress={() => setTermsVisible(true)}
        >
          <Text style={styles.termsEntryText}>{termsCopy.linkText}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.deleteAccountButton, deletingAccount && styles.disabledButton]}
          onPress={confirmDeleteOwnAccount}
          disabled={deletingAccount}
        >
          {deletingAccount ? (
            <ActivityIndicator color="#c0392b" />
          ) : (
            <Text style={styles.deleteAccountText}>
              {i18n.t("deleteOwnAccount")}
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>

      <TermsModal visible={termsVisible} onClose={() => setTermsVisible(false)} />
    </SafeAreaView>
  );
}

export function ChangePasswordPage({ navigation }) {
  const passwordRef = React.useRef(null);
  const confirmationRef = React.useRef(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { language } = useContext(LanguageContext);

  useEffect(() => {
    navigation.setOptions({
      title: i18n.t("changePassword"),
      headerBackTitle: i18n.t("back"),
    });
  }, [language]);

  const handleChangePassword = async () => {
    if (submitting) return; // ignore repeat taps while a request is in flight
    if (!currentPassword || !newPassword || !confirmPassword) {
      showAlert(i18n.t("error"), i18n.t("allFieldsRequired"), [
        { text: i18n.t("ok") },
      ]);
      return;
    }

    if (newPassword.length < 8) {
      showAlert(i18n.t("error"), i18n.t("passwordCheck"), [
        { text: i18n.t("ok") },
      ]);
      return;
    }

    if (newPassword.trim() !== confirmPassword.trim()) {
      showAlert(i18n.t("error"), i18n.t("passwordMatch"), [
        { text: i18n.t("ok") },
      ]);
      return;
    }

    setSubmitting(true);
    try {
      await changePassword(currentPassword, newPassword);
      showAlert(i18n.t("success"), i18n.t("updatePasswordSuccess"), [
        { text: i18n.t("ok"), onPress: () => navigation.goBack() },
      ]);
    } catch (error) {
      showAlert(i18n.t("error"), i18n.t("updatePasswordFailed"), [
        { text: i18n.t("ok") },
      ]);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAwareScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 48 }}
      keyboardShouldPersistTaps="handled"
      bottomOffset={100}
    >
      <PressToRevealPasswordInput
        autoComplete="current-password"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordRef.current?.focus()}
        placeholder={i18n.t("currentPassword")}
        value={currentPassword}
        onChangeText={setCurrentPassword}
        containerStyle={styles.passwordInputTop}
        inputStyle={styles.passwordInputText}
      />
      <PressToRevealPasswordInput
        placeholder={i18n.t("newPassword")}
        inputRef={passwordRef}
        autoComplete="new-password"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => confirmationRef.current?.focus()}
        value={newPassword}
        onChangeText={setNewPassword}
        containerStyle={styles.passwordInput}
        inputStyle={styles.passwordInputText}
      />
      <PressToRevealPasswordInput
        placeholder={i18n.t("confirmNewPassword")}
        autoComplete="new-password"
        inputRef={confirmationRef}
        returnKeyType="done"
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        containerStyle={styles.passwordInput}
        inputStyle={styles.passwordInputText}
      />

      <TouchableOpacity
        style={[styles.changePasswordButton, submitting && { opacity: 0.6 }]}
        onPress={handleChangePassword}
        disabled={submitting}
      >
        {submitting ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.changePasswordText}>
            {i18n.t("updatePassword")}
          </Text>
        )}
      </TouchableOpacity>
    </KeyboardAwareScrollView>
  );
}

export function ManageApplicationsPage({ navigation }) {
  const [status, setStatus] = useState("all");
  const list = useAdminList(["applications", status], (page) =>
    getAllApplications(page, 20, status === "all" ? undefined : status));
  const { language } = useContext(LanguageContext);

  useEffect(() => {
    navigation.setOptions({
      title: i18n.t("applicationsInbox"),
      headerBackTitle: i18n.t("back"),
    });
  }, [language]);

  // Status editor: the application being edited, and the unsaved choice for it.
  const [editing, setEditing] = useState(null);
  const [draftStatus, setDraftStatus] = useState("PENDING");
  const [draftNote, setDraftNote] = useState("");
  const [noteFocused, setNoteFocused] = useState(false);
  const editorRef = React.useRef(null);
  const { height } = useWindowDimensions();
  // Android can leave the modal full height even when the keyboard covers it.
  const compactEditor = noteFocused && Platform.OS === "android";
  const [saving, setSaving] = useState(false);

  const openEditor = (application) => {
    setDraftStatus(application.status || "PENDING");
    setNoteFocused(false);
    setDraftNote(application.adminNote || "");
    setEditing(application);
  };

  const closeEditor = () => {
    if (!saving) setEditing(null);
  };

  const saveEditor = async () => {
    if (!editing || saving) return;
    setSaving(true);
    try {
      await updateApplicationStatus(editing.id, draftStatus, draftNote);
      list.refresh();
      setEditing(null);
    } catch (error) {
      console.error("Error updating application:", error);
      showAlert(i18n.t("error"), i18n.t("applicationUpdateFailed"), [{ text: i18n.t("ok") }]);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={ui.screen}>
      <AdminCollection list={list} empty={i18n.t("noApplications")} toolbar={
        <Filters value={status} onChange={setStatus}
          options={[{ value: "all", labelKey: "all" }, ...APPLICATION_STATUSES].map(({ value, labelKey }) => ({
            key: value, label: i18n.t(labelKey), count: value === status ? list.total : null,
          }))} />
      } renderItem={({ item }) => (
        <View style={ui.card}>
          <View style={ui.between}>
            <ApplicationStatusBadge status={item.status} />
            <Text style={ui.meta}>{parseServerDate(item.submittedAt)?.toLocaleDateString()}</Text>
          </View>
          <Text style={ui.title}>{applicationTypeLabel(item.applicationType)}</Text>
          <Text selectable style={ui.meta}>{i18n.t("applicant")}{item.contact}</Text>
          {!!item.remarks && <Text selectable style={ui.meta}>{i18n.t("remarks")} {item.remarks}</Text>}
          {!!item.adminNote && <Text style={[ui.meta, { color: colors.teal }]}>
            {i18n.t("applicationReply")} · {item.adminNote}
          </Text>}
          <Action tone="primary" icon="create-outline" label={i18n.t("updateApplicationStatus")}
            onPress={() => openEditor(item)} />
        </View>
      )} />

      <Modal
        visible={!!editing}
        transparent
        animationType="fade"
        onRequestClose={closeEditor}
      >
        <KeyboardAvoidingView
          style={[styles.appModalOverlay, compactEditor && { justifyContent: "flex-start" }]}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            ref={editorRef}
            style={[styles.appModalDialog, compactEditor && { maxHeight: height / 2 }]}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 18 }}
            onLayout={() => {
              if (noteFocused) editorRef.current?.scrollToEnd({ animated: false });
            }}
          >
            <Text style={styles.appModalTitle}>{i18n.t("updateApplicationStatus")}</Text>
            <Text style={styles.appModalSubtitle} numberOfLines={2}>
              {applicationTypeLabel(editing?.applicationType)} · {editing?.contact}
            </Text>
            <View style={styles.appStatusOptions}>
              {APPLICATION_STATUSES.map((option) => {
                const selected = option.value === draftStatus;
                return (
                  <TouchableOpacity
                    key={option.value}
                    style={[
                      styles.appStatusOption,
                      selected && { backgroundColor: option.background, borderColor: option.color },
                    ]}
                    onPress={() => setDraftStatus(option.value)}
                  >
                    <Text
                      style={[
                        styles.appStatusOptionText,
                        selected && { color: option.color, fontWeight: "700" },
                      ]}
                    >
                      {i18n.t(option.labelKey)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <TextInput
              style={styles.appNoteInput}
              value={draftNote}
              onFocus={() => setNoteFocused(true)}
              onBlur={() => setNoteFocused(false)}
              onChangeText={setDraftNote}
              placeholder={i18n.t("applicationReplyPlaceholder")}
              multiline
              maxLength={500}
              textAlignVertical="top"
            />
            <View style={styles.appModalActions}>
              <Action style={{ flex: 1 }} label={i18n.t("cancel")} onPress={closeEditor} disabled={saving} />
              <Action style={{ flex: 1 }} label={i18n.t("save")} tone="primary" onPress={saveEditor} busy={saving} />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
    padding: 15,
  },
  subHeaderWide: { marginVertical: 4 },
  toolGroups: { flexDirection: "row", flexWrap: "wrap", gap: 14, marginBottom: 18 },
  toolGroup: { flexBasis: 310, flexGrow: 1, flexShrink: 1, gap: 9 },
  toolIcon: { width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 14 },
  profileContainer: {
    padding: 10,
    borderRadius: 10,
    marginBottom: 25,
    marginTop: 0,
    paddingTop: 0,
  },
  subHeader: {
    fontSize: 20,
    fontWeight: "bold",
    marginVertical: 10,
  },
  profileHeader: {
    alignItems: "center",
    marginBottom: 20,
  },
  profileCircle: {
    backgroundColor: "#fff",
    alignItems: "center",
    borderRadius: 50,
    padding: 5,
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  profileImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  headerEmail: {
    marginTop: 10,
    fontSize: 14,
    color: "#888",
  },
  detailContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f9f9f9",
    padding: 12,
    borderRadius: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2, // Adds shadow for better depth
    marginBottom: 10,
  },
  detailIcon: {
    marginRight: 15,
  },
  detailTextContainer: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 16,
    color: "#888",
  },
  detailValue: {
    fontSize: 18,
    color: "#333",
    fontWeight: "bold",
  },
  gridContainer: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  optionButton: {
    flexGrow: 1, flexShrink: 1, backgroundColor: "white", alignItems: "center",
    borderRadius: 16, borderColor: colors.line, borderWidth: 1, paddingVertical: 14, paddingHorizontal: 6, gap: 8,
  },
  optionText: { color: colors.ink, fontSize: 14, fontWeight: "600", textAlign: "center" },
  logoutButton: {
    backgroundColor: "#e74c3c",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 20,
    marginBottom: 20,
    marginHorizontal: 10,
  },
  termsEntry: {
    alignItems: "center",
    paddingVertical: 6,
    marginTop: 4,
    marginHorizontal: 10,
  },
  termsEntryText: {
    color: "#007AFF",
    fontSize: 13,
    fontWeight: "600",
  },
  deleteAccountButton: {
    alignItems: "center",
    paddingVertical: 10,
    marginBottom: 28,
    marginHorizontal: 10,
  },
  deleteAccountText: {
    color: "#c0392b",
    fontSize: 14,
    fontWeight: "600",
  },
  disabledButton: {
    opacity: 0.6,
  },
  editButton: {
    backgroundColor: "#007AFF",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 10,
    marginBottom: 10,
    marginHorizontal: 10,
  },
  buttonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
  },
  guestContent: {
    flexGrow: 1,
    paddingTop: 20,
  },
  guestPrompt: {
    marginTop: 4,
    paddingHorizontal: 10,
  },
  guestPromptText: {
    color: "#666",
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    marginHorizontal: 12,
    marginBottom: 8,
  },
  detail: {
    fontSize: 16,
    marginBottom: 5,
    lineHeight: 24,
  },
  appModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.48)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  appModalDialog: {
    width: "100%",
    maxWidth: 480,
    flexGrow: 0,
    flexShrink: 1,
    backgroundColor: "#fff",
    borderRadius: 18,
  },
  appModalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#222",
  },
  appModalSubtitle: {
    fontSize: 14,
    color: "#667085",
    marginTop: 4,
    marginBottom: 14,
  },
  appStatusOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 14,
  },
  appStatusOption: {
    maxWidth: "100%",
    minHeight: 40,
    paddingHorizontal: 14,
    justifyContent: "center",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#ccc",
    backgroundColor: "#fff",
  },
  appStatusOptionText: {
    fontSize: 15,
    color: "#344054",
  },
  appNoteInput: {
    minHeight: 100,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 5,
    padding: 10,
    fontSize: 16,
    backgroundColor: "#fff",
  },
  appModalActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 16,
  },
  passwordInput: {
    marginBottom: 10,
    marginTop: 10,
  },
  passwordInputTop: {
    marginBottom: 10,
    marginTop: 30,
  },
  passwordInputText: {
    fontSize: 16,
  },
  changePasswordButton: {
    backgroundColor: "#007BFF",
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 40,
    marginBottom: 20,
  },
  changePasswordText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
  },
});
