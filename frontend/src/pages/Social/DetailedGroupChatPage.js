import { LabelEditor, useMemberLabels } from "../../components/Chat/MemberLabels";
import { chatRequest } from "../../service/chatExtras";
import ChatExplorer, { resources } from "../../components/Chat/ChatExplorer";
import { Ionicons } from "@expo/vector-icons";
import { showAlert } from "../../utils/showAlert";
import React, { useCallback, useEffect, useState, useContext } from "react";
import {
  SafeAreaView,
  Text,
  TextInput,
  View,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  Switch,
  TouchableOpacity,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { ChatContext } from "../../context/ChatContext";
import { UserContext } from "../../context/UserContext";
import AddParticipantsModal from "../../components/Chat/AddParticipantsModal"; // ✅ Import the modal
import {
  removeParticipantFromGroup,
  setGroupAssistantEnabled,
  addAdminToGroup,
  removeAdminFromGroup,
  leaveGroup,
  updateGroupIcon,
  getGroupParticipants,
  renameAppGroup,
} from "../../service/ChatService";
import {
  getPresignedUploadUrl,
  getConversationDownloadUrl,
  uploadFileToOSS,
  deleteOwnUpload,
} from "../../service/OSSService";
import CachedImage from "../../components/CachedImage";
import { useNavigation } from "@react-navigation/native";
import * as ImagePicker from "expo-image-picker";
import defaultProfileImage from "../../../assets/user.png";
import { deleteConversationFromDatabase } from "../../service/ChatService";
import { confirmAction } from "../../utils/confirmAction";
import i18n from "../../../i18n";
import { formatName } from "../../utils/formatName";
import { groupDisplayName } from "../../utils/conversationDisplay";
import { LanguageContext } from "../../context/LanguageContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const DetailedGroupChatPage = ({ route, onJump, onLabelsChanged }) => {
  const { conversationId } = route.params; // We're still using conversationId passed via route
  const { conversations, setConversations } = useContext(ChatContext); // Access conversations from ChatContext
  const { language } = useContext(LanguageContext);
  const { user } = useContext(UserContext); // Get current logged-in user
  const [showAddParticipantModal, setShowAddParticipantModal] = useState(false);
  const [conversation, setConversation] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [participants, setParticipants] = useState([]);
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const [kind, setKind] = useState(null);
  const [labels, setLabels] = useMemberLabels(conversationId);
  const [editing, setEditing] = useState(null);
  const [tools, showTools] = useState(false);
  const [adminsOnly, filterAdmins] = useState(false);
  const [memberName, filterMembers] = useState("");
  const resolveUri = useCallback(key => getConversationDownloadUrl(key.split("/").pop(), conversationId).catch(() => null), [conversationId]);

  useEffect(() => {
    navigation.setOptions({
      title: i18n.t("detailedGroupChat"),
    });
  }, [language]);

  useEffect(() => {
    const found = conversations.find(
      (c) => c.conversationId === conversationId
    );
    if (!found) return;

    setConversation(found);
    setIsAdmin((found.adminIds || []).includes(user.id));

    // The app-level group's roster is the whole church, so the server leaves it
    // out of the conversation payload; it is paged in separately below.
    if (found.appLevel) return;

    const participantList = found.participants.map((id, index) => {
      // Keep name components so the row can be ordered per the display language;
      // participantProfiles is index-aligned with participants (same backend order).
      const profile = found.participantProfiles?.[index];
      return {
        id,
        firstName: profile?.firstName,
        lastName: profile?.lastName,
        profileImage: profile?.profileImage || null,
        fallbackName: found.participantNames?.[index] || i18n.t("unknownUser"),
      };
    });
    setParticipants(participantList);
  }, [conversations, conversationId, user.id]);

  const isAppGroup = !!conversation?.appLevel;
  // Renaming the app-level group is an app-admin power, not a group-admin one:
  // its admin list mirrors the app admins anyway (see AppGroupChatService).
  const canRenameAppGroup = isAppGroup && !!user?.admin;

  const [memberPage, setMemberPage] = useState(0);
  const [hasMoreMembers, setHasMoreMembers] = useState(false);
  const [loadingMembers, setLoadingMembers] = useState(false);

  const loadMembers = useCallback(
    async (page = 0) => {
      setLoadingMembers(true);
      try {
        const response = await getGroupParticipants(conversationId, { page, size: 30 });
        const rows = (Array.isArray(response?.data) ? response.data : []).map((p) => ({
          id: p.id,
          firstName: p.firstName,
          lastName: p.lastName,
          profileImage: p.profileImage || null,
          fallbackName: i18n.t("unknownUser"),
        }));
        setParticipants((previous) => (page === 0 ? rows : [...previous, ...rows]));
        setMemberPage(Number(response?.pagination?.page) || page);
        setHasMoreMembers(Boolean(response?.pagination?.hasMore));
      } catch (error) {
        console.error("Failed to load group members:", error);
      } finally {
        setLoadingMembers(false);
      }
    },
    [conversationId]
  );

  useEffect(() => {
    if (!isAppGroup) return;
    loadMembers(0);
  }, [isAppGroup, loadMembers]);

  const [nameEn, setNameEn] = useState("");
  const [nameZh, setNameZh] = useState("");
  const [renaming, setRenaming] = useState(false);

  useEffect(() => {
    if (!isAppGroup) return;
    setNameEn(conversation?.groupName || "");
    setNameZh(conversation?.groupNameZh || "");
  }, [isAppGroup, conversation?.groupName, conversation?.groupNameZh]);

  const handleRenameAppGroup = async () => {
    if (renaming) return;
    if (!nameEn.trim() || !nameZh.trim()) {
      // The server refuses a half-filled rename too: leaving one language blank
      // would show that half of the church a chat with no title.
      showAlert(i18n.t("error"), i18n.t("allFieldsRequired"), [{ text: i18n.t("ok") }]);
      return;
    }

    setRenaming(true);
    try {
      const updated = await renameAppGroup({ name: nameEn.trim(), nameZh: nameZh.trim() });
      // Patch only the names — the returned DTO carries no chat history, and
      // spreading it wholesale would blank the conversation in the list.
      setConversations((previous) =>
        previous.map((c) =>
          c.conversationId === updated.conversationId
            ? { ...c, groupName: updated.groupName, groupNameZh: updated.groupNameZh }
            : c
        )
      );
      showAlert(i18n.t("success"), i18n.t("appGroupRenamed"), [{ text: i18n.t("ok") }]);
    } catch (error) {
      console.error("Failed to rename the app group:", error);
      showAlert(i18n.t("error"), i18n.t("appGroupRenameFailed"), [{ text: i18n.t("ok") }]);
    } finally {
      setRenaming(false);
    }
  };

  // --- assistant switch (app-level group only) ------------------------------
  // Every other group turns the assistant on by adding it to the members and off
  // by removing it. This group's roster follows account verification and cannot be
  // hand-edited, so a switch is the only control it can have.
  const [assistantOn, setAssistantOn] = useState(false);
  const [togglingAssistant, setTogglingAssistant] = useState(false);

  useEffect(() => {
    setAssistantOn(!!conversation?.assistantEnabled);
  }, [conversation?.assistantEnabled]);

  const handleToggleAssistant = async (next) => {
    if (togglingAssistant) return;
    // Move the switch immediately, then put it back if the server disagrees —
    // waiting on a round trip makes the control feel broken.
    setAssistantOn(next);
    setTogglingAssistant(true);
    try {
      const updated = await setGroupAssistantEnabled(conversationId, next);
      setConversations((previous) =>
        previous.map((c) =>
          c.conversationId === updated.conversationId
            ? {
                ...c,
                assistantEnabled: updated.assistantEnabled,
                assistantId: updated.assistantId,
                assistantName: updated.assistantName,
                assistantNameZh: updated.assistantNameZh,
              }
            : c
        )
      );
    } catch (error) {
      console.error("Failed to switch the assistant:", error);
      setAssistantOn(!next);
      showAlert(i18n.t("error"), i18n.t("assistantSwitchFailed"), [{ text: i18n.t("ok") }]);
    } finally {
      setTogglingAssistant(false);
    }
  };

  // The icon's stored object path, not a signed URL — CachedImage does the signing
  // once and serves the downloaded copy afterwards. Held in state rather than read
  // straight off `conversation` so a freshly uploaded icon shows immediately,
  // without waiting for the subscription to deliver the updated conversation.
  const [uploadedIcon, setUploadedIcon] = useState(null);
  const chatIcon = uploadedIcon || conversation?.groupIcon || null;

  const handleChangeGroupIcon = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.8,
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      let uploadedUrl = null;
      try {
        const fileUri = result.assets[0].uri;
        const fileName = `group_${conversationId}_${Date.now()}.jpg`;

        // Step 1: Get upload URL
        const presignedUrl = await getPresignedUploadUrl(fileName, "group");

        // Step 2: Upload to OSS
        uploadedUrl = await uploadFileToOSS(fileUri, presignedUrl);

        // Step 3: Update group icon in backend
        const updatedConversation = await updateGroupIcon(
          conversationId,
          uploadedUrl
        );

        // Step 4: Update context
        // setConversations((prev) =>
        //   prev.map((conv) =>
        //     conv.conversationId === conversationId ? updatedConversation : conv
        //   )
        // );

        // Step 5: Show the new icon straight away. Redundant once the subscription
        // delivers the updated conversation, but that round trip is visible.
        setUploadedIcon(uploadedUrl);

        showAlert(i18n.t("success"), i18n.t("updateGroupIconSuccess"), [
          { text: i18n.t("ok") },
        ]);
      } catch (error) {
        if (uploadedUrl) {
          try {
            await deleteOwnUpload(uploadedUrl, "group");
          } catch (cleanupError) {
            if (cleanupError?.response?.status !== 409) {
              console.warn("Failed to clean up unreferenced group icon:", cleanupError);
            }
          }
        }
        console.error("❌ Failed to change group icon:", error);
        showAlert(i18n.t("error"), i18n.t("updateGroupIconFailed"), [
          { text: i18n.t("ok") },
        ]);
      }
    }
  };

  const [busy, setBusy] = useState(false);
  const handleMemberAction = async (item, name, action) => {
    if (busy || isAppGroup || !isAdmin || item.id === user.id) return;
    const { title, message, request, success, failed } = {
      promote: {
        title: "promoteGroupMember", message: "confirmGroupPromotion",
        request: addAdminToGroup, success: "addChatAdminSuccess", failed: "addChatAdminFailed",
      },
      demote: {
        title: "demoteGroupAdmin", message: "confirmGroupDemotion",
        request: removeAdminFromGroup, success: "removeChatAdminSuccess", failed: "removeChatAdminFailed",
      },
      remove: {
        title: "removeGroupMember", message: "confirmGroupRemoval",
        request: removeParticipantFromGroup, success: "removeUserSuccess", failed: "removeUserFailed",
      },
    }[action];

    setBusy(true);
    try {
      const confirmed = await confirmAction({
        title: i18n.t(title),
        message: i18n.t(message, { name }),
        confirmText: i18n.t(title),
        cancelText: i18n.t("cancel"),
        destructive: action !== "promote",
      });
      if (!confirmed) return;
      const updated = await request(conversationId, item.id);
      // The roster response omits local chat history and per-user settings.
      // Only merge the affected lists, even if the socket update arrived first.
      setConversations((previous) => previous.map((chat) => {
        if (chat.conversationId !== conversationId) return chat;
        if (action === "remove") {
          return {
            ...chat,
            participants: updated.participants,
            participantNames: updated.participantNames,
            participantProfiles: updated.participantProfiles,
            participantCount: updated.participantCount,
            assistantEnabled: updated.assistantEnabled,
          };
        }
        if (action === "promote") {
          return { ...chat, adminIds: updated.adminIds, adminNames: updated.adminNames };
        }
        const adminIds = chat.adminIds || [];
        const index = adminIds.indexOf(item.id);
        return {
          ...chat,
          adminIds: adminIds.filter((id) => id !== item.id),
          adminNames: chat.adminNames?.filter((_, i) => i !== index),
        };
      }));
      showAlert(i18n.t("success"), i18n.t(success), [{ text: i18n.t("ok") }]);
    } catch {
      showAlert(i18n.t("error"), i18n.t(failed), [{ text: i18n.t("ok") }]);
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveGroup = async () => {
    if (isAdmin && conversation.adminIds.length === 1) {
      showAlert(i18n.t("onlyAdminLeft"), i18n.t("assignAnotherAdmin"), [{ text: i18n.t("ok") }]);
      return;
    }
    const confirmed = await confirmAction({
      title: i18n.t("leaveGroup"),
      message: groupDisplayName(conversation, language),
      confirmText: i18n.t("leaveGroup"),
      cancelText: i18n.t("cancel"),
    });
    if (!confirmed) return;
    setBusy(true);
    try {
      await leaveGroup(conversationId);
      showAlert(i18n.t("success"), i18n.t("leftGroupSuccess"), [
        { text: i18n.t("ok") },
      ]);

      // Remove the conversation from the chat list and update UI
      setConversations((prevConversations) =>
        prevConversations.filter(
          (conv) => conv.conversationId !== conversationId
        )
      );

      navigation.navigate("HomeTabs", { screen: "Chats" });

      // Optionally, you can navigate the user to another page, like the home page or chat list
    } catch (error) {
      console.log("ERROR", error);
      // const errorMessage = error?.response?.data || "Failed to leave the group.";
      const errorMessage =
        error?.response?.data?.message || i18n.t("leftGroupFailed");

      if (errorMessage.includes("only admin")) {
        showAlert(i18n.t("onlyAdminLeft"), i18n.t("assignAnotherAdmin"), [
          { text: i18n.t("ok") },
        ]);
      } else {
        showAlert(i18n.t("error"), errorMessage, [{ text: i18n.t("ok") }]);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteGroupConversation = async () => {
    const confirmed = await confirmAction({
      title: i18n.t("delete"),
      message: i18n.t("deleteGroupChatConfirm"),
      confirmText: i18n.t("delete"),
      cancelText: i18n.t("cancel"),
      destructive: true,
    });

    if (!confirmed) return;

    setBusy(true);
    try {
      await deleteConversationFromDatabase(conversationId);

      // setConversations((prev) =>
      //   prev.filter((c) => c.conversationId !== conversationId)
      // );

      navigation.navigate("HomeTabs", { screen: "Chats" });
    } catch (err) {
      showAlert(i18n.t("error"), err.message || i18n.t("deleteChatFailed"), [
        { text: i18n.t("ok") },
      ]);
    } finally {
      setBusy(false);
    }
  };

  if (!conversation) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <Text>{i18n.t("convoNotFound")}</Text>
      </SafeAreaView>
    );
  }

  // const participants = conversation.participants.map((id, index) => ({
  //   id,
  //   fullName: conversation.participantNames[index] || "Unknown",
  // }));

  if (conversation.loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007aff" />
        <Text>{i18n.t("loadingParticipants")}</Text>
      </SafeAreaView>
    );
  }

  const header = (
    <>
      {/* Group Icon and Name */}
      <View style={styles.headerContainer}>
        <CachedImage
          uri={chatIcon}
          type="group"
          conversationId={conversationId}
          fallbackSource={defaultProfileImage}
          style={styles.chatIcon}
        />
        <Text style={styles.groupName}>{groupDisplayName(conversation, language)}</Text>
        <Text style={styles.memberCount}>
          {i18n.t("memberCount", { count: isAppGroup ? conversation.participantCount || 0 : participants.length })}
        </Text>

        {/* Backend updateGroupIcon is admin-only; only admins get the control so
            non-admins never hit the guaranteed "only admins" 400 (shown as a generic
            failure). Matches every other mutating action on this screen. */}
        {isAdmin && (
          <TouchableOpacity
            onPress={handleChangeGroupIcon}
            style={styles.changeIconButton}
          >
            <Text style={styles.changeIconText}>{i18n.t("changeImage")}</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.resourceCard}>
        <View style={styles.section}>
          <Text style={styles.heading}>{i18n.t("chatShared")}</Text>
          <TouchableOpacity style={styles.quick} onPress={() => setKind("all")}>
            <Ionicons name="search-outline" size={18} color="#165BB7" />
            <Text style={styles.actionText}>{i18n.t("chatHistorySearch")}</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.grid}>
          {resources.map(([id, icon]) => (
            <TouchableOpacity key={id} style={styles.tile} onPress={() => setKind(id)}>
              <Ionicons name={icon} size={22} color="#185BA7" />
              <Text style={styles.tileText}>{i18n.t("chatKind_" + id)}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {canRenameAppGroup && (
        <TouchableOpacity onPress={() => showTools(!tools)} accessibilityState={{ expanded: tools }}
          style={[styles.section, styles.resourceCard]}>
          <Text style={styles.heading}>{i18n.t("chatGroupSettings")}</Text>
          <Ionicons name={tools ? "chevron-up" : "chevron-down"} size={20} />
        </TouchableOpacity>
      )}
      {canRenameAppGroup && tools && (
        <View style={styles.renameCard}>
          <Text style={styles.renameHeading}>{i18n.t("renameAppGroup")}</Text>
          <TextInput
            style={styles.renameInput}
            value={nameEn}
            onChangeText={setNameEn}
            placeholder={i18n.t("appGroupNameEn")}
          />
          <TextInput
            style={styles.renameInput}
            value={nameZh}
            onChangeText={setNameZh}
            placeholder={i18n.t("appGroupNameZh")}
          />
          <TouchableOpacity
            style={[styles.renameButton, renaming && styles.renameButtonDisabled]}
            onPress={handleRenameAppGroup}
            disabled={renaming}
          >
            <Text style={styles.renameButtonText}>
              {renaming ? i18n.t("saving") : i18n.t("save")}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {canRenameAppGroup && tools && (
        <View style={styles.renameCard}>
          <View style={styles.assistantSwitchRow}>
            <View style={styles.assistantSwitchText}>
              <Text style={styles.renameHeading}>{i18n.t("assistantSwitchTitle")}</Text>
              <Text style={styles.assistantSwitchHint}>{i18n.t("assistantSwitchHint")}</Text>
            </View>
            <Switch
              value={assistantOn}
              onValueChange={handleToggleAssistant}
              disabled={togglingAssistant}
            />
          </View>
        </View>
      )}

      {isAdmin && !isAppGroup && (
        <TouchableOpacity
          style={styles.addParticipantButton}
          disabled={busy}
          onPress={() => setShowAddParticipantModal(true)}
        >
          <Text style={styles.addParticipantText}>{i18n.t("addParticipants")}</Text>
        </TouchableOpacity>
      )}
      <View style={styles.section}>
        <Text style={styles.heading}>{i18n.t("chatPeople")}</Text>
        <TouchableOpacity style={styles.quick} accessibilityState={{ selected: adminsOnly }} onPress={() => filterAdmins(!adminsOnly)}>
          <Ionicons name={adminsOnly ? "checkmark-circle" : "filter-outline"} size={18} color="#165BB7" />
          <Text style={styles.actionText}>{i18n.t("admin")}</Text>
        </TouchableOpacity>
      </View>
      <TextInput style={[styles.renameInput, { backgroundColor: "white" }]} value={memberName} onChangeText={filterMembers}
        placeholder={i18n.t(isAppGroup ? "chatFindLoaded" : "searchUsers")} clearButtonMode="while-editing" />
    </>
  );

  return (
    <KeyboardAvoidingView style={styles.container} behavior="padding">
      <FlatList
        contentContainerStyle={{ padding: 16, paddingBottom: 24 + insets.bottom }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        data={participants.filter(person =>
          (!adminsOnly || conversation.adminIds?.includes(person.id)) &&
          (formatName(person.firstName, person.lastName) || person.fallbackName || "").toLowerCase()
            .includes(memberName.trim().toLowerCase())
        )}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => {
          const name = formatName(item.firstName, item.lastName) || item.fallbackName;
          const admin = conversation.adminIds?.includes(item.id);
          const self = item.id === user.id;
          const canManage = isAdmin && !isAppGroup && !self;
          return (
            <View style={styles.participantCard}>
              <TouchableOpacity style={styles.identity} disabled={item.id === conversation.assistantId}
                onPress={() => navigation.navigate("UserProfile", { userId: item.id })}>
                <CachedImage
                  uri={item.profileImage}
                  type="profile"
                  fallbackSource={defaultProfileImage}
                  style={styles.profileImage}
                />
                <View style={styles.textContainer}>
                  <Text style={styles.name}>{name}{self && i18n.t("you")}</Text>
                  {!!labels[item.id] && <Text style={styles.actionText}>{labels[item.id]}</Text>}
                  {admin && <Text style={styles.adminBadge}>{i18n.t("admin")}</Text>}
                </View>
              </TouchableOpacity>
              {isAdmin && item.id !== conversation.assistantId && (
                <TouchableOpacity style={[styles.action, { alignSelf: "flex-start", marginTop: 6 }]}
                  onPress={() => setEditing({ id: item.id, name })}>
                  <Text style={styles.actionText}>{i18n.t("chatMemberLabel")}</Text>
                </TouchableOpacity>
              )}
              {canManage && (
                <View style={styles.actions}>
                  {item.id !== conversation.assistantId && (
                    <TouchableOpacity
                      style={styles.action}
                      disabled={busy}
                      onPress={() => handleMemberAction(item, name, admin ? "demote" : "promote")}
                    >
                      <Text style={styles.actionText}>
                        {i18n.t(admin ? "demoteGroupAdmin" : "promoteGroupMember")}
                      </Text>
                    </TouchableOpacity>
                  )}
                  {!admin && (
                    <TouchableOpacity
                      style={styles.action}
                      disabled={busy}
                      onPress={() => handleMemberAction(item, name, "remove")}
                    >
                      <Text style={styles.dangerText}>{i18n.t("removeGroupMember")}</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>
          );
        }}
        ListEmptyComponent={
          loadingMembers ? null : (
            <Text style={styles.noParticipants}>
              {i18n.t("noParticipantsFound")}
            </Text>
          )
        }
        // Only the app-level group pages its members; every other group already
        // has its whole roster in hand.
        onEndReached={() => {
          if (isAppGroup && hasMoreMembers && !loadingMembers) loadMembers(memberPage + 1);
        }}
        onEndReachedThreshold={0.3}
        ListFooterComponent={
          loadingMembers ? (
            <ActivityIndicator style={{ marginVertical: 14 }} color="#007aff" />
          ) : isAppGroup && hasMoreMembers ? (
            <TouchableOpacity style={styles.addParticipantButton} onPress={() => loadMembers(memberPage + 1)}>
              <Text style={styles.actionText}>{i18n.t("chatMoreMembers")}</Text>
            </TouchableOpacity>
          ) : !isAppGroup ? (
            <View style={styles.footer}>
              <TouchableOpacity style={styles.action} disabled={busy} onPress={handleLeaveGroup}>
                <Text style={styles.dangerText}>{i18n.t("leaveGroup")}</Text>
              </TouchableOpacity>
              {isAdmin && (
                <TouchableOpacity style={styles.action} disabled={busy} onPress={handleDeleteGroupConversation}>
                  <Text style={styles.dangerText}>{i18n.t("deleteGroup")}</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : null
        }
      />

      {/* Add Participants Modal */}
      <AddParticipantsModal
        visible={showAddParticipantModal}
        onClose={() => setShowAddParticipantModal(false)}
        conversationId={conversationId}
        existingParticipants={participants}
        // Adding the assistant is how it is switched on, so it has to be offered
        // here. It is kept out of the user directory on purpose — otherwise it
        // would surface in "start a new chat" and the admin member lists too — so
        // the conversation carries its identity instead of the search finding it.
        assistant={
          conversation?.assistantId
            ? {
                id: conversation.assistantId,
                name: conversation.assistantName,
                nameZh: conversation.assistantNameZh,
              }
            : null
        }
      />
      {editing && <LabelEditor member={editing.name} initial={labels[editing.id]} onClose={() => setEditing(null)}
        onSave={async label => {
          const updated = await chatRequest("groups/" + conversationId + "/labels/" + editing.id, {}, "put", { label });
          setLabels(updated);
          onLabelsChanged?.(updated);
        }} />}
      {kind && <ChatExplorer conversationId={conversationId} conversationType="group" language={language}
        initialKind={kind} resolveUri={resolveUri} onClose={() => setKind(null)}
        onJump={onJump || (messageId => navigation.push("Chat", { conversationId, messageId }))} />}
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F2F5FA" },
  resourceCard: { backgroundColor: "white", borderRadius: 20, padding: 14, marginBottom: 14 },
  section: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", paddingVertical: 10, gap: 8 },
  heading: { fontSize: 17, color: "#1B304A", fontWeight: "700" },
  quick: { flexDirection: "row", alignItems: "center", gap: 5, minHeight: 36 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tile: { minWidth: "30%", flexGrow: 1, flexBasis: "30%", borderRadius: 14, backgroundColor: "#EEF5FF", alignItems: "center", gap: 7, paddingVertical: 14, paddingHorizontal: 3 },
  tileText: { color: "#193D63", fontWeight: "600", fontSize: 13, textAlign: "center" },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  headerContainer: { alignItems: "center", marginBottom: 14, padding: 20, backgroundColor: "#DFEBFB", borderRadius: 24 },
  chatIcon: { width: 76, height: 76, borderRadius: 38, marginBottom: 10 },
  groupName: {
    fontSize: 22,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 10,
  },
  memberCount: {
    fontSize: 14,
    color: "#6b7280",
    marginBottom: 10,
  },
  assistantSwitchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  assistantSwitchText: {
    flex: 1,
  },
  assistantSwitchHint: {
    fontSize: 13,
    color: "#6b7280",
    marginTop: 2,
  },
  renameCard: {
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    backgroundColor: "#f9fafb",
  },
  renameHeading: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 10,
  },
  renameInput: {
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#fff",
    fontSize: 15,
    marginBottom: 10,
  },
  renameButton: {
    backgroundColor: "#007aff",
    borderRadius: 8,
    paddingVertical: 11,
    alignItems: "center",
  },
  renameButtonDisabled: { opacity: 0.6 },
  renameButtonText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  participantCard: { padding: 14, borderRadius: 16, marginBottom: 8, backgroundColor: "white" },
  identity: { flexDirection: "row", alignItems: "center", gap: 12 },
  profileImage: { width: 44, height: 44, borderRadius: 22 },
  textContainer: { flex: 1, gap: 4 },
  name: { fontSize: 17, fontWeight: "600", color: "#142d45" },
  adminBadge: { fontSize: 13, fontWeight: "600", color: "#00695f" },
  noParticipants: { textAlign: "center", fontSize: 16, color: "#666", marginTop: 20 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  action: {
    maxWidth: "100%", minHeight: 44, justifyContent: "center",
    backgroundColor: "#f3f6fa", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10,
  },
  actionText: { color: "#075ba8", fontWeight: "600" },
  dangerText: { color: "#b42318", fontWeight: "600" },
  addParticipantButton: {
    backgroundColor: "#e4f6f2", padding: 12, alignItems: "center", borderRadius: 12,
  },
  addParticipantText: { fontSize: 16, fontWeight: "600", color: "#00695f" },
  footer: { flexDirection: "row", justifyContent: "center", flexWrap: "wrap", gap: 12, marginTop: 24 },
  changeIconButton: {
    marginTop: 10,
    paddingVertical: 8,
    paddingHorizontal: 15,
    backgroundColor: "#007aff",
    borderRadius: 6,
  },

  changeIconText: {
    color: "#fff",
    fontWeight: "bold",
    textAlign: "center",
    fontSize: 16,
  },
});

export default DetailedGroupChatPage;
