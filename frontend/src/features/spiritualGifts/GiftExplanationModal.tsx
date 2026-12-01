import React from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import i18n from "../../../i18n";
import type { SpiritualGiftDefinition, SupportedLanguage } from "./spiritualGiftData";
import { getGiftInsight } from "./spiritualGiftInsights";

interface Props {
  gift: SpiritualGiftDefinition | null;
  language: SupportedLanguage;
  onClose: () => void;
}

export default function GiftExplanationModal({ gift, language, onClose }: Props) {
  const insight = gift ? getGiftInsight(gift.id) : null;
  return (
    <Modal visible={!!gift} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.dialog}>
          <View style={styles.header}>
            <Text style={styles.title}>{gift?.name[language]}</Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={i18n.t("close")}
              style={styles.closeButton}
              onPress={onClose}
            >
              <Ionicons name="close" size={22} color="#344054" />
            </TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Everyday reading first; the formal definition and its references
                follow for anyone who wants the source wording. */}
            {insight && (
              <>
                <Text style={styles.summary}>{insight.summary[language]}</Text>
                <Text style={styles.sectionLabel}>{i18n.t("giftServeIdeas")}</Text>
                {insight.ministries[language].map((ministry) => (
                  <View key={ministry} style={styles.bulletRow}>
                    <Text style={styles.bullet}>•</Text>
                    <Text style={styles.bulletText}>{ministry}</Text>
                  </View>
                ))}
                <Text style={styles.sectionLabel}>{i18n.t("giftDefinitionTitle")}</Text>
              </>
            )}
            <Text style={styles.description}>{gift?.description[language]}</Text>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.48)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  dialog: {
    width: "100%",
    maxWidth: 560,
    maxHeight: "72%",
    backgroundColor: "#FFFFFF",
    borderRadius: 8,
    padding: 18,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  title: { flex: 1, color: "#17212B", fontSize: 20, fontWeight: "800" },
  closeButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    marginRight: -8,
  },
  summary: { color: "#17212B", fontSize: 16, lineHeight: 25 },
  sectionLabel: { color: "#176B55", fontSize: 13, fontWeight: "800", marginTop: 16, marginBottom: 6 },
  bulletRow: { flexDirection: "row", paddingVertical: 2 },
  bullet: { width: 16, color: "#2A8068", fontSize: 15, lineHeight: 23 },
  bulletText: { flex: 1, color: "#344054", fontSize: 15, lineHeight: 23 },
  description: { color: "#475467", fontSize: 14, lineHeight: 22 },
});
