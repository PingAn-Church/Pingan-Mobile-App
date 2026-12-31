import { useCallback, useRef } from "react";
import { Linking, Platform } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import * as ImagePicker from "expo-image-picker";
import i18n from "../../../i18n";
import { captureChatPhoto } from "../../utils/chatCamera";
import { showAlert } from "../../utils/showAlert";

function showCameraSettings() {
  showAlert(i18n.t("chatActionCamera"), i18n.t("cameraSettingsHint"), [
    { text: i18n.t("cancel"), style: "cancel" },
    {
      text: i18n.t("openSettings"),
      onPress: () => Linking.openSettings().catch(() =>
        showAlert(i18n.t("error"), i18n.t("cameraSettingsHint"))
      ),
    },
  ]);
}

export default function useChatCamera({ conversationId, userId, enabled, onPhoto }) {
  const pending = useRef(null);
  // A permission dialog or the system camera can outlive the original chat.
  useFocusEffect(useCallback(() => {
    return () => {
      if (pending.current !== null) clearTimeout(pending.current);
      pending.current = null;
    };
  }, [conversationId, userId, enabled]));

  return () => {
    if (Platform.OS === "web" || !enabled || !userId || !conversationId || pending.current !== null) return;

    // Let the attachment sheet dismiss before presenting native UI on iOS.
    const timer = setTimeout(async () => {
      const isCurrent = () => pending.current === timer;
      try {
        const result = await captureChatPhoto(ImagePicker, isCurrent);
        if (!result || !isCurrent()) return;
        if (result.status === "blocked") showCameraSettings();
        else if (result.status === "denied") showAlert(i18n.t("permissionDenied"), i18n.t("needCameraAccess"));
        else onPhoto(result.photo);
      } catch {
        if (isCurrent()) showAlert(i18n.t("chatActionCamera"), i18n.t("cameraUnavailable"));
      } finally {
        if (isCurrent()) pending.current = null;
      }
    }, 250);
    pending.current = timer;
  };
}
