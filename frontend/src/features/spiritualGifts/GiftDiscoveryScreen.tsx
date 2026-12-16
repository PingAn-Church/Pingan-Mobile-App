import React, { useContext, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import i18n from "../../../i18n";
import { AppText, Heading } from "../../components/ui";
import { makeStyles, useTheme } from "../../theme";
import { LanguageContext } from "../../context/LanguageContext";
import { UserContext } from "../../context/UserContext";
import { showAlert } from "../../utils/showAlert";
import GiftExplanationModal from "./GiftExplanationModal";
import {
  SPIRITUAL_GIFTS,
  type SpiritualGiftDefinition,
  type SupportedLanguage,
} from "./spiritualGiftData";
import {
  getGuestSpiritualGiftResult,
  getMySpiritualGiftResult,
} from "./spiritualGiftService";

// Layout values
const WIDE_BREAKPOINT = 600; // from this width, every gift fits on one page
const MAX_PAGE_WIDTH = 760;
const GIFTS_PER_PAGE = 9; // 3 x 3 grid per page on phones
const TILE_MIN_HEIGHT = 66;
const DOT_SIZE = 7;
const DOT_ACTIVE_WIDTH = 18;

const chunk = <T,>(items: T[], size: number): T[][] => {
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += size) pages.push(items.slice(i, i + size));
  return pages;
};

export default function GiftDiscoveryScreen() {
  const navigation = useNavigation<any>();
  const styles = useStyles();
  const { colors, sizes, spacing } = useTheme();
  const { user } = useContext(UserContext);
  const { language } = useContext(LanguageContext);
  const locale: SupportedLanguage = language === "en" ? "en" : "zh";
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width >= WIDE_BREAKPOINT;
  const pageWidth = Math.min(width - spacing.base * 2, MAX_PAGE_WIDTH);
  const columns = wide ? 5 : 3;
  const pages = useMemo(
    () => (wide ? [SPIRITUAL_GIFTS] : chunk(SPIRITUAL_GIFTS, GIFTS_PER_PAGE)),
    [wide]
  );

  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [selectedGift, setSelectedGift] = useState<SpiritualGiftDefinition | null>(null);

  useEffect(() => {
    navigation.setOptions({ title: i18n.t("giftDiscovery") });
  }, [language, navigation]);

  useEffect(() => {
    loadLatest();
    // A result is fetched exactly when this entry screen is mounted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const loadLatest = async () => {
    setLoading(true);
    setLoadFailed(false);
    try {
      const result = user
        ? await getMySpiritualGiftResult()
        : await getGuestSpiritualGiftResult();
      if (result) {
        navigation.replace("GiftResults", { result });
        return;
      }
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const confirmStartAssessment = () => {
    showAlert(
      i18n.t("giftAssessmentPrivacyTitle"),
      i18n.t("giftAssessmentPrivacyMessage"),
      [
        { text: i18n.t("cancel"), style: "cancel" },
        {
          text: i18n.t("startGiftAssessment"),
          onPress: () => navigation.navigate("GiftAssessment"),
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.gifts.accent} />
      </View>
    );
  }

  if (loadFailed) {
    return (
      <View style={[styles.center, styles.errorContent]}>
        <Ionicons
          name="cloud-offline-outline"
          size={sizes.icon["2xl"]}
          color={colors.textSecondary}
        />
        <AppText variant="secondary" style={styles.errorText}>
          {i18n.t("giftResultLoadFailed")}
        </AppText>
        <TouchableOpacity style={styles.retryButton} onPress={loadLatest}>
          <AppText variant="button" size="md">{i18n.t("retry")}</AppText>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: Math.max(insets.bottom, spacing.md) + spacing.md },
      ]}
    >
      <View style={[styles.inner, { width: pageWidth }]}>
        <View style={styles.mainContent}>
          <Heading level={1} style={styles.heading}>
            {i18n.t("discoverYourSpiritualGifts")}
          </Heading>
          <AppText variant="secondary" style={styles.intro}>
            {i18n.t("giftDiscoveryIntro")}
          </AppText>

          <ScrollView
            horizontal={!wide}
            pagingEnabled={!wide}
            scrollEnabled={!wide}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(event) => {
              if (!wide) setPageIndex(Math.round(event.nativeEvent.contentOffset.x / pageWidth));
            }}
          >
            {pages.map((page, pageNumber) => (
              <View
                key={pageNumber}
                style={[styles.grid, { width: pageWidth }]}
              >
                {page.map((gift) => {
                  const gapTotal = (columns - 1) * spacing.sm;
                  const tileWidth = (pageWidth - gapTotal) / columns;
                  return (
                    <TouchableOpacity
                      key={gift.id}
                      style={[styles.giftTile, { width: tileWidth }]}
                      onPress={() => setSelectedGift(gift)}
                      accessibilityRole="button"
                    >
                      <AppText
                        variant="cardTitleSmall"
                        size="sm"
                        style={styles.giftName}
                        numberOfLines={3}
                        adjustsFontSizeToFit
                      >
                        {gift.name[locale]}
                      </AppText>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </ScrollView>

          {!wide && (
            <View style={styles.dots}>
              {pages.map((_, index) => (
                <View key={index} style={[styles.dot, index === pageIndex && styles.dotActive]} />
              ))}
            </View>
          )}
        </View>

        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.startButton}
            onPress={confirmStartAssessment}
          >
            <AppText variant="button" size="md">{i18n.t("startGiftAssessment")}</AppText>
            <Ionicons name="arrow-forward" size={sizes.icon.md} color={colors.onPrimary} />
          </TouchableOpacity>

          <AppText variant="caption" style={styles.source}>
            {i18n.t("giftAssessmentSource")}
          </AppText>
        </View>
      </View>

      <GiftExplanationModal
        gift={selectedGift}
        language={locale}
        onClose={() => setSelectedGift(null)}
      />
    </ScrollView>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.backgroundMuted },
  content: {
    flexGrow: 1,
    alignItems: "center",
    paddingTop: t.spacing.sm,
    paddingHorizontal: t.spacing.base,
  },
  inner: { flex: 1, alignSelf: "center" },
  mainContent: { flex: 1, justifyContent: "center", paddingVertical: t.spacing.md },
  footer: { paddingTop: t.spacing.md },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.colors.backgroundMuted,
  },
  errorContent: { padding: t.spacing.xl },
  errorText: { textAlign: "center", marginTop: t.spacing.md },
  retryButton: {
    marginTop: t.spacing.lg,
    paddingVertical: t.components.button.paddingVertical,
    paddingHorizontal: t.components.button.paddingHorizontal,
    backgroundColor: t.colors.gifts.accent,
    borderRadius: t.radius.control,
  },
  heading: { textAlign: "center" },
  intro: { textAlign: "center", marginTop: t.spacing.sm, marginBottom: t.spacing.lg },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: t.spacing.sm, alignContent: "flex-start" },
  giftTile: {
    minHeight: TILE_MIN_HEIGHT,
    paddingHorizontal: t.spacing.xs,
    paddingVertical: t.spacing.sm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.card,
    borderWidth: t.components.card.borderWidth,
    borderColor: t.colors.gifts.tileBorder,
  },
  giftName: { color: t.colors.gifts.tileText, textAlign: "center" },
  dots: { flexDirection: "row", justifyContent: "center", gap: t.spacing.sm, marginTop: t.spacing.md },
  dot: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: t.radius.full,
    backgroundColor: t.colors.gifts.pageDot,
  },
  dotActive: { width: DOT_ACTIVE_WIDTH, backgroundColor: t.colors.gifts.accent },
  startButton: {
    minHeight: t.sizes.minTouchTarget,
    backgroundColor: t.colors.gifts.accent,
    borderRadius: t.radius.control,
    paddingHorizontal: t.spacing.xl,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: t.spacing.sm,
  },
  source: { textAlign: "center", marginTop: t.spacing.base },
}));
