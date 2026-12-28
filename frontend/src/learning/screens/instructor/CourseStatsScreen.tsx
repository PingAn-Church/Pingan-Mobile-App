import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { Action, colors, ui } from "../../../pages/Others/AdminUI";
import CourseDirectory, { CourseTitle } from "./CourseDirectory";
import { getCourseStats, type CourseStatsRow } from "@/services/authoringService";
import i18n from "../../../../i18n";

function StatBlock({ icon, value, label }: { icon: any; value: string; label: string }) {
  return (
    <View style={styles.statBlock}>
      <Ionicons name={icon} size={18} color={colors.teal} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function StatsCard({ item }: { item: CourseStatsRow }) {
  const navigation = useNavigation<any>();
  return (
    <View style={ui.card}>
      <CourseTitle title={item.title} isPublished={item.isPublished} />
      <View style={styles.statRow}>
        <StatBlock icon="people-outline" value={String(item.enrolledCount)} label={i18n.t("enrolled")} />
        <StatBlock icon="checkmark-done-outline" value={String(item.completedCount)} label={i18n.t("completed")} />
        <StatBlock icon="flag-outline" value={`${item.completionRate}%`} label={i18n.t("completion")} />
      </View>

      <View style={styles.progressLabelRow}>
        <Text style={styles.progressLabel}>{i18n.t("averageProgress")}</Text>
        <Text style={styles.progressPct}>{item.averageProgress}%</Text>
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${Math.min(100, Math.max(0, item.averageProgress))}%` }]} />
      </View>

      <View style={styles.ratingRow}>
        <Ionicons name="star" size={14} color={colors.amber} />
        <Text style={styles.ratingText}>
          {item.totalRatings > 0
            ? i18n.t("ratingWithCount", { rating: item.rating.toFixed(1), count: item.totalRatings })
            : i18n.t("noRatingsYet")}
        </Text>
      </View>
      <Action label={i18n.t("editCourse")} icon="create-outline"
        onPress={() => navigation.navigate("CourseEditor", { courseId: item.id })} />
    </View>
  );
}

export default function CourseStatsScreen() {
  return <CourseDirectory stats load={getCourseStats} renderCard={(item) => <StatsCard item={item} />} />;
}

const styles = StyleSheet.create({
  statRow: { flexDirection: "row", flexWrap: "wrap" },
  statBlock: { flexGrow: 1, flexBasis: 82, alignItems: "center", gap: 2 },
  statValue: { color: colors.ink, fontSize: 18, fontWeight: "800" },
  statLabel: { color: colors.muted, fontSize: 11 },
  progressLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
    marginBottom: 4,
  },
  progressLabel: { color: colors.muted, fontSize: 12 },
  progressPct: { color: colors.ink, fontSize: 12, fontWeight: "700" },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: colors.line, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3, backgroundColor: colors.teal },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 10 },
  ratingText: { color: colors.muted, fontSize: 12 },
});
