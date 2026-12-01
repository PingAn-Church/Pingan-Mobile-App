import React from "react";
import { StyleSheet, Text, View } from "react-native";

import i18n from "../../i18n";

/** Verse of the day on the home page. Renders nothing until a verse has loaded. */
export default function DailyVerseCard({ verse }) {
  if (!verse?.text) return null;
  return (
    <View style={styles.card}>
      <Text style={styles.label}>{i18n.t("verseOfTheDay")}</Text>
      <Text style={styles.text} selectable>{verse.text}</Text>
      <Text style={styles.reference}>
        {verse.reference} · {verse.translation}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 15,
    paddingVertical: 18,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: "#F7F2E8",
    borderLeftWidth: 4,
    borderLeftColor: "#B59A6A",
  },
  label: { fontSize: 13, fontWeight: "700", color: "#8A6D3B", letterSpacing: 0.5, marginBottom: 8 },
  text: { fontSize: 17, lineHeight: 28, color: "#3A3327" },
  reference: { fontSize: 14, color: "#6B5F4B", marginTop: 10, textAlign: "right" },
});
