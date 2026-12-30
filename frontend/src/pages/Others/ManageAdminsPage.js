import React, { useCallback, useContext, useEffect, useRef, useState } from "react";
import { ActivityIndicator, SectionList, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useQueryClient } from "@tanstack/react-query";
import { UserContext } from "../../context/UserContext";
import { LanguageContext } from "../../context/LanguageContext";
import { useAdminAlerts } from "../../context/AdminAlertContext";
import { getAllUsers, updateUserAdminStatus, updateUserVerifiedStatus,
  updateUserInstructorStatus, updateUserActiveStatus, deleteUser } from "../../service/UserService";
import { formatUserName } from "../../utils/formatName";
import { confirmAction } from "../../utils/confirmAction";
import { showAlert } from "../../utils/showAlert";
import { Action, Filters, GroupHeader, Search, colors, ui, useAdminList, useSearchTerm } from "./AdminUI";
import i18n from "../../../i18n";

const groups = {
  pending: { title: "notVerifiedUsers", label: "awaitingReview", icon: "time-outline", color: colors.amber, params: { verified: false }, action: "verifyMember" },
  verified: { title: "verifiedUsers", label: "verifiedMember", icon: "checkmark-circle-outline", params: { verified: true }, action: "unverifyMember" },
  inactive: { title: "inactiveUsers", label: "inactiveLabel", icon: "pause-circle-outline", color: colors.muted, params: { active: false }, action: "reactivate" },
  admins: { title: "currentAdmins", label: "admin", icon: "shield-checkmark-outline", params: { role: "admin" }, action: "revokeAdmin" },
  instructors: { title: "currentInstructors", label: "instructorRole", icon: "school-outline", params: { role: "instructor" }, action: "revokeInstructor" },
  adminCandidates: { title: "verifiedUsers", label: "eligibleMembers", icon: "person-add-outline", color: colors.blue, params: { verified: true }, action: "grantAdmin" },
  instructorCandidates: { title: "verifiedUsers", label: "eligibleMembers", icon: "person-add-outline", color: colors.blue, params: { role: "instructor-candidate", verified: true }, action: "grantInstructor" },
};

const directories = {
  users: { title: "manageUsers", keys: ["pending", "verified", "inactive"] },
  admins: { title: "manageAdmins", keys: ["admins", "adminCandidates"] },
  instructors: { title: "manageInstructors", keys: ["instructors", "instructorCandidates"] },
};

const actions = {
  verifyMember: [updateUserVerifiedStatus, true, "addVerifiedUserFailed", "checkmark"],
  unverifyMember: [updateUserVerifiedStatus, false, "removeVerifiedUserFailed", "remove-circle-outline"],
  grantAdmin: [updateUserAdminStatus, true, "addAdminFailed", "shield-checkmark-outline"],
  revokeAdmin: [updateUserAdminStatus, false, "removeAdminFailed", "shield-outline"],
  grantInstructor: [updateUserInstructorStatus, true, "addInstructorFailed", "school-outline"],
  revokeInstructor: [updateUserInstructorStatus, false, "removeInstructorFailed", "remove-circle-outline"],
  reactivate: [updateUserActiveStatus, true, "reactivateFailed", "refresh"],
  deactivate: [updateUserActiveStatus, false, "deactivateFailed", "pause-circle-outline"],
  delete: [deleteUser, undefined, "deleteUserFailed", "trash-outline"],
};

function usePeople(group, term) {
  return useAdminList(["people", group, term], (page) =>
    getAllUsers({ role: "user", ...groups[group].params, q: term, page }), { enabled: !!group });
}

export default function ManageAdminsPage(props) {
  return <PeopleDirectory {...props} mode="admins" />;
}

export function ManageInstructorsPage(props) {
  return <PeopleDirectory {...props} mode="instructors" />;
}

export function ManageUsersPage(props) {
  return <PeopleDirectory key={props.route.params?.notificationKey} {...props} mode="users" />;
}

function PeopleDirectory({ navigation, route, mode }) {
  const { user } = useContext(UserContext);
  const { language } = useContext(LanguageContext);
  const { clearNewMembers } = useAdminAlerts();
  const queryClient = useQueryClient();
  const { title, keys } = directories[mode];
  const memberId = mode === "users" && route.params?.memberId;
  const [search, setSearch] = useState(memberId ? "#" + memberId : "");
  const [filter, setFilter] = useState(route.params?.pendingOnly ? "pending" : "all");
  const [collapsed, setCollapsed] = useState({});
  const [busy, setBusy] = useState(null);
  const term = useSearchTerm(search);
  const lists = [usePeople(keys[0], term), usePeople(keys[1], term), usePeople(keys[2], term)];
  // The badge is a single high-water mark for all registrations. Looking
  // at one notified person must not acknowledge everyone else.
  const pendingLoaded = mode === "users" && !term && !search.trim() && !collapsed.pending
    && (filter === "all" || filter === "pending") && lists[0].isSuccess && !lists[0].isFetching;

  useEffect(() => {
    navigation.setOptions({ headerTitle: i18n.t(title), headerBackTitle: i18n.t("back") });
  }, [navigation, language, title]);

  const seen = useRef(false);
  useFocusEffect(useCallback(() => {
    if (pendingLoaded && !seen.current) {
      seen.current = true;
      clearNewMembers();
    }
  }, [pendingLoaded, clearNewMembers]));
  useFocusEffect(useCallback(() => () => { seen.current = false; }, []));

  const perform = async (key, person) => {
    if (busy || person.id === user.id) return;
    const [update, value, errorKey] = actions[key];
    const name = formatUserName(person) || person.email;
    const confirm = (titleKey, messageKey, confirmKey, destructive = true) => confirmAction({
      title: i18n.t(titleKey), message: [name, messageKey && i18n.t(messageKey)].filter(Boolean).join("\n"),
      cancelText: i18n.t("cancel"), confirmText: i18n.t(confirmKey), destructive,
    });
    if (key === "deactivate") {
      if (!await confirm("deactivateUserTitle", "deactivateUserMessage", "continue")) return;
      if (!await confirm("areYouSure", "deactivateConfirmMessage", key)) return;
    } else if (key === "delete") {
      if (!await confirm("deleteUserTitle", "deleteUserMessage", key)) return;
    } else if (!await confirm("areYouSure", null, key, !value)) return;
    setBusy(person.id);
    try {
      await update(person.id, value);
      await queryClient.invalidateQueries({ queryKey: ["admin", user.id, "people"] });
    } catch (error) {
      const lastAdmin = key === "revokeAdmin" && error.response?.status === 409;
      showAlert(i18n.t("error"), i18n.t(lastAdmin ? "atLeastOneAdmin" : errorKey));
    } finally {
      setBusy(null);
    }
  };

  const sections = keys.map((key, index) => {
    const list = lists[index];
    const group = groups[key];
    const data = list.items.filter((person) =>
      key === "admins" || key === "instructors" ||
      (!person.admin && person.id !== user?.id && (key !== "instructorCandidates" || !person.instructor)));
    const count = list.hasNextPage ? list.total : data.length;
    return { ...group, key, list, count: list.isPending || list.isError ? null : count,
      data: collapsed[key] ? [] : data };
  });

  const renderPerson = ({ item, section }) => {
    const name = formatUserName(item);
    const self = item.id === user.id;
    const action = section.action;
    const secondary = section.key === "inactive" ? "delete" : "deactivate";
    const canSuspend = mode !== "admins" && !self && !item.admin;
    return (
      <View style={[ui.card, String(item.id) === String(memberId) && styles.highlight]}>
        <View style={styles.identity}>
          <View style={styles.avatar}><Text style={styles.initial}>{Array.from(name || item.email || "?")[0]}</Text></View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={ui.title}>{name}{self && i18n.t("you")}</Text>
            <Text selectable style={ui.meta}>{item.email}</Text>
          </View>
        </View>
        {!self && (
          <View style={ui.row}>
            <Action label={i18n.t(action)} icon={actions[action][3]} tone={actions[action][1] ? "primary" : "normal"}
              onPress={() => perform(action, item)} disabled={busy != null} busy={busy === item.id} />
            {canSuspend && <Action label={i18n.t(secondary)} icon={actions[secondary][3]} tone="danger"
              onPress={() => perform(secondary, item)} disabled={busy != null} />}
          </View>
        )}
      </View>
    );
  };

  if (!user?.admin) return <Text style={ui.center}>{i18n.t("notAuthorized")}</Text>;
  const viewingMember = memberId && search === "#" + memberId;
  const matched = viewingMember && sections.find((section) => section.count > 0);
  const active = filter === "all" && matched ? [matched]
    : sections.filter((section) => filter === "all" || section.key === filter);
  return (
    <SectionList
      style={ui.screen} contentContainerStyle={ui.list}
      sections={active} keyExtractor={(item) => String(item.id)}
      stickySectionHeadersEnabled keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      onRefresh={() => active.forEach(({ list }) => list.refresh())}
      refreshing={active.some(({ list }) => list.isRefetching)}
      ListHeaderComponent={
        <View style={ui.toolbar}>
          <Search value={search} onChange={(text) => {
            setSearch(text);
            setCollapsed({});
          }} placeholder={i18n.t("memberSearch")} />
          {viewingMember ? (
            <Action label={i18n.t("viewPendingMembers")} icon="people-outline" onPress={() => {
              setSearch("");
              setFilter("pending");
              setCollapsed({});
            }} />
          ) : (
            <Filters value={filter} options={[{ key: "all", label: i18n.t("all") },
              ...sections.map(({ key, label, count }) => ({ key, label: i18n.t(label), count }))]}
              onChange={(key) => {
                setFilter(key);
                setCollapsed({});
              }} />
          )}
        </View>
      }
      renderSectionHeader={({ section }) => (
        <GroupHeader title={i18n.t(section.title)} icon={section.icon} count={section.count}
          color={section.color} collapsed={!!collapsed[section.key]}
          onPress={() => setCollapsed((prev) => ({ ...prev, [section.key]: !prev[section.key] }))} />
      )}
      renderItem={renderPerson}
      renderSectionFooter={({ section: { key, data, list } }) => {
        if (collapsed[key]) return null;
        if (list.isPending || list.isFetchingNextPage) return <ActivityIndicator style={ui.center} color={colors.teal} />;
        if (list.isError) return <Action icon="refresh" label={i18n.t("retry")} onPress={list.isFetchNextPageError ? list.more : list.refresh} />;
        if (list.hasNextPage) return <Action icon="chevron-down" label={i18n.t("loadMore")} onPress={list.more} />;
        if (!data.length) return <Text style={[ui.meta, ui.center]}>{i18n.t("noMatches")}</Text>;
        return null;
      }}
    />
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: "row", gap: 12, alignItems: "center" },
  avatar: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.mint, alignItems: "center", justifyContent: "center" },
  initial: { color: colors.teal, fontSize: 19, fontWeight: "700" },
  highlight: { borderColor: colors.teal, borderWidth: 2 },
});
