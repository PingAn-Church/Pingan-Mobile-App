import React, { useRef, useState } from "react";
import { Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import uuid from "react-native-uuid";
import i18n from "../../../i18n";

async function compact(asset) {
  const { uri, width, height } = asset;
  const resize = Math.max(width, height) > 1600
    ? [{ resize: width > height ? { width: 1600 } : { height: 1600 } }] : [];
  try {
    return (await manipulateAsync(uri, resize, { compress: 0.78, format: SaveFormat.JPEG })).uri;
  } catch {
    return uri;
  }
}

export default function PhotoReview({ assets, onCancel, onSend }) {
  const [photos, setPhotos] = useState(assets);
  const [index, setIndex] = useState(0);
  const [original, setOriginal] = useState(false);
  const [caption, setCaption] = useState("");
  const [progress, setProgress] = useState(0);
  const lock = useRef(false);
  const move = offset => {
    const target = index + offset;
    if (target < 0 || target >= photos.length) return;
    const copy = photos.slice();
    copy.splice(target, 0, ...copy.splice(index, 1));
    setPhotos(copy);
    setIndex(target);
  };
  const remove = () => {
    if (photos.length === 1) return onCancel();
    setPhotos(photos.filter((_, i) => i !== index));
    setIndex(Math.min(index, photos.length - 2));
  };
  const send = async () => {
    if (lock.current) return;
    lock.current = true;
    const albumId = photos.length > 1 ? uuid.v4() : null;
    try {
      for (const [i, photo] of photos.entries()) {
        setProgress(i + 1);
        await onSend(original ? photo.uri : await compact(photo), albumId, i, i === photos.length - 1 ? caption.trim() : "");
      }
    } finally {
      onCancel();
    }
  };
  const icon = (name, action, label, off) => (
    <Pressable disabled={!!progress || off} onPress={action} accessibilityLabel={i18n.t(label)} style={s.icon}>
      <Ionicons name={name} color={off ? "#556072" : "white"} size={24} />
    </Pressable>
  );
  return (
    <Modal visible onRequestClose={() => !progress && onCancel()} animationType="slide">
      <SafeAreaView style={s.root}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={s.flex}>
          <View style={s.row}>
            {icon("close", onCancel, "cancel")}
            <Text style={s.label}>{index + 1} / {photos.length}</Text>
            {icon("trash-outline", remove, "delete")}
          </View>
          <Image style={s.flex} resizeMode="contain" source={{ uri: photos[index].uri }} />
          {photos.length > 1 && <View style={s.row}>
            {icon("chevron-back", () => move(-1), "movePhotoLeft", index === 0)}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {photos.map((photo, i) =>
                <Pressable key={photo.uri + i} onPress={() => setIndex(i)}>
                  <Image style={[s.thumb, i === index && { borderColor: "#54ACFF" }]} source={{ uri: photo.uri }} />
                </Pressable>
              )}
            </ScrollView>
            {icon("chevron-forward", () => move(1), "movePhotoRight", index === photos.length - 1)}
          </View>}
          <TextInput style={s.caption} placeholder={i18n.t("photoCaption")} placeholderTextColor="#BAC6D7"
            value={caption} onChangeText={setCaption} editable={!progress} maxLength={1000} />
          <View style={s.row}>
            <Pressable disabled={!!progress} onPress={() => setOriginal(!original)} style={s.row}>
              <Ionicons name={original ? "checkmark-circle" : "ellipse-outline"} color="#86BBFF" size={20} />
              <Text style={s.label}>{i18n.t("photoOriginal")}</Text>
            </Pressable>
            <Pressable disabled={!!progress} onPress={send} style={s.send}>
              <Text style={s.label}>{progress ? progress + " / " + photos.length : i18n.t("send") + " (" + photos.length + ")"}</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#101827" },
  flex: { flex: 1, minHeight: 0 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 8, gap: 5 },
  icon: { padding: 10 },
  label: { color: "white", fontSize: 16, fontWeight: "600" },
  thumb: { width: 58, height: 58, margin: 3, borderWidth: 2, borderColor: "transparent", borderRadius: 9 },
  caption: { marginHorizontal: 16, padding: 12, color: "white", backgroundColor: "#263547", fontSize: 16, borderRadius: 14 },
  send: { backgroundColor: "#1768D7", paddingVertical: 12, paddingHorizontal: 20, borderRadius: 22 },
});
