import React, { useContext, useEffect, useRef, useState } from "react";
import { useNavigation, useRoute } from "@react-navigation/native";
import { sendVerificationCode, verifyCode } from "../../service/AuthService";
import { UserContext } from "../../context/UserContext";
import { LanguageContext } from "../../context/LanguageContext";
import { useNotification } from "../../context/NotificationContext";
import i18n from "../../../i18n";
import { showAlert } from "../../utils/showAlert";
import VerificationCodeForm from "./VerificationCodeForm";

const RESEND_SECONDS = 60;

export default function VerificationCodePage() {
  const navigation = useNavigation();
  const route = useRoute();
  const email = route.params?.email ?? "";
  const { fetchUserData } = useContext(UserContext);
  const { language } = useContext(LanguageContext);
  const { handleLoginPushToken } = useNotification();

  const [cooldown, setCooldown] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => {
    navigation.setOptions({
      title: i18n.t("verificationCodeTitle"),
      headerBackTitle: i18n.t("back"),
    });
  }, [language]);

  // Send the first code automatically when the screen opens.
  useEffect(() => {
    if (!String(email).trim()) {
      // Reached without an email (e.g. bad deep link) — don't call the backend
      // with a blank address; send the user back to fix it.
      showAlert(i18n.t("error"), i18n.t("enterValidEmail"), [
        { text: i18n.t("ok"), onPress: () => navigation.goBack() },
      ]);
      return;
    }
    requestCode(true);
    return () => clearInterval(timerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startCooldown = () => {
    setCooldown(RESEND_SECONDS);
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCooldown((s) => {
        if (s <= 1) {
          clearInterval(timerRef.current);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
  };

  const requestCode = async (silent = false) => {
    try {
      await sendVerificationCode(email);
      startCooldown();
      if (!silent) {
        showAlert(i18n.t("success"), i18n.t("verificationCodeSent"), [{ text: i18n.t("ok") }]);
      }
    } catch (error) {
      // 429 = cooldown still active or daily cap reached; reflect a cooldown so
      // the resend button disables, and surface the server's message.
      if (error.response?.status === 429) startCooldown();
      const msg = error.response?.data || i18n.t("somethingWentWrong");
      showAlert(i18n.t("error"), String(msg), [{ text: i18n.t("ok") }]);
    }
  };

  const handleVerify = async (code) => {
    if (!String(email).trim()) return;
    const result = await verifyCode(email, code);
    if (!result.success) {
      showAlert(i18n.t("error"), String(result.error || i18n.t("invalidCode")), [{ text: i18n.t("ok") }]);
      return;
    }
    const profile = await fetchUserData();
    if (!profile) {
      showAlert(i18n.t("error"), i18n.t("somethingWentWrong"), [{ text: i18n.t("ok") }]);
      return;
    }
    // Don't hold up navigation for the OS notification prompt.
    handleLoginPushToken().catch(() => {});
    navigation.reset({
      index: 0,
      routes: [{ name: "HomeTabs", params: { screen: "Home" } }],
    });
  };

  return (
    <VerificationCodeForm
      title={i18n.t("verificationCodeTitle")}
      subtitle={`${i18n.t("verificationCodeSubtitle")} ${email}`}
      autoSubmit
      onSubmit={handleVerify}
      submitLabel={i18n.t("verify")}
      cooldown={cooldown}
      onResend={() => requestCode(false)}
    />
  );
}
