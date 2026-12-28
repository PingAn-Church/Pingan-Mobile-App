import React, { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { chatRequest } from "../../service/chatExtras";
import i18n from "../../../i18n";

export function useMemberLabels(id) {
  const [labels, setLabels] = useState({});
  useFocusEffect(useCallback(() => {
    setLabels({});
    if (!id) return;
    const controller = new AbortController();
    chatRequest("groups/" + id + "/labels", {}, "get", undefined, controller.signal)
      .then(value => { if (!controller.signal.aborted) setLabels(value); }).catch(() => {});
    return () => controller.abort();
  }, [id]));
  return [labels, setLabels];
}

export function LabelEditor({ member, initial, onClose, onSave }) {
  const [value, change] = useState(initial || "");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await onSave(value.trim());
      onClose();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={s.backdrop}>
        <View style={s.card}>
          <Text style={s.title}>{member} · {i18n.t("chatMemberLabel")}</Text>
          <Text>{i18n.t("chatLabelHelp")}</Text>
          <TextInput autoFocus maxLength={20} style={s.input} value={value} onChangeText={change}
            placeholder={i18n.t("chatLabelExample")} />
          {failed && <Text style={{ color: "#B42318" }}>{i18n.t("chatLabelFailed")}</Text>}
          <View style={s.row}>
            <Pressable onPress={onClose} disabled={busy}><Text style={s.action}>{i18n.t("cancel")}</Text></Pressable>
            <Pressable onPress={save} disabled={busy}><Text style={s.action}>{i18n.t(busy ? "saving" : "save")}</Text></Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
const s = StyleSheet.create({
  backdrop: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0006" },
  card: { gap: 14, padding: 20, width: "90%", maxWidth: 420, borderRadius: 18, backgroundColor: "white" },
  title: { fontSize: 18, fontWeight: "700" },
  row: { flexDirection: "row", justifyContent: "space-between" },
  input: { backgroundColor: "#EFF4FA", padding: 12, borderRadius: 12, fontSize: 16 },
  action: { padding: 12, fontWeight: "600", color: "#145CAB" },
});
