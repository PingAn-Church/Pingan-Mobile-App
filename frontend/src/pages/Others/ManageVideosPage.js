import { showAlert } from "../../utils/showAlert";
import { Action, AdminCollection, AdminForm, CollectionBar, ui, useAdminList, colors } from "./AdminUI";
import React, { useState, useContext, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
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
    if (!videoUrl.trim() || !title.trim()) {
      showAlert(i18n.t("error"), i18n.t("enterTitleAndURL"), [
        { text: i18n.t("ok") },
      ]);
      return;
    }

    if (title.length > 35) {
      showAlert(i18n.t("error"), i18n.t("videoTitleLimit"), [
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
      await addVideo(title.trim(), videoData.id, videoData.type);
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
    <AdminForm title={i18n.t("addVideoPageTitle")}>
      <TextInput
        style={ui.formInput}
        placeholder={i18n.t("videoTitle")}
        value={title}
        editable={!submitting}
        maxLength={35}
        onChangeText={setTitle}
      />
      <Text style={ui.meta}>{title.length}/35</Text>
      <TextInput
        style={ui.formInput}
        placeholder={i18n.t("pasteURL")}
        value={videoUrl}
        editable={!submitting}
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
        multiline
        numberOfLines={2}
        textAlignVertical="top"
        onChangeText={setVideoUrl}
      />
      <Action
        label={i18n.t("addVideo")} icon="add" tone="primary"
        busy={submitting} disabled={!title.trim() || !videoUrl.trim()} onPress={handleAddVideo}
      />
    </AdminForm>
  );
}
