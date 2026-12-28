import { Action, AdminCollection, CollectionBar, ui, useAdminList, Search } from "./AdminUI";
import React, { useContext, useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  StyleSheet,
  TextInput,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import {
  getAllAnnouncements,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
} from "../../service/AnnouncementService";
import {
  getPresignedUploadUrl,
  uploadFileToOSS,
  deleteOwnUpload,
  resolvePresignedAssetUrl,
} from "../../service/OSSService";
import { getLocalUri as getCachedMedia } from "../../service/MediaCacheService";
import CachedImage from "../../components/CachedImage";
import ImageCropModal from "../../components/ImageCropModal";
import { confirmAction } from "../../utils/confirmAction";
import { showAlert } from "../../utils/showAlert";
import * as ImagePicker from "expo-image-picker";
import i18n from "../../../i18n";
import { LanguageContext } from "../../context/LanguageContext";

export default function ManageAnnouncementsPage() {
  const navigation = useNavigation();
  const { language } = useContext(LanguageContext);
  const [search, setSearch] = useState("");
  const list = useAdminList(["announcements"], async () => ({ data: await getAllAnnouncements() }));
  const matches = list.items.filter((item) =>
    [item.title, item.announcementLink].join(" ").toLowerCase().includes(search.trim().toLowerCase()));

  useEffect(() => {
    navigation.setOptions({ title: i18n.t("manageAnnouncements"), headerBackTitle: i18n.t("back") });
  }, [navigation, language]);

  const handleDeleteAnnouncement = async (announcement) => {
    const confirmed = await confirmAction({
      title: i18n.t("deleteAnnouncement"),
      message: i18n.t("areYouSure"),
      confirmText: i18n.t("delete"),
      cancelText: i18n.t("cancel"),
      destructive: true,
    });

    if (!confirmed) return;

    try {
      // The backend removes the image only after the DB delete commits.
      await deleteAnnouncement(announcement.id);

      list.refresh();
    } catch (error) {
      showAlert(i18n.t("error"), i18n.t("deleteAnnouncementFailed"), [
        { text: i18n.t("ok") },
      ]);
    }
  };

  return (
    <AdminCollection list={list} data={matches} empty={i18n.t(search ? "noMatches" : "noAnnouncements")}
      toolbar={
        <>
          <CollectionBar label={i18n.t("addAnnouncement")} onAdd={() => navigation.navigate("AddAnnouncement")}
            onRefresh={list.refresh} count={list.data && list.items.length} limit={10} limitLabel={i18n.t("announcementLimit")} />
          <Search value={search} onChange={setSearch} placeholder={i18n.t("adminSearchNews")} />
        </>
      }
      renderItem={({ item }) => (
        <View style={ui.card}>
          <CachedImage uri={item.imageUrl} type="announcement" resizeMode="contain"
            style={{ width: "100%", aspectRatio: 2.4, borderRadius: 12 }} />
          <Text style={ui.title}>{item.title}</Text>
          {!!item.announcementLink && <Text style={ui.meta} numberOfLines={2} selectable>{item.announcementLink}</Text>}
          <View style={ui.row}>
            <Action tone="primary" label={i18n.t("edit")} icon="pencil"
              onPress={() => navigation.navigate("EditAnnouncement", { announcement: item })} />
            <Action tone="danger" label={i18n.t("delete")} icon="trash-outline"
              onPress={() => handleDeleteAnnouncement(item)} />
          </View>
        </View>
      )} />
  );
}

export function AddAnnouncementPage() {
  const navigation = useNavigation();
  const [title, setTitle] = useState("");
  const [announcementLink, setAnnouncementLink] = useState("");
  const [image, setImage] = useState(null);
  const [uploading, setUploading] = useState(false);

  // Assume https:// when the user omits the scheme (e.g. "www.pingan.org.sg"),
  // but leave an explicit scheme untouched so non-web ones still get rejected.
  const normalizeLink = (value) =>
    value && !value.includes("://") ? `https://${value}` : value;

  const isValidHttpUrl = (value) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  };

  const handleChooseImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [6, 3],
      quality: 1,
    });

    if (!result.canceled && result.assets.length > 0) {
      setImage(result.assets[0].uri);
    }
  };

  const handleUpload = async () => {
    if (uploading) return; // ignore repeat taps while uploading
    const trimmedTitle = title.trim();
    const normalizedLink = normalizeLink(announcementLink.trim());

    if (!trimmedTitle || !image) {
      showAlert(i18n.t("error"), i18n.t("fillTitleAndImage"), [
        { text: i18n.t("ok") },
      ]);
      return;
    }

    if (trimmedTitle.length > 70) {
      showAlert(i18n.t("error"), i18n.t("titleLessThan70"), [
        { text: i18n.t("ok") },
      ]);
      return;
    }

    if (normalizedLink && !isValidHttpUrl(normalizedLink)) {
      showAlert(i18n.t("error"), i18n.t("invalidAnnouncementLink"), [
        { text: i18n.t("ok") },
      ]);
      return;
    }

    setUploading(true);
    let uploadedImageUrl = null;
    try {
      const fileName = `announcement_${Date.now()}.jpeg`;

      // Get Presigned URL
      const presignedUrl = await getPresignedUploadUrl(
        fileName,
        "announcement"
      );

      // Upload Image to OSS
      uploadedImageUrl = await uploadFileToOSS(image, presignedUrl);

      // Save Announcement in DB
      await createAnnouncement(trimmedTitle, uploadedImageUrl, normalizedLink);

      showAlert(i18n.t("success"), i18n.t("addAnnouncementSuccess"), [
        { text: i18n.t("ok") },
      ]);
      navigation.goBack();
    } catch (error) {
      if (uploadedImageUrl) {
        try {
          await deleteOwnUpload(uploadedImageUrl, "announcement");
        } catch (cleanupError) {
          console.warn("Failed to clean up unreferenced announcement upload:", cleanupError);
        }
      }
      console.error("Error adding announcement:", error);
      const backendMessage =
        error?.response?.data?.message ||
        (typeof error?.response?.data === "string" ? error.response.data : "");
      const failureMessage = backendMessage || error?.message || i18n.t("addAnnouncementFailed");
      showAlert(i18n.t("error"), failureMessage, [
        { text: i18n.t("ok") },
      ]);
    } finally {
      setUploading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.header}>{i18n.t("addAnnouncement")}</Text>
      <TextInput
        style={styles.input}
        placeholder={i18n.t("enterAnnouncementTitle")}
        value={title}
        multiline={true}
        numberOfLines={2}
        textAlignVertical="top"
        onChangeText={setTitle}
      />
      <Text style={{ marginBottom: 10, marginLeft: 5 }}>{title.length}/70</Text>

      <TextInput
        style={styles.input}
        placeholder={i18n.t("enterAnnoucementLink")}
        value={announcementLink}
        multiline={false}
        numberOfLines={1}
        textAlignVertical="top"
        onChangeText={setAnnouncementLink}
      />

      <TouchableOpacity style={styles.imagePicker} onPress={handleChooseImage}>
        <Text style={styles.imagePickerText}>
          {image ? i18n.t("changeImage") : i18n.t("chooseImage")}
        </Text>
      </TouchableOpacity>

      {image && <Image source={{ uri: image }} style={styles.previewImage} />}

      <TouchableOpacity
        style={[styles.addButton, uploading && styles.addButtonDisabled]}
        onPress={handleUpload}
        disabled={uploading}
      >
        <Text style={styles.addButtonText}>
          {uploading ? i18n.t("uploading") : i18n.t("uploadAnnouncement")}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

/**
 * Edit an existing announcement: title, link, a brand-new picture, or a re-crop
 * of the current one. Every picture change uploads under a NEW object key —
 * that is what lets CachedImage cache covers by path — and the backend deletes
 * the replaced object once the update commits.
 */
export function EditAnnouncementPage() {
  const navigation = useNavigation();
  const route = useRoute();
  const announcement = route.params?.announcement || {};

  const [title, setTitle] = useState(announcement.title || "");
  const [announcementLink, setAnnouncementLink] = useState(announcement.announcementLink || "");
  // Local file replacing the current cover; null = keep the stored picture.
  const [newImage, setNewImage] = useState(null);
  const [saving, setSaving] = useState(false);
  const [cropSource, setCropSource] = useState(null);
  const [preparingCrop, setPreparingCrop] = useState(false);

  const normalizeLink = (value) =>
    value && !value.includes("://") ? `https://${value}` : value;

  const isValidHttpUrl = (value) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  };

  const handleChooseImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [6, 3],
      quality: 1,
    });
    if (!result.canceled && result.assets.length > 0) {
      setNewImage(result.assets[0].uri);
    }
  };

  const handleRecrop = async () => {
    if (preparingCrop) return;
    // A freshly picked local image can be re-cropped directly; the stored cover
    // is downloaded once through the media cache (the same path CachedImage uses).
    if (newImage) {
      setCropSource(newImage);
      return;
    }
    setPreparingCrop(true);
    try {
      const local = await getCachedMedia(announcement.imageUrl, (u) =>
        resolvePresignedAssetUrl(u, "announcement")
      );
      if (!local) throw new Error("Could not load the current picture.");
      setCropSource(local);
    } catch (error) {
      showAlert(i18n.t("error"), error?.message || i18n.t("somethingWentWrong"), [
        { text: i18n.t("ok") },
      ]);
    } finally {
      setPreparingCrop(false);
    }
  };

  const handleSave = async () => {
    if (saving) return;
    const trimmedTitle = title.trim();
    const normalizedLink = normalizeLink(announcementLink.trim());

    if (!trimmedTitle) {
      showAlert(i18n.t("error"), i18n.t("fillTitleAndImage"), [{ text: i18n.t("ok") }]);
      return;
    }
    if (trimmedTitle.length > 70) {
      showAlert(i18n.t("error"), i18n.t("titleLessThan70"), [{ text: i18n.t("ok") }]);
      return;
    }
    if (normalizedLink && !isValidHttpUrl(normalizedLink)) {
      showAlert(i18n.t("error"), i18n.t("invalidAnnouncementLink"), [{ text: i18n.t("ok") }]);
      return;
    }

    setSaving(true);
    let uploadedImageUrl = null;
    try {
      let imageUrl = announcement.imageUrl;
      if (newImage) {
        const fileName = `announcement_${Date.now()}.jpeg`;
        const presignedUrl = await getPresignedUploadUrl(fileName, "announcement");
        uploadedImageUrl = await uploadFileToOSS(newImage, presignedUrl);
        imageUrl = uploadedImageUrl;
      }

      // The backend deletes the replaced picture only after this update commits.
      await updateAnnouncement(announcement.id, trimmedTitle, imageUrl, normalizedLink);

      showAlert(i18n.t("success"), i18n.t("updateAnnouncementSuccess"), [
        { text: i18n.t("ok") },
      ]);
      navigation.goBack();
    } catch (error) {
      if (uploadedImageUrl) {
        try {
          await deleteOwnUpload(uploadedImageUrl, "announcement");
        } catch (cleanupError) {
          console.warn("Failed to clean up unreferenced announcement upload:", cleanupError);
        }
      }
      const backendMessage =
        error?.response?.data?.message ||
        (typeof error?.response?.data === "string" ? error.response.data : "");
      showAlert(
        i18n.t("error"),
        backendMessage || error?.message || i18n.t("updateAnnouncementFailed"),
        [{ text: i18n.t("ok") }]
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.header}>{i18n.t("editAnnouncement")}</Text>
      <TextInput
        style={styles.input}
        placeholder={i18n.t("enterAnnouncementTitle")}
        value={title}
        multiline={true}
        numberOfLines={2}
        textAlignVertical="top"
        onChangeText={setTitle}
      />
      <Text style={{ marginBottom: 10, marginLeft: 5 }}>{title.length}/70</Text>

      <TextInput
        style={styles.input}
        placeholder={i18n.t("enterAnnoucementLink")}
        value={announcementLink}
        multiline={false}
        numberOfLines={1}
        textAlignVertical="top"
        onChangeText={setAnnouncementLink}
      />

      <View style={styles.imageActionsRow}>
        <TouchableOpacity style={[styles.imagePicker, styles.imageActionButton]} onPress={handleChooseImage}>
          <Text style={styles.imagePickerText}>{i18n.t("changeImage")}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.imagePicker, styles.imageActionButton]}
          onPress={handleRecrop}
          disabled={preparingCrop}
        >
          <Text style={styles.imagePickerText}>
            {preparingCrop ? i18n.t("uploading") : i18n.t("recropImage")}
          </Text>
        </TouchableOpacity>
      </View>

      {newImage ? (
        <Image source={{ uri: newImage }} style={styles.previewImage} />
      ) : (
        <CachedImage
          uri={announcement.imageUrl}
          type="announcement"
          style={styles.previewImage}
        />
      )}

      <TouchableOpacity
        style={[styles.addButton, saving && styles.addButtonDisabled]}
        onPress={handleSave}
        disabled={saving}
      >
        <Text style={styles.addButtonText}>
          {saving ? i18n.t("uploading") : i18n.t("save")}
        </Text>
      </TouchableOpacity>

      <ImageCropModal
        visible={cropSource !== null}
        imageUri={cropSource}
        onCancel={() => setCropSource(null)}
        onCropped={(uri) => {
          setNewImage(uri);
          setCropSource(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: "#fff",
  },
  header: {
    fontSize: 22,
    fontWeight: "bold",
    marginBottom: 20,
    textAlign: "center",
  },
  imageActionsRow: {
    flexDirection: "row",
    gap: 10,
  },
  imageActionButton: {
    flex: 1,
  },
  addButton: {
    backgroundColor: "#007BFF",
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 40,
    marginBottom: 20,
  },
  addButtonDisabled: {
    backgroundColor: "#ccc",
    padding: 12,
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
  input: {
    height: 60,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
    fontSize: 16,
    lineHeight: 24,
  },
  imagePicker: {
    backgroundColor: "#ddd",
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
    marginBottom: 10,
    marginTop: 10,
  },
  imagePickerText: {
    fontSize: 16,
    color: "#555",
  },
  previewImage: {
    width: "100%",
    height: 200,
    borderRadius: 8,
    marginBottom: 10,
  },
});
