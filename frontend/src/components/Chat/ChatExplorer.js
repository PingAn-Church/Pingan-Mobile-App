import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import i18n from "../../../i18n";
import { chatRequest } from "../../service/chatExtras";
import { subscribeMessageRemovals } from "../../service/ModerationEventService";
import { getMessageDate, senderDisplayName } from "../../utils/chatMessageDisplay";
import { messagePreview } from "../../utils/messageKinds";
import { dayWindow } from "../../utils/chatDates";
import ChatImage from "./ChatImage";

export const resources = [
  ["image", "images-outline"], ["links", "link-outline"], ["voice", "mic-outline"],
  ["event", "calendar-outline"], ["poll", "stats-chart-outline"], ["notice", "megaphone-outline"],
];

export default function ChatExplorer({ conversationId, conversationType, language, initialKind, onClose, onJump, resolveUri }) {
  const [kind, setKind] = useState(initialKind || "all");
  const [q, query] = useState("");
  const [sender, setSender] = useState("");
  const [day, setDay] = useState("");
  const [expanded, expand] = useState(false);
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");
  const controller = useRef(null);

  const removedIds = useRef(new Set());
  const stillVisible = row => !removedIds.current.has(String(row.messageId))
    && !(row.type === "notice" && removedIds.current.has(String(row.replyToMessageId)));
  useEffect(() => {
    removedIds.current.clear();
    return subscribeMessageRemovals(conversationId, change => {
      const id = String(change.messageId);
      removedIds.current.add(id);
      setResults(rows => rows.filter(stillVisible));
    });
  }, [conversationId]);

  async function search(before) {
    const dates = dayWindow(day.trim());
    if (!dates) {
      setBusy(false);
      setError("chatDateError");
      return;
    }
    const { signal } = controller.current;
    setBusy(true);
    setError("");
    try {
      const page = await chatRequest("search", {
        conversationId, conversationType, kind, sender, q, before, ...dates,
      }, "get", undefined, signal);
      if (signal.aborted) return;
      const rows = page.messages.filter(stillVisible);
      setResults(prev => before ? [...prev, ...rows] : rows);
      setMore(page.hasMore);
    } catch {
      if (!signal.aborted) setError("chatSearchRetry");
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }

  useEffect(() => {
    controller.current = new AbortController();
    setResults([]);
    setMore(false);
    setError("");
    setBusy(true);
    const timer = setTimeout(() => search(), 320);
    return () => {
      controller.current.abort();
      clearTimeout(timer);
    };
  }, [q, kind, sender, day, conversationId, conversationType]);

  const jump = item => {
    Keyboard.dismiss();
    onClose();
    onJump(String(item.messageId));
  };
  const kinds = ["all", "mentions", ...resources.map(([key]) => key), "text", "sticker"];
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={s.screen}>
        <View style={s.top}>
          <Pressable accessibilityLabel={i18n.t("cancel")} onPress={onClose} hitSlop={12}>
            <Ionicons name="close" size={26} />
          </Pressable>
          <Text style={s.title}>{i18n.t("chatHistorySearch")}</Text>
          <Pressable onPress={() => expand(!expanded)} hitSlop={12}>
            <Text style={s.link}>{i18n.t("chatFilters")}{sender || day ? " •" : ""}</Text>
          </Pressable>
        </View>
        <TextInput style={s.input} placeholder={i18n.t("chatKeyword")} value={q} maxLength={200}
          clearButtonMode="while-editing" onChangeText={query} returnKeyType="search" autoFocus={initialKind === "all"} />
        {expanded && <View style={s.top}>
          <TextInput style={[s.input, s.fill]} placeholder={i18n.t("chatSender")} value={sender} maxLength={100} onChangeText={setSender} />
          <TextInput style={[s.input, s.fill]} placeholder="YYYY-MM-DD" value={day} maxLength={10} onChangeText={setDay} />
        </View>}
        <View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.tabs}>
            {kinds.filter(key => conversationType === "group" || !["mentions", "poll", "notice"].includes(key)).map(key =>
              <Pressable key={key} accessibilityState={{ selected: kind === key }} style={[s.tab, kind === key && s.selected]}
                onPress={() => { setKind(key); if (["voice", "image"].includes(key)) query(""); }}>
                <Text style={{ color: kind === key ? "white" : "#334155" }}>{i18n.t("chatKind_" + key)}</Text>
              </Pressable>
            )}
          </ScrollView>
        </View>
        <FlatList data={results} keyExtractor={m => String(m.messageId)} keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets
          renderItem={({ item }) => (
            <Pressable onPress={() => jump(item)} style={s.row}>
              <View style={s.meta}>
                <Text style={s.name} numberOfLines={1}>{senderDisplayName(item, language)}</Text>
                <Text style={s.date}>{getMessageDate(item).toLocaleString()}</Text>
              </View>
              {item.type === "image" && resolveUri
                ? <ChatImage message={item} resolveUri={resolveUri} onPress={() => jump(item)} />
                : <Text numberOfLines={4} style={s.body}>{item.type === "text" ? item.content : messagePreview(item)}</Text>}
            </Pressable>
          )}
          ListEmptyComponent={!busy && !error ? <Text style={s.center}>{i18n.t("chatNoResults")}</Text> : null}
          ListFooterComponent={busy ? <ActivityIndicator style={s.center} /> : error || more ?
            <Pressable disabled={error === "chatDateError"} onPress={() => search(results.at(-1)?.messageId)}>
              <Text style={[s.link, s.center]}>{i18n.t(error || "chatMoreResults")}</Text>
            </Pressable> : null}
        />
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F4F6FA", paddingHorizontal: 16 },
  top: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  title: { fontWeight: "700", fontSize: 18, flex: 1 },
  input: { backgroundColor: "white", padding: 12, borderRadius: 14, fontSize: 16, color: "#15213A" },
  fill: { flex: 1, minWidth: 0 },
  tabs: { gap: 8, paddingVertical: 12 },
  tab: { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: "#E5EAF3" },
  selected: { backgroundColor: "#195DB7" },
  row: { backgroundColor: "white", borderRadius: 14, marginBottom: 8, padding: 14, gap: 7 },
  meta: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  name: { color: "#1A5DA4", fontWeight: "600", flexShrink: 1 },
  date: { color: "#65728A", fontSize: 12 },
  body: { color: "#18273C", fontSize: 16, lineHeight: 23 },
  link: { color: "#165AB7", fontWeight: "600" },
  center: { textAlign: "center", padding: 22 },
});
