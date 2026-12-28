import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { chatRequest } from "../../service/chatExtras";
import { localMinute, parseMinute } from "../../utils/chatDates";
import i18n from "../../../i18n";

export default function ScheduledMessages({ conversationId, conversationType, draft, onScheduled, onClose }) {
  const [items, setItems] = useState([]);
  const [when, setWhen] = useState(() => localMinute(new Date(Date.now() + 3600000)));
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const params = { conversationId, conversationType };
  useEffect(() => {
    let alive = true;
    chatRequest("scheduled", params)
      .then(rows => { if (alive) setItems(rows); })
      .catch(() => { if (alive) setError("scheduleError"); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [conversationId, conversationType]);

  const action = async id => {
    if (submitting.current) return;
    const dueAt = parseMinute(when)?.getTime();
    if (!id && (!dueAt || dueAt <= Date.now() || dueAt > Date.now() + 365 * 86400000)) {
      setError("scheduleDateError");
      return;
    }
    setBusy(true);
    submitting.current = true;
    setError("");
    try {
      if (id) {
        await chatRequest("scheduled/" + id, {}, "delete");
        setItems(previous => previous.filter(item => item.id !== id));
      } else {
        await chatRequest("scheduled", { ...params, dueAt }, "post", draft);
        onScheduled();
      }
    } catch {
      setError("scheduleError");
    } finally {
      setBusy(false);
      submitting.current = false;
    }
  };
  return (
    <Modal visible onRequestClose={() => !busy && onClose()} animationType="slide">
      <SafeAreaView style={s.root}>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <View style={s.row}>
            <Text style={s.title}>{i18n.t("scheduleMessages")}</Text>
            <Pressable onPress={onClose} hitSlop={12} disabled={busy} accessibilityLabel={i18n.t("close")}>
              <Ionicons name="close" size={26} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">
            {draft ? <View style={s.card}>
              <Text style={s.body} numberOfLines={5}>{draft.content}</Text>
              <View style={[s.row, { flexWrap: "wrap" }]}>
                {[10, 60, 1440].map(minutes => (
                  <Pressable key={minutes} style={s.chip} onPress={() => setWhen(localMinute(new Date(Date.now() + minutes * 60000)))}>
                    <Text style={s.link}>{i18n.t("scheduleIn" + minutes)}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={s.note}>{i18n.t("scheduleTime")}</Text>
              <TextInput style={s.input} value={when} onChangeText={setWhen} maxLength={16} editable={!busy}
                autoCorrect={false} placeholder="YYYY-MM-DD HH:mm" />
              <Pressable style={s.submit} disabled={busy} onPress={() => action()}>
                <Text style={s.white}>{i18n.t("scheduleSend")}</Text>
              </Pressable>
            </View> : <Text style={s.note}>{i18n.t("scheduleHint")}</Text>}
            {!!error && <Text style={s.error}>{i18n.t(error)}</Text>}
            {(loading || busy) && <ActivityIndicator />}
            {!loading && !error && !items.length && <Text style={s.note}>{i18n.t("scheduleEmpty")}</Text>}
            {items.map(item => (
              <View style={s.card} key={item.id}>
                <Text style={s.link}>{new Date(item.dueAt).toLocaleString()}</Text>
                {item.failed && <Text style={s.error}>{i18n.t("scheduleFailed")}</Text>}
                <Text selectable style={s.body}>{item.content}</Text>
                <Pressable disabled={busy} onPress={() => action(item.id)} style={s.chip}>
                  <Text style={s.link}>{i18n.t(item.failed ? "delete" : "scheduleCancel")}</Text>
                </Pressable>
              </View>
            ))}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F3F6FA", paddingHorizontal: 18 },
  title: { fontSize: 20, fontWeight: "700", flex: 1, color: "#1E3045" },
  card: { borderRadius: 18, backgroundColor: "white", marginVertical: 10, padding: 16, gap: 12 },
  row: { flexDirection: "row", gap: 8, justifyContent: "space-between", alignItems: "center", paddingVertical: 12 },
  body: { fontSize: 16, color: "#14263A" },
  note: { color: "#586B80", marginVertical: 8 },
  error: { color: "#AB2917", paddingVertical: 10 },
  link: { color: "#1357AE", fontWeight: "600" },
  input: { color: "#14263A", fontSize: 18, padding: 12, borderRadius: 12, backgroundColor: "#F1F5FB" },
  chip: { backgroundColor: "#EDF4FF", borderRadius: 10, padding: 11, alignSelf: "flex-start" },
  submit: { padding: 14, borderRadius: 12, backgroundColor: "#1763C7" },
  white: { textAlign: "center", color: "white", fontWeight: "700", fontSize: 16 },
});
