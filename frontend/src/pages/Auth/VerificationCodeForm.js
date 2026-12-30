import React, { useEffect, useRef, useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { KeyboardAwareScrollView, useKeyboardState } from "react-native-keyboard-controller";
import i18n from "../../../i18n";

const CODE_LENGTH = 6;

export default function VerificationCodeForm({
  title,
  subtitle,
  children,
  autoSubmit = false,
  onCodeComplete,
  onSubmit,
  submitLabel,
  cooldown,
  onResend,
}) {
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [actionsHeight, setActionsHeight] = useState(0);
  const [fieldsHeight, setFieldsHeight] = useState(0);
  const [editingCode, setEditingCode] = useState(true);
  const scrollRef = useRef(null);
  const { height } = useWindowDimensions();
  const floatingTarget = useKeyboardState((keyboard) =>
    keyboard.isVisible && keyboard.height === 0 ? keyboard.target : null
  );
  const floating = floatingTarget != null;

  // Floating keyboards like Gboard report no inset or screen position. Leave
  // the lower half free and bring the focused field up below the header.
  useEffect(() => {
    if (floatingTarget == null) return;
    const content = scrollRef.current?.getInnerViewRef();
    if (!content) return;
    TextInput.State.currentlyFocusedInput()?.measureLayout(content, (_, y) => {
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 12) });
    });
  }, [floatingTarget, height]);

  const submit = async (value) => {
    // A tap can arrive before the sixth digit's state update disables the button.
    if (submittingRef.current || value.length !== CODE_LENGTH) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      await onSubmit(value);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleCodeChange = (text) => {
    const digits = text.replace(/\D/g, "");
    if (digits === code || submittingRef.current) return;
    setCode(digits);
    if (digits.length !== CODE_LENGTH) return;
    if (autoSubmit) submit(digits);
    else onCodeComplete?.();
  };

  const canSubmit = code.length === CODE_LENGTH && !submitting;
  const canResend = cooldown === 0 && !submitting;
  const actionSpacing = floating ? styles.compactSpacing : styles.spacing;

  return (
    <KeyboardAwareScrollView
      ref={scrollRef}
      enabled={!floating}
      contentContainerStyle={[
        styles.container,
        children && styles.withFields,
        floating && { paddingBottom: height / 2 },
      ]}
      bottomOffset={actionsHeight + 24 + (editingCode ? fieldsHeight : 0)}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    >
      <Text style={styles.heading}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>

      <TextInput
        placeholder={i18n.t("enterVerificationCode")}
        value={code}
        onChangeText={handleCodeChange}
        onFocus={() => setEditingCode(true)}
        onBlur={() => setEditingCode(false)}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        maxLength={CODE_LENGTH}
        editable={!submitting}
        style={[styles.input, code.length > 0 && styles.digits]}
        autoFocus
      />
      {children && (
        <View onLayout={({ nativeEvent }) => setFieldsHeight(nativeEvent.layout.height)}>
          {children}
        </View>
      )}

      {/* Include both actions in the keyboard clearance even when text wraps. */}
      <View
        style={actionSpacing}
        onLayout={({ nativeEvent }) => setActionsHeight(nativeEvent.layout.height)}
      >
        <TouchableOpacity
          style={[styles.button, !canSubmit && styles.buttonDisabled]}
          onPress={() => submit(code)}
          disabled={!canSubmit}
        >
          <Text style={styles.buttonText}>{submitting ? i18n.t("verifying") : submitLabel}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={actionSpacing} onPress={onResend} disabled={!canResend}>
          <Text style={[styles.resendText, !canResend && styles.resendDisabled]}>
            {cooldown > 0
              ? i18n.t("resendIn").replace("{seconds}", String(cooldown))
              : i18n.t("resendCode")}
          </Text>
        </TouchableOpacity>
      </View>
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 24,
    justifyContent: "center",
  },
  withFields: { justifyContent: "flex-start" },
  heading: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 8,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 15,
    color: "#666",
    textAlign: "center",
    marginBottom: 28,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    padding: 12,
    borderRadius: 5,
    fontSize: 22,
    textAlign: "center",
  },
  digits: {
    letterSpacing: 8,
  },
  spacing: {
    paddingTop: 20,
  },
  compactSpacing: {
    paddingTop: 8,
  },
  button: {
    backgroundColor: "#007bff",
    paddingVertical: 14,
    borderRadius: 5,
    alignItems: "center",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
    textAlign: "center",
  },
  resendText: {
    color: "#007AFF",
    textAlign: "center",
    fontSize: 16,
  },
  resendDisabled: {
    color: "#aaa",
  },
});
