import React, { useContext, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import i18n from "../../../i18n";
import { AppText, Heading } from "../../components/ui";
import { makeStyles, useTheme } from "../../theme";
import { LanguageContext } from "../../context/LanguageContext";
import { UserContext } from "../../context/UserContext";
import { showAlert } from "../../utils/showAlert";
import GiftExplanationModal from "./GiftExplanationModal";
import {
  isValidResult,
  SPIRITUAL_GIFTS,
  type SpiritualGiftDefinition,
  type SpiritualGiftResult,
  type SupportedLanguage,
} from "./spiritualGiftData";
import {
  getGuestSpiritualGiftResult,
  getMySpiritualGiftResult,
} from "./spiritualGiftService";

// Layout values
const CONTENT_MAX_WIDTH = 760;
const PODIUM_HEIGHT_FIRST = 136;
const PODIUM_HEIGHT_SECOND = 118;
const PODIUM_HEIGHT_THIRD = 104;
const RANK_BADGE_SIZE = 24;
const TIE_LINK_MIN_HEIGHT = 34;
const SCORE_LIST_MIN_HEIGHT = 145;
const SCORE_ROW_MIN_HEIGHT = 48;
const SCORE_TRACK_HEIGHT = 3;
const SCORE_VALUE_WIDTH = 42;
const TIE_DIALOG_MAX_WIDTH = 480;
const TIE_DIALOG_MAX_HEIGHT = "65%";
const TIE_ROW_MIN_HEIGHT = 46;

interface RankedGift {
  gift: SpiritualGiftDefinition;
  score: number;
  index: number;
  rank: number;
}

export default function GiftResultsScreen() {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors, sizes, spacing } = useTheme();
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
  const contentWidth = Math.min(width - spacing.base * 2, CONTENT_MAX_WIDTH);

  const copyResult = async () => {
    if (!result) return;
    const date = new Date(result.completedAt).toLocaleDateString(locale === "en" ? "en-SG" : "zh-CN");
    const title = locale === "en" ? "Spiritual Gift Discovery Results" : "属灵恩赐自测结果";
    const topTitle = locale === "en" ? "Leading gifts" : "主要恩赐";
    const allTitle = locale === "en" ? "All scores" : "全部得分";
    const lines = [
      title,
      `${locale === "en" ? "Completed" : "完成日期"}: ${date}`,
      "",
      `${topTitle}: ${allTop.map((item) => `${item.gift.name[locale]} (${item.score}/15)`).join(", ")}`,
      "",
      `${allTitle}:`,
      ...ranked.map((item) => `${item.gift.name[locale]}: ${item.score}/15`),
    ];
    await Clipboard.setStringAsync(lines.join("\n"));
    showAlert(i18n.t("copied"));
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.gifts.accent} />
      </View>
    );
  }

  if (loadFailed || !result) {
    return (
      <View style={[styles.center, styles.errorContent]}>
        <AppText variant="secondary" style={styles.errorText}>
          {i18n.t("giftResultLoadFailed")}
        </AppText>
        <TouchableOpacity style={styles.retryButton} onPress={loadResult}>
          <AppText variant="button" size="md">{i18n.t("retry")}</AppText>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={[styles.content, { width: contentWidth }]}>
        <Heading level={2} style={styles.heading}>
          {i18n.t("yourLeadingGifts")}
        </Heading>
        <View style={styles.topRow}>
          {podium.map((item) => {
            const podiumHeight =
              item.rank === 1
                ? PODIUM_HEIGHT_FIRST
                : item.rank === 2
                  ? PODIUM_HEIGHT_SECOND
                  : PODIUM_HEIGHT_THIRD;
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
                  <AppText variant="badge">{item.rank}</AppText>
                </View>
                <AppText
                  variant="cardTitleSmall"
                  size="sm"
                  style={styles.topName}
                  numberOfLines={2}
                  adjustsFontSizeToFit
                >
                  {item.gift.name[locale]}
                </AppText>
                <AppText variant="caption" weight="bold" style={styles.topScore}>
                  {item.score}/15
                </AppText>
              </TouchableOpacity>
            );
          })}
        </View>

        {hiddenTop.length > 0 && (
          <TouchableOpacity style={styles.tieButton} onPress={() => setShowTies(true)}>
            <AppText variant="link" size="xs" style={styles.tieButtonText}>
              {i18n.t("moreTiedGifts", { count: hiddenTop.length })}
            </AppText>
            <Ionicons name="chevron-forward" size={sizes.icon.xs} color={colors.gifts.accent} />
          </TouchableOpacity>
        )}

        <Heading level={2} size="sm" style={styles.allScoresTitle}>
          {i18n.t("allGiftScores")}
        </Heading>
        <FlatList
          style={styles.scoreList}
          data={ranked}
          keyExtractor={(item) => item.gift.id}
          showsVerticalScrollIndicator
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.scoreRow} onPress={() => setSelectedGift(item.gift)}>
              <View style={styles.scoreLabelArea}>
                <AppText variant="body" size="sm" weight="semibold" color="textPrimary" style={styles.rowText}>
                  {item.gift.name[locale]}
                </AppText>
                <View style={styles.scoreTrack}>
                  <View style={[styles.scoreFill, { width: `${(item.score / 15) * 100}%` }]} />
                </View>
              </View>
              <AppText variant="body" size="sm" weight="bold" style={styles.scoreValue}>
                {item.score}/15
              </AppText>
            </TouchableOpacity>
          )}
        />

        {/* Bottom inset keeps these above the system navigation bar (edge-to-edge). */}
        <View style={[styles.actions, { paddingBottom: insets.bottom }]}>
          <TouchableOpacity style={styles.primaryButton} onPress={copyResult}>
            <Ionicons name="copy-outline" size={sizes.icon.sm} color={colors.onPrimary} />
            <AppText variant="button" size="md">{i18n.t("copyGiftResults")}</AppText>
          </TouchableOpacity>
          <View style={styles.secondaryRow}>
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={() => navigation.replace("GiftAssessment")}
            >
              <AppText variant="button" size="sm" color="textPrimary" style={styles.secondaryText}>
                {i18n.t("retakeGiftAssessment")}
              </AppText>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={() => navigation.navigate("HomeTabs", { screen: "Home" })}
            >
              <AppText variant="button" size="sm" color="textPrimary" style={styles.secondaryText}>
                {i18n.t("backToHome")}
              </AppText>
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
              <Heading level={2} size="lg" style={styles.tieTitle}>
                {i18n.t("additionalTiedGifts")}
              </Heading>
              <TouchableOpacity style={styles.closeButton} onPress={() => setShowTies(false)}>
                <Ionicons name="close" size={sizes.icon.lg} color={colors.textPrimary} />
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
                  <AppText variant="body" size="sm" weight="semibold" color="textPrimary" style={styles.rowText}>
                    {item.gift.name[locale]}
                  </AppText>
                  <AppText variant="body" size="sm" weight="bold" style={styles.tieScore}>
                    {item.score}/15
                  </AppText>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const useStyles = makeStyles((t) => {
  const tight = (size) => Math.round(size * t.typography.lineHeight.tight);
  const normal = (size) => Math.round(size * t.typography.lineHeight.normal);

  return {
    screen: { flex: 1, backgroundColor: t.colors.backgroundMuted, alignItems: "center" },
    center: {
      flex: 1,
      backgroundColor: t.colors.backgroundMuted,
      alignItems: "center",
      justifyContent: "center",
    },
    errorContent: { padding: t.spacing.xl },
    errorText: { textAlign: "center" },
    retryButton: {
      marginTop: t.spacing.lg,
      paddingVertical: t.components.button.paddingVertical,
      paddingHorizontal: t.components.button.paddingHorizontal,
      backgroundColor: t.colors.gifts.accent,
      borderRadius: t.radius.control,
    },
    content: {
      flex: 1,
      paddingHorizontal: t.spacing.xs,
      paddingTop: t.spacing.base,
      paddingBottom: t.spacing.md,
    },
    heading: { textAlign: "center", marginBottom: t.spacing.md },

    topRow: {
      minHeight: PODIUM_HEIGHT_FIRST,
      flexDirection: "row",
      alignItems: "flex-end",
      gap: t.spacing.sm,
    },
    topCard: {
      flex: 1,
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      borderWidth: t.components.card.borderWidth,
      borderColor: t.colors.gifts.tileBorder,
      alignItems: "center",
      justifyContent: "center",
      padding: t.spacing.sm,
    },
    rankBadge: {
      width: RANK_BADGE_SIZE,
      height: RANK_BADGE_SIZE,
      borderRadius: t.radius.full,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: t.spacing.xs,
    },
    rankFirst: { backgroundColor: t.colors.gifts.rankFirst },
    rankSecond: { backgroundColor: t.colors.gifts.rankSecond },
    rankThird: { backgroundColor: t.colors.gifts.rankThird },
    topName: {
      color: t.colors.gifts.tileText,
      textAlign: "center",
      lineHeight: tight(t.typography.fontSize.sm),
    },
    topScore: { marginTop: t.spacing.xs },
    tieButton: {
      minHeight: TIE_LINK_MIN_HEIGHT,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      marginTop: t.spacing.xs,
    },
    tieButtonText: { color: t.colors.gifts.accent },

    allScoresTitle: {
      marginTop: t.spacing.sm,
      marginBottom: t.spacing.sm,
      lineHeight: tight(t.typography.fontSize.sm),
    },
    scoreList: {
      flex: 1,
      minHeight: SCORE_LIST_MIN_HEIGHT,
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      borderWidth: t.components.card.borderWidth,
      borderColor: t.colors.borderSubtle,
    },
    scoreRow: {
      minHeight: SCORE_ROW_MIN_HEIGHT,
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: t.spacing.md,
      paddingVertical: t.spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.colors.borderSubtle,
    },
    scoreLabelArea: { flex: 1, marginRight: t.spacing.md },
    rowText: { lineHeight: normal(t.typography.fontSize.sm) },
    scoreTrack: {
      height: SCORE_TRACK_HEIGHT,
      backgroundColor: t.colors.gifts.barTrack,
      borderRadius: t.radius.full,
      marginTop: t.spacing.xs,
      overflow: "hidden",
    },
    scoreFill: { height: "100%", backgroundColor: t.colors.gifts.accent },
    scoreValue: {
      width: SCORE_VALUE_WIDTH,
      color: t.colors.gifts.accent,
      textAlign: "right",
      lineHeight: normal(t.typography.fontSize.sm),
    },

    actions: { paddingTop: t.spacing.md },
    primaryButton: {
      minHeight: t.sizes.minTouchTarget,
      flexDirection: "row",
      gap: t.spacing.sm,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.colors.gifts.accent,
      borderRadius: t.radius.control,
    },
    secondaryRow: { flexDirection: "row", gap: t.spacing.sm, marginTop: t.spacing.sm },
    secondaryButton: {
      flex: 1,
      minHeight: t.sizes.minTouchTarget,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.control,
      borderWidth: 1,
      borderColor: t.colors.gifts.secondaryButtonBorder,
      paddingHorizontal: t.spacing.xs,
    },
    secondaryText: { textAlign: "center" },

    modalOverlay: {
      flex: 1,
      backgroundColor: t.colors.gifts.backdrop,
      alignItems: "center",
      justifyContent: "center",
      padding: t.spacing.lg,
    },
    tieDialog: {
      width: "100%",
      maxWidth: TIE_DIALOG_MAX_WIDTH,
      maxHeight: TIE_DIALOG_MAX_HEIGHT,
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      padding: t.spacing.base,
    },
    tieHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: t.spacing.sm,
    },
    tieTitle: { flex: 1, lineHeight: tight(t.typography.fontSize.lg) },
    closeButton: {
      width: t.sizes.minTouchTarget,
      height: t.sizes.minTouchTarget,
      alignItems: "center",
      justifyContent: "center",
    },
    tieRow: {
      minHeight: TIE_ROW_MIN_HEIGHT,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.colors.borderSubtle,
    },
    tieScore: { color: t.colors.gifts.accent, lineHeight: normal(t.typography.fontSize.sm) },
  };
});
