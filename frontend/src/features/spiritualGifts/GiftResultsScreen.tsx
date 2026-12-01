import React, { useContext, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import i18n from "../../../i18n";
import { LanguageContext } from "../../context/LanguageContext";
import { UserContext } from "../../context/UserContext";
import { showAlert } from "../../utils/showAlert";
import { showLoginRequiredAlert } from "../../utils/authGate";
import CourseCoverImage from "../../learning/components/CourseCoverImage";
import { getCoursesByTags } from "../../learning/services/courseService";
import type { LearningCourse } from "../../learning/types";
import GiftExplanationModal from "./GiftExplanationModal";
import {
  isValidResult,
  SPIRITUAL_GIFTS,
  type SpiritualGiftDefinition,
  type SpiritualGiftResult,
  type SupportedLanguage,
} from "./spiritualGiftData";
import { getGiftInsight } from "./spiritualGiftInsights";
import {
  getGuestSpiritualGiftResult,
  getMySpiritualGiftResult,
} from "./spiritualGiftService";

interface RankedGift {
  gift: SpiritualGiftDefinition;
  score: number;
  index: number;
  rank: number;
}

export default function GiftResultsScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { user } = useContext(UserContext);
  const { language } = useContext(LanguageContext);
  const locale: SupportedLanguage = language === "en" ? "en" : "zh";
  const { width } = useWindowDimensions();

  const routeResult = isValidResult(route.params?.result) ? route.params.result : null;
  const [result, setResult] = useState<SpiritualGiftResult | null>(routeResult);
  const [loading, setLoading] = useState(!routeResult);
  const [loadFailed, setLoadFailed] = useState(false);
  const [selectedGift, setSelectedGift] = useState<SpiritualGiftDefinition | null>(null);
  const [showTies, setShowTies] = useState(false);
  const [suggestedCourses, setSuggestedCourses] = useState<LearningCourse[]>([]);

  useEffect(() => {
    navigation.setOptions({ title: i18n.t("giftResults") });
  }, [language, navigation]);

  useEffect(() => {
    if (!routeResult) loadResult();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const loadResult = async () => {
    setLoading(true);
    setLoadFailed(false);
    try {
      const latest = user
        ? await getMySpiritualGiftResult()
        : await getGuestSpiritualGiftResult();
      if (!latest) {
        navigation.replace("GiftDiscovery");
        return;
      }
      setResult(latest);
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const ranked = useMemo<RankedGift[]>(() => {
    if (!result) return [];
    const sorted = SPIRITUAL_GIFTS.map((gift, index) => ({
      gift,
      score: result.scores[index],
      index,
      rank: 0,
    })).sort((a, b) => b.score - a.score || a.index - b.index);

    let previousScore: number | null = null;
    let previousRank = 0;
    return sorted.map((item, index) => {
      const rank = previousScore === item.score ? previousRank : index + 1;
      previousScore = item.score;
      previousRank = rank;
      return { ...item, rank };
    });
  }, [result]);

  const topCutoff = ranked[2]?.score ?? -1;
  const allTop = ranked.filter((item) => item.score >= topCutoff);
  const visibleTop = allTop.slice(0, 3);
  const hiddenTop = allTop.slice(3);
  const podium = [visibleTop[1], visibleTop[0], visibleTop[2]].filter(
    (item): item is RankedGift => Boolean(item)
  );
  const contentWidth = Math.min(width - 28, 760);

  // A course is tied to a gift by a tag an instructor typed: the gift's Chinese
  // name, its English name, or its id. All three are accepted, in any case.
  const giftTags = (gift: SpiritualGiftDefinition) =>
    [gift.id, gift.name.zh, gift.name.en].map((tag) => tag.toLowerCase());

  const giftsMatching = (courseTags: string[]) => {
    const tags = courseTags.map((tag) => tag.trim().toLowerCase());
    return visibleTop
      .filter((item) => giftTags(item.gift).some((tag) => tags.includes(tag)))
      .map((item) => item.gift.name[locale]);
  };

  // Keyed on the gift ids, not on `visibleTop`: that array is rebuilt on every
  // render and would refetch each time.
  const topGiftIds = visibleTop.map((item) => item.gift.id).join(",");
  useEffect(() => {
    if (!topGiftIds) return;
    let cancelled = false;
    getCoursesByTags(visibleTop.flatMap((item) => giftTags(item.gift)), 6)
      .then((courses) => {
        if (!cancelled) setSuggestedCourses(courses);
      })
      // Suggestions are an extra; a failure just leaves the section out.
      .catch(() => {
        if (!cancelled) setSuggestedCourses([]);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topGiftIds]);

  const startServingSignup = () => {
    // The application form is for signed-in members; a guest is asked to log in.
    if (!user) {
      showLoginRequiredAlert(navigation);
      return;
    }
    const gifts = allTop.map((item) => item.gift.name[locale]).join(locale === "en" ? ", " : "、");
    navigation.navigate("FormApplication", {
      applicationType: "SERVING",
      remarks: i18n.t("giftServeRemarks", { gifts }),
    });
  };

  const copyResult = async () => {
    if (!result) return;
    const date = new Date(result.completedAt).toLocaleDateString(locale === "en" ? "en-SG" : "zh-CN");
    const title = locale === "en" ? "Spiritual Gift Discovery Results" : "属灵恩赐自测结果";
    const topTitle = locale === "en" ? "Leading gifts" : "主要恩赐";
    const allTitle = locale === "en" ? "All scores" : "全部得分";
    const serveTitle = i18n.t("giftServeIdeas");
    const lines = [
      title,
      `${locale === "en" ? "Completed" : "完成日期"}: ${date}`,
      "",
      `${topTitle}: ${allTop.map((item) => `${item.gift.name[locale]} (${item.score}/15)`).join(", ")}`,
      "",
      // The reading travels with the scores, so whoever the result is pasted to
      // (a group leader, a pastor) sees what it means without opening the app.
      ...allTop.flatMap((item) => {
        const insight = getGiftInsight(item.gift.id);
        return [
          `${item.gift.name[locale]}: ${insight.summary[locale]}`,
          `${serveTitle}: ${insight.ministries[locale].join(locale === "en" ? "; " : "；")}`,
          "",
        ];
      }),
      `${allTitle}:`,
      ...ranked.map((item) => `${item.gift.name[locale]}: ${item.score}/15`),
    ];
    await Clipboard.setStringAsync(lines.join("\n"));
    showAlert(i18n.t("copied"));
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#176B55" />
      </View>
    );
  }

  if (loadFailed || !result) {
    return (
      <View style={[styles.center, { padding: 24 }]}>
        <Text style={styles.errorText}>{i18n.t("giftResultLoadFailed")}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={loadResult}>
          <Text style={styles.retryText}>{i18n.t("retry")}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Everything above the score rows. The whole page is one list so the reading
  // can run as long as it needs; pinned in a fixed-height header it would push
  // the 25 scores off small screens.
  const listHeader = (
    <View>
        <Text style={styles.heading}>{i18n.t("yourLeadingGifts")}</Text>
        <View style={styles.topRow}>
          {podium.map((item) => {
            const podiumHeight = item.rank === 1 ? 136 : item.rank === 2 ? 118 : 104;
            const badgeStyle =
              item.rank === 1
                ? styles.rankFirst
                : item.rank === 2
                  ? styles.rankSecond
                  : styles.rankThird;
            return (
              <TouchableOpacity
                key={item.gift.id}
                style={[styles.topCard, { height: podiumHeight }]}
                onPress={() => setSelectedGift(item.gift)}
              >
                <View style={[styles.rankBadge, badgeStyle]}>
                  <Text style={styles.rankText}>{item.rank}</Text>
                </View>
                <Text style={styles.topName} numberOfLines={2} adjustsFontSizeToFit>
                  {item.gift.name[locale]}
                </Text>
                <Text style={styles.topScore}>{item.score}/15</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {hiddenTop.length > 0 && (
          <TouchableOpacity style={styles.tieButton} onPress={() => setShowTies(true)}>
            <Text style={styles.tieButtonText}>
              {i18n.t("moreTiedGifts", { count: hiddenTop.length })}
            </Text>
            <Ionicons name="chevron-forward" size={16} color="#176B55" />
          </TouchableOpacity>
        )}

        <Text style={styles.sectionTitle}>{i18n.t("giftInsightsTitle")}</Text>
        {visibleTop.map((item) => {
          const insight = getGiftInsight(item.gift.id);
          return (
            <View key={item.gift.id} style={styles.insightCard}>
              <View style={styles.insightHeader}>
                <Text style={styles.insightName}>{item.gift.name[locale]}</Text>
                <Text style={styles.insightScore}>{item.score}/15</Text>
              </View>
              <Text style={styles.insightSummary}>{insight.summary[locale]}</Text>
              <Text style={styles.insightLabel}>{i18n.t("giftServeIdeas")}</Text>
              {insight.ministries[locale].map((ministry) => (
                <View key={ministry} style={styles.bulletRow}>
                  <Text style={styles.bullet}>•</Text>
                  <Text style={styles.bulletText}>{ministry}</Text>
                </View>
              ))}
              <TouchableOpacity
                style={styles.definitionLink}
                onPress={() => setSelectedGift(item.gift)}
              >
                <Text style={styles.definitionLinkText}>{i18n.t("giftViewDefinition")}</Text>
                <Ionicons name="chevron-forward" size={14} color="#176B55" />
              </TouchableOpacity>
            </View>
          );
        })}

        <View style={styles.note}>
          <Ionicons name="information-circle-outline" size={18} color="#667085" />
          <Text style={styles.noteText}>{i18n.t("giftResultsNote")}</Text>
        </View>

        {/* The next step: offer to serve. Opens the application form with the
            type chosen and the leading gifts already written into the remarks. */}
        <TouchableOpacity style={styles.serveButton} onPress={startServingSignup}>
          <Ionicons name="hand-left-outline" size={18} color="#176B55" />
          <Text style={styles.serveButtonText}>{i18n.t("giftServeCta")}</Text>
        </TouchableOpacity>

        {/* Shown only when some published course is tagged with one of these
            gifts; with nothing tagged yet there is no empty section. */}
        {suggestedCourses.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>{i18n.t("giftRecommendedCourses")}</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.courseRow}
            >
              {suggestedCourses.map((course) => (
                <TouchableOpacity
                  key={course.id}
                  style={styles.courseCard}
                  onPress={() => navigation.navigate("LearningCourseDetail", { courseId: course.id })}
                >
                  <CourseCoverImage
                    uri={course.thumbnailUrl}
                    fallback="https://picsum.photos/seed/course/400/250"
                    style={styles.courseImage}
                  />
                  <Text style={styles.courseTitle} numberOfLines={2}>{course.title}</Text>
                  <Text style={styles.courseGifts} numberOfLines={1}>
                    {giftsMatching(course.tags).join(locale === "en" ? ", " : "、")}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}

        <Text style={styles.sectionTitle}>{i18n.t("allGiftScores")}</Text>
        <Text style={styles.sectionHint}>{i18n.t("giftTapForInsight")}</Text>
    </View>
  );

  return (
    <View style={styles.screen}>
      <View style={[styles.content, { width: contentWidth }]}>
        <FlatList
          style={styles.list}
          data={ranked}
          keyExtractor={(item) => item.gift.id}
          showsVerticalScrollIndicator
          ListHeaderComponent={listHeader}
          contentContainerStyle={styles.listContent}
          renderItem={({ item, index }) => (
            <TouchableOpacity
              style={[
                styles.scoreRow,
                index === 0 && styles.scoreRowFirst,
                index === ranked.length - 1 && styles.scoreRowLast,
              ]}
              onPress={() => setSelectedGift(item.gift)}
            >
              <View style={styles.scoreLabelArea}>
                <Text style={styles.scoreName}>{item.gift.name[locale]}</Text>
                <View style={styles.scoreTrack}>
                  <View style={[styles.scoreFill, { width: `${(item.score / 15) * 100}%` }]} />
                </View>
              </View>
              <Text style={styles.scoreValue}>{item.score}/15</Text>
            </TouchableOpacity>
          )}
        />

        {/* Bottom inset keeps these above the system navigation bar (edge-to-edge). */}
        <View style={[styles.actions, { paddingBottom: insets.bottom }]}>
          <TouchableOpacity style={styles.primaryButton} onPress={copyResult}>
            <Ionicons name="copy-outline" size={18} color="#FFFFFF" />
            <Text style={styles.primaryText}>{i18n.t("copyGiftResults")}</Text>
          </TouchableOpacity>
          <View style={styles.secondaryRow}>
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={() => navigation.replace("GiftAssessment")}
            >
              <Text style={styles.secondaryText}>{i18n.t("retakeGiftAssessment")}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={() => navigation.navigate("HomeTabs", { screen: "Home" })}
            >
              <Text style={styles.secondaryText}>{i18n.t("backToHome")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <GiftExplanationModal
        gift={selectedGift}
        language={locale}
        onClose={() => setSelectedGift(null)}
      />

      <Modal visible={showTies} transparent animationType="fade" onRequestClose={() => setShowTies(false)}>
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowTies(false)} />
          <View style={styles.tieDialog}>
            <View style={styles.tieHeader}>
              <Text style={styles.tieTitle}>{i18n.t("additionalTiedGifts")}</Text>
              <TouchableOpacity style={styles.closeButton} onPress={() => setShowTies(false)}>
                <Ionicons name="close" size={22} color="#344054" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={hiddenTop}
              keyExtractor={(item) => item.gift.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.tieRow}
                  onPress={() => {
                    setShowTies(false);
                    setTimeout(() => setSelectedGift(item.gift), 180);
                  }}
                >
                  <Text style={styles.tieName}>{item.gift.name[locale]}</Text>
                  <Text style={styles.tieScore}>{item.score}/15</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F6F8FA", alignItems: "center" },
  center: { flex: 1, backgroundColor: "#F6F8FA", alignItems: "center", justifyContent: "center" },
  content: { flex: 1, paddingHorizontal: 2, paddingBottom: 12 },
  list: { flex: 1 },
  listContent: { paddingTop: 14, paddingBottom: 8 },
  sectionTitle: { color: "#344054", fontSize: 15, fontWeight: "800", marginTop: 18, marginBottom: 8 },
  sectionHint: { color: "#667085", fontSize: 12, marginTop: -4, marginBottom: 8 },
  insightCard: { backgroundColor: "#FFFFFF", borderRadius: 8, borderWidth: 1, borderColor: "#D9E5DF", padding: 14, marginBottom: 10 },
  insightHeader: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: 6 },
  insightName: { flex: 1, color: "#24483C", fontSize: 17, fontWeight: "800" },
  insightScore: { color: "#667085", fontSize: 13, fontWeight: "700", marginLeft: 8 },
  insightSummary: { color: "#17212B", fontSize: 15, lineHeight: 24 },
  insightLabel: { color: "#176B55", fontSize: 13, fontWeight: "800", marginTop: 12, marginBottom: 4 },
  bulletRow: { flexDirection: "row", paddingVertical: 1 },
  bullet: { width: 16, color: "#2A8068", fontSize: 14, lineHeight: 22 },
  bulletText: { flex: 1, color: "#344054", fontSize: 14, lineHeight: 22 },
  definitionLink: { minHeight: 36, flexDirection: "row", alignItems: "center", alignSelf: "flex-start", marginTop: 6 },
  definitionLinkText: { color: "#176B55", fontSize: 13, fontWeight: "700" },
  note: { flexDirection: "row", gap: 8, backgroundColor: "#EEF2F0", borderRadius: 8, padding: 12, marginTop: 2 },
  noteText: { flex: 1, color: "#475467", fontSize: 13, lineHeight: 20 },
  serveButton: { minHeight: 46, flexDirection: "row", gap: 7, alignItems: "center", justifyContent: "center", backgroundColor: "#FFFFFF", borderRadius: 8, borderWidth: 1, borderColor: "#176B55", marginTop: 10 },
  serveButtonText: { color: "#176B55", fontSize: 15, fontWeight: "800" },
  courseRow: { gap: 10, paddingRight: 4 },
  courseCard: { width: 190, backgroundColor: "#FFFFFF", borderRadius: 8, borderWidth: 1, borderColor: "#E4E7EC", overflow: "hidden" },
  courseImage: { width: "100%", height: 100, backgroundColor: "#E4E7EC" },
  courseTitle: { color: "#17212B", fontSize: 14, fontWeight: "700", paddingHorizontal: 10, paddingTop: 8 },
  courseGifts: { color: "#176B55", fontSize: 12, fontWeight: "700", paddingHorizontal: 10, paddingTop: 3, paddingBottom: 10 },
  heading: { color: "#17212B", fontSize: 20, fontWeight: "800", textAlign: "center", marginBottom: 10 },
  topRow: { minHeight: 136, flexDirection: "row", alignItems: "flex-end", gap: 8 },
  topCard: { flex: 1, backgroundColor: "#FFFFFF", borderRadius: 8, borderWidth: 1, borderColor: "#D9E5DF", alignItems: "center", justifyContent: "center", padding: 8 },
  rankBadge: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", marginBottom: 5 },
  rankFirst: { backgroundColor: "#D5A11E" },
  rankSecond: { backgroundColor: "#8C98A4" },
  rankThird: { backgroundColor: "#B97845" },
  rankText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900" },
  topName: { color: "#24483C", fontSize: 13, lineHeight: 17, fontWeight: "800", textAlign: "center" },
  topScore: { color: "#667085", fontSize: 12, marginTop: 4, fontWeight: "700" },
  tieButton: { minHeight: 34, flexDirection: "row", alignItems: "center", justifyContent: "center", marginTop: 5 },
  tieButtonText: { color: "#176B55", fontSize: 12, fontWeight: "700" },
  // The rows are the list's own items now, so the white card they used to sit in
  // is drawn by the rows themselves: side borders on each, caps on the ends.
  scoreRow: { minHeight: 48, flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 7, backgroundColor: "#FFFFFF", borderLeftWidth: 1, borderRightWidth: 1, borderColor: "#E4E7EC", borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#EAECF0" },
  scoreRowFirst: { borderTopWidth: 1, borderTopLeftRadius: 8, borderTopRightRadius: 8 },
  scoreRowLast: { borderBottomWidth: 1, borderBottomColor: "#E4E7EC", borderBottomLeftRadius: 8, borderBottomRightRadius: 8 },
  scoreLabelArea: { flex: 1, marginRight: 12 },
  scoreName: { color: "#344054", fontSize: 13, fontWeight: "700" },
  scoreTrack: { height: 3, backgroundColor: "#E4E7EC", borderRadius: 2, marginTop: 5, overflow: "hidden" },
  scoreFill: { height: "100%", backgroundColor: "#2A8068" },
  scoreValue: { width: 42, color: "#176B55", fontSize: 13, fontWeight: "800", textAlign: "right" },
  actions: { paddingTop: 10 },
  primaryButton: { minHeight: 46, flexDirection: "row", gap: 7, alignItems: "center", justifyContent: "center", backgroundColor: "#176B55", borderRadius: 8 },
  primaryText: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
  secondaryRow: { flexDirection: "row", gap: 8, marginTop: 8 },
  secondaryButton: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", backgroundColor: "#FFFFFF", borderRadius: 8, borderWidth: 1, borderColor: "#C9D8D2", paddingHorizontal: 5 },
  secondaryText: { color: "#344054", fontSize: 13, fontWeight: "700", textAlign: "center" },
  errorText: { color: "#475467", fontSize: 15, textAlign: "center" },
  retryButton: { marginTop: 18, paddingVertical: 11, paddingHorizontal: 28, backgroundColor: "#176B55", borderRadius: 8 },
  retryText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(15, 23, 42, 0.48)", alignItems: "center", justifyContent: "center", padding: 20 },
  tieDialog: { width: "100%", maxWidth: 480, maxHeight: "65%", backgroundColor: "#FFFFFF", borderRadius: 8, padding: 16 },
  tieHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  tieTitle: { flex: 1, color: "#17212B", fontSize: 18, fontWeight: "800" },
  closeButton: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  tieRow: { minHeight: 46, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#EAECF0" },
  tieName: { color: "#344054", fontSize: 14, fontWeight: "700" },
  tieScore: { color: "#176B55", fontSize: 14, fontWeight: "800" },
});
