import { showAlert } from "../../utils/showAlert";
import { Action, AdminCollection, CollectionBar, ui, useAdminList, colors } from "./AdminUI";
import React, { useState, useContext, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import PlatformWebView from "../../components/PlatformWebView";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { addVideo, fetchVideos, deleteVideo } from "../../service/VideoService";
import { confirmAction } from "../../utils/confirmAction";
import i18n from "../../../i18n";
import { LanguageContext } from "../../context/LanguageContext";

const getEmbedUrl = (videoId, type) => {
  return type === "YouTube"
    ? `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1`
    : `https://v.qq.com/txp/iframe/player.html?vid=${videoId}`;
};

export default function ManageVideosPage() {
  const [preview, setPreview] = useState(null);
  const navigation = useNavigation();
  const { language } = useContext(LanguageContext);
  const list = useAdminList(["videos"], (page) => fetchVideos({ page, size: 10 }));
  useEffect(() => {
    navigation.setOptions({ title: i18n.t("manageVideos"), headerBackTitle: i18n.t("back") });
  }, [navigation, language]);

  const handleDeleteVideo = async (id) => {
    const confirmed = await confirmAction({
      title: i18n.t("delete"),
      message: i18n.t("areYouSure"),
      confirmText: i18n.t("delete"),
      cancelText: i18n.t("cancel"),
      destructive: true,
    });

    if (!confirmed) return;

    try {
      await deleteVideo(id);
      list.refresh();
    } catch (error) {
      showAlert(i18n.t("error"), i18n.t("deleteVideoFailed"), [
        { text: i18n.t("ok") },
      ]);
    }
  };

  return (
    <AdminCollection list={list} empty={i18n.t("noVideos")} toolbar={
      <CollectionBar label={i18n.t("addVideo")} count={list.total}
        onRefresh={list.refresh} onAdd={() => navigation.navigate("AddVideo")} />
    } renderItem={({ item }) => {
      const open = preview === item.id;
      return (
        <View style={ui.card}>
          <View style={ui.row}>
            <Ionicons name="videocam-outline" size={19} color={colors.teal} />
            <Text style={[ui.meta, { fontWeight: "700", color: colors.teal }]}>{item.videoType}</Text>
            <Text style={ui.meta} selectable>{item.videoId}</Text>
          </View>
          <Text style={ui.title}>{item.title}</Text>
          {open && (
            <View style={{ aspectRatio: 16 / 9, overflow: "hidden", borderRadius: 12, width: "100%" }}>
              <PlatformWebView source={{ uri: getEmbedUrl(item.videoId, item.videoType) }}
                style={{ flex: 1 }} javaScriptEnabled domStorageEnabled />
            </View>
          )}
          <View style={ui.row}>
            <Action icon={open ? "close" : "play"} label={i18n.t(open ? "adminClose" : "preview")}
              onPress={() => setPreview(open ? null : item.id)} tone="primary" />
            <Action icon="trash-outline" tone="danger" label={i18n.t("delete")}
              onPress={() => handleDeleteVideo(item.id)} />
          </View>
        </View>
      );
    }} />
  );
}

export function AddVideoPage() {
  const navigation = useNavigation();
  const [videoUrl, setVideoUrl] = useState("");
  const [title, setTitle] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const extractVideoId = (url) => {
    const youtubeRegex =
      /(?:youtube\.com\/.*[?&]v=|youtu\.be\/)([a-zA-Z0-9_-]+)/;
    const tencentRegex = /\/x\/(?:page|cover\/\w+)\/([a-zA-Z0-9]+)\.html/;

    const youtubeMatch = url.match(youtubeRegex);
    const tencentMatch = url.match(tencentRegex);

    if (youtubeMatch) {
      return { id: youtubeMatch[1], type: "YouTube" };
    } else if (tencentMatch) {
      return { id: tencentMatch[1], type: "Tencent" };
    } else {
      return null;
    }
  };

  const handleAddVideo = async () => {
    if (submitting) return; // ignore repeat taps while adding
    if (!videoUrl || !title) {
      showAlert(i18n.t("error"), i18n.t("enterTitleAndURL"), [
        { text: i18n.t("ok") },
      ]);
      return;
    }

    if (title.length > 35) {
      showAlert(i18n.t("error"), i18n.t("videoTitleLessThan50"), [
        { text: i18n.t("ok") },
      ]);
      return;
    }

    const videoData = extractVideoId(videoUrl);
    if (!videoData) {
      showAlert(i18n.t("error"), i18n.t("invalidURL"), [
        { text: i18n.t("ok") },
      ]);
      return;
    }

    setSubmitting(true);
    try {
      await addVideo(title, videoData.id, videoData.type);
      setVideoUrl("");
      setTitle("");
      showAlert(i18n.t("success"), i18n.t("addVideoSuccess"), [
        { text: i18n.t("ok"), onPress: () => navigation.goBack() },
      ]);
    } catch (error) {
      showAlert(i18n.t("error"), i18n.t("addVideoFailed"), [
        { text: i18n.t("ok") },
      ]);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.header}>{i18n.t("addVideoPageTitle")}</Text>

      <TextInput
        style={styles.input}
        placeholder={i18n.t("videoTitle")}
        value={title}
        onChangeText={setTitle}
      />
      <Text style={{ marginBottom: 15, fontSize: 16 }}>{title.length}/35</Text>

      <TextInput
        style={styles.inputCopy}
        placeholder={i18n.t("pasteURL")}
        value={videoUrl}
        multiline={true}
        numberOfLines={2}
        textAlignVertical="top"
        onChangeText={setVideoUrl}
      />

      <TouchableOpacity
        style={[styles.addButton2, submitting && { opacity: 0.6 }]}
        onPress={handleAddVideo}
        disabled={submitting}
      >
        {submitting ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.addButtonText}>{i18n.t("addVideo")}</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: "#f5f5f5",
  },
  header: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 20,
  },
  input: {
    // minHeight, not height: a fixed box clips the text at large system fonts.
    minHeight: 40,
    borderColor: "gray",
    borderWidth: 1,
    marginBottom: 5,
    paddingHorizontal: 10,
    backgroundColor: "#fff",
    fontSize: 16,
  },
  inputCopy: {
    height: 60,
    borderColor: "gray",
    borderWidth: 1,
    marginBottom: 20,
    padding: 10,
    backgroundColor: "#fff",
    fontSize: 16,
  },
  addButton2: {
    backgroundColor: "#007BFF",
    padding: 10,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 40,
    marginBottom: 20,
  },
  addButtonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
  },
});
