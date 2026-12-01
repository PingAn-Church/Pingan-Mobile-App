import React from "react";
import { StyleSheet, Text, View } from "react-native";

import i18n from "../../i18n";
import { applicationStatus } from "../utils/applications";

/** The coloured status pill on an application card, for applicant and admin alike. */
export default function ApplicationStatusBadge({ status }) {
  const meta = applicationStatus(status);
  return (
    <View style={[styles.badge, { backgroundColor: meta.background }]}>
      <Text style={[styles.text, { color: meta.color }]}>{i18n.t(meta.labelKey)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, alignSelf: "flex-start" },
  text: { fontSize: 13, fontWeight: "700" },
});
