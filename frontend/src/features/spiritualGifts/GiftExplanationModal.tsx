import React from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import i18n from "../../../i18n";
import { AppText, Heading } from "../../components/ui";
import { makeStyles, useTheme } from "../../theme";
import type { SpiritualGiftDefinition, SupportedLanguage } from "./spiritualGiftData";

// Layout values
const DIALOG_MAX_WIDTH = 560;
const DIALOG_MAX_HEIGHT = "72%";

interface Props {
  gift: SpiritualGiftDefinition | null;
  language: SupportedLanguage;
  onClose: () => void;
}

export default function GiftExplanationModal({ gift, language, onClose }: Props) {
  const styles = useStyles();
  const { colors, sizes } = useTheme();

  return (
    <Modal visible={!!gift} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.dialog}>
          <View style={styles.header}>
            <Heading level={2} style={styles.title}>
              {gift?.name[language]}
            </Heading>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={i18n.t("close")}
              style={styles.closeButton}
              onPress={onClose}
            >
              <Ionicons name="close" size={sizes.icon.lg} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            <AppText variant="body">{gift?.description[language]}</AppText>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((t) => ({
  overlay: {
    flex: 1,
    backgroundColor: t.colors.gifts.backdrop,
    justifyContent: "center",
    alignItems: "center",
    padding: t.spacing.lg,
  },
  dialog: {
    width: "100%",
    maxWidth: DIALOG_MAX_WIDTH,
    maxHeight: DIALOG_MAX_HEIGHT,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.card,
    padding: t.spacing.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: t.spacing.md,
  },
  title: { flex: 1 },
  closeButton: {
    width: t.sizes.minTouchTarget,
    height: t.sizes.minTouchTarget,
    alignItems: "center",
    justifyContent: "center",
    marginRight: -t.spacing.sm,
  },
}));
