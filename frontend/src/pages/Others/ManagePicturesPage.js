import { Action, AdminCollection, CollectionBar, ui, useAdminList, colors } from "./AdminUI";
import React, { useContext, useEffect, useState } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  Modal,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import {
  fetchPictures,
  deletePicture,
  getPresignedUploadUrl,
  uploadFileToOSS,
} from "../../service/OSSService";
import CachedImage from "../../components/CachedImage";
import { confirmAction } from "../../utils/confirmAction";
import i18n from "../../../i18n";
import { LanguageContext } from "../../context/LanguageContext";
import { showAlert } from "../../utils/showAlert";


export default function ManagePicturesPage() {
  const navigation = useNavigation();
  const [preview, setPreview] = useState(null);
  const { language } = useContext(LanguageContext);
  const { width, fontScale } = useWindowDimensions();
  const list = useAdminList(["pictures"], (marker) => fetchPictures("event", { size: 20, marker: marker || null }));
  useEffect(() => {
    navigation.setOptions({ title: i18n.t("managePictures"), headerBackTitle: i18n.t("back") });
  }, [navigation, language]);

  const handleDeletePicture = async (fileUrl) => {
    const fileName = fileUrl.split("/").pop().split("?")[0];
    const confirmed = await confirmAction({
      title: i18n.t("delete"),
      message: i18n.t("areYouSure"),
      confirmText: i18n.t("delete"),
      cancelText: i18n.t("cancel"),
      destructive: true,
    });

    if (!confirmed) return;

    try {
      await deletePicture(fileName, "event");
      list.refresh();
    } catch (error) {
      showAlert(i18n.t("error"), i18n.t("deletePicFailed"), [
        { text: i18n.t("ok") },
      ]);
    }
  };

  return (
    <>
      <AdminCollection list={list} empty={i18n.t("noPics")} columns={width >= 768 ? 3 : fontScale > 1.5 ? 1 : 2}
        toolbar={
          <CollectionBar label={i18n.t("addPic")} limit={20} limitLabel={i18n.t("picLimit")}
            count={list.data && list.items.length} onRefresh={list.refresh} onAdd={() => navigation.navigate("AddPicture")} />
        }
        renderItem={({ item }) => (
          <View style={[ui.card, { padding: 8, gap: 8 }]}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={i18n.t("preview")}
              onPress={() => setPreview(item)}>
              <CachedImage uri={item.split("?")[0]} type="event" resizeMode="cover"
                style={{ width: "100%", aspectRatio: 1, borderRadius: 12, backgroundColor: colors.paper }} />
              <View style={styles.expand}><Ionicons name="expand" size={16} color="white" /></View>
            </TouchableOpacity>
            <Action label={i18n.t("delete")} icon="trash-outline" tone="danger"
              onPress={() => handleDeletePicture(item)} />
          </View>
        )} />
      <Modal visible={!!preview} transparent animationType="fade" onRequestClose={() => setPreview(null)}>
        <View style={styles.viewer}>
          {preview && <CachedImage uri={preview.split("?")[0]} type="event" resizeMode="contain"
            style={{ width: "100%", flex: 1 }} />}
          <Action icon="close" label={i18n.t("adminClose")} onPress={() => setPreview(null)} />
        </View>
      </Modal>
    </>
  );
}

export function AddPicturePage() {
  const navigation = useNavigation();
  const [selectedImage, setSelectedImage] = useState(null);
  const [uploading, setUploading] = useState(false);

  const pickImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 1,
    });

    if (!result.canceled) {
      setSelectedImage(result.assets[0].uri);
    }
  };

  const handleUpload = async () => {
    if (uploading) return; // ignore repeat taps while uploading
    if (!selectedImage) {
      showAlert(i18n.t("error"), i18n.t("noPicSelected"), [
        { text: i18n.t("ok") },
      ]);
      return;
    }

    setUploading(true);
    try {
      const fileName = `event_${Date.now()}.jpg`; // Change prefix to "announcement_" if needed
      const presignedUrl = await getPresignedUploadUrl(fileName, "event");
      const uploadedUrl = await uploadFileToOSS(selectedImage, presignedUrl);

      showAlert(i18n.t("success"), i18n.t("imageUploadSuccess"), [
        { text: i18n.t("ok") },
      ]);
      navigation.goBack();
    } catch (error) {
      showAlert(i18n.t("error"), i18n.t("imageUploadFailed"), [
        { text: i18n.t("ok") },
      ]);
    } finally {
      setUploading(false);
    }
  };

  return (
    <View style={styles.uploadContainer}>
      <Text style={styles.header}>{i18n.t("addPicPageTitle")}</Text>

      {selectedImage && (
        <View style={styles.imagePreviewContainer}>
          <Text style={styles.subHeader}>{i18n.t("imagePreview")}</Text>
          <Image source={{ uri: selectedImage }} style={styles.previewImage} />
        </View>
      )}

      <TouchableOpacity style={styles.pickButton} onPress={pickImage}>
        <Ionicons name="image" size={30} color="white" />
        <Text style={styles.pickButtonText}>
          {selectedImage ? i18n.t("changeImage") : i18n.t("chooseImage")}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.uploadButton, uploading && styles.disabledButton]}
        onPress={handleUpload}
        disabled={uploading}
      >
        <Text style={styles.uploadButtonText}>
          {uploading ? i18n.t("uploading") : i18n.t("uploadImage")}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { fontSize: 24, fontWeight: "bold", marginBottom: 20 },
  subHeader: {
    fontSize: 18,
    marginBottom: 15,
  },
  // Width follows the live column count (see numColumns), not the platform,
  // so rotation/resize can move between 2 and 3 columns without overflow.
  viewer: { flex: 1, backgroundColor: "rgba(8,20,35,0.95)", paddingVertical: 52, gap: 16, alignItems: "center" },
  expand: { position: "absolute", bottom: 8, right: 8, backgroundColor: "#162F46A0", borderRadius: 10, padding: 7 },
  uploadContainer: {
    flex: 1,
    padding: 20,
  },
  pickButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#28a745",
    padding: 13,
    borderRadius: 10,
    width: "100%",
    marginTop: 20,
    marginBottom: 10,
  },
  pickButtonText: {
    color: "white",
    fontSize: 18,
    fontWeight: "bold",
    marginLeft: 10,
  },
  imagePreviewContainer: {
    marginTop: 20,
    alignItems: "center",
    alignSelf: "center", // Keeps the preview centered
    width: "100%",
    maxWidth: 600,       // Prevents it from getting too wide on Web
  },
  previewImage: {
    width: "100%",
    aspectRatio: 4 / 3,  // Matches the picker's aspect ratio
    borderRadius: 10,
    backgroundColor: "#ccc",
    resizeMode: "cover", // Or "contain" depending on preference
  },
  uploadButton: {
    backgroundColor: "#007bff",
    padding: 15,
    borderRadius: 10,
    width: "100%",
    alignItems: "center",
    marginTop: 50,
  },
  uploadButtonText: {
    color: "white",
    fontSize: 18,
    fontWeight: "bold",
  },
  disabledButton: {
    backgroundColor: "#ccc",
  },
});
