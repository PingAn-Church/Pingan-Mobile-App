import React, { useContext, useEffect, useRef, useState } from "react";
import { StyleSheet } from "react-native";
import PressToRevealPasswordInput from "../../components/PressToRevealPasswordInput";
import { useNavigation, useRoute } from "@react-navigation/native";
import { requestPasswordReset, confirmPasswordReset } from "../../service/AuthService";
import { LanguageContext } from "../../context/LanguageContext";
import i18n from "../../../i18n";
import { showAlert } from "../../utils/showAlert";
import VerificationCodeForm from "./VerificationCodeForm";

const RESEND_SECONDS = 60;

/**
 * Second step of the forgot-password flow: the code was already emailed by the
 * ForgotPassword page, so this screen only collects code + new password. Unlike
 * VerificationCodePage it does NOT auto-send on mount — it just starts the
 * resend cooldown so the button state matches the code that is already in
 * transit.
 */
export default function ResetPasswordPage() {
  const navigation = useNavigation();
  const route = useRoute();
  const email = route.params?.email ?? "";
  const { language } = useContext(LanguageContext);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const passwordRef = useRef(null);
  const confirmationRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => {
    navigation.setOptions({
      title: i18n.t("resetPassword"),
      headerBackTitle: i18n.t("back"),
    });
  }, [language]);

  useEffect(() => {
    if (!String(email).trim()) {
      showAlert(i18n.t("error"), i18n.t("enterValidEmail"), [
        { text: i18n.t("ok"), onPress: () => navigation.goBack() },
      ]);
      return;
    }
    startCooldown();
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

  const resendCode = async () => {
    try {
      await requestPasswordReset(email);
      startCooldown();
      showAlert(i18n.t("success"), i18n.t("resetCodeSent"), [{ text: i18n.t("ok") }]);
    } catch (error) {
      if (error.response?.status === 429) startCooldown();
      const msg = error.response?.data || i18n.t("somethingWentWrong");
      showAlert(i18n.t("error"), String(msg), [{ text: i18n.t("ok") }]);
    }
  };

  const handleConfirm = async (code) => {
    if (!newPassword) {
      showAlert(i18n.t("error"), i18n.t("newPassword"), [{ text: i18n.t("ok") }]);
      return;
    }
    if (newPassword !== confirmPassword) {
      showAlert(i18n.t("error"), i18n.t("passwordMatch"), [{ text: i18n.t("ok") }]);
      return;
    }
    try {
      await confirmPasswordReset(email, code, newPassword);
      showAlert(i18n.t("success"), i18n.t("passwordResetSuccess"), [
        {
          text: i18n.t("ok"),
          onPress: () =>
            navigation.reset({ index: 0, routes: [{ name: "Login" }] }),
        },
      ]);
    } catch (error) {
      const msg = error.response?.data || i18n.t("somethingWentWrong");
      showAlert(i18n.t("error"), String(msg), [{ text: i18n.t("ok") }]);
    }
  };

  return (
    <VerificationCodeForm
      title={i18n.t("resetPassword")}
      subtitle={`${i18n.t("resetCodeSubtitle")} ${email}`}
      onCodeComplete={() => passwordRef.current?.focus()}
      onSubmit={handleConfirm}
      submitLabel={i18n.t("resetPassword")}
      cooldown={cooldown}
      onResend={resendCode}
    >
      <PressToRevealPasswordInput
        inputRef={passwordRef}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => confirmationRef.current?.focus()}
        placeholder={i18n.t("newPassword")}
        value={newPassword}
        onChangeText={setNewPassword}
        autoCapitalize="none"
        autoComplete="new-password"
        containerStyle={styles.input}
      />
      <PressToRevealPasswordInput
        inputRef={confirmationRef}
        returnKeyType="done"
        placeholder={i18n.t("confirmNewPassword")}
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        autoCapitalize="none"
        autoComplete="new-password"
        containerStyle={styles.input}
      />
    </VerificationCodeForm>
  );
}

const styles = StyleSheet.create({
  input: { marginTop: 14 },
});
