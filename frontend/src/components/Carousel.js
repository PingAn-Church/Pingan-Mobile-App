import React, { useRef, useEffect, useState, useCallback } from "react";
import {
  View,
  ScrollView,
  Text,
  StyleSheet,
  Animated,
  Pressable,
  useWindowDimensions,
} from "react-native";
import { Linking } from "react-native";
import i18n from "../../i18n";
import { showAlert } from "../utils/showAlert";
import CachedImage from "./CachedImage";
import { fittedImageFrame, naturalSizeFromLoadEvent } from "../utils/imageNaturalSize";

const AUTO_SCROLL_INTERVAL = 4000; // Slower, more relaxed pace compared to 3000

// Horizontal breathing room on each side of a card, inside the slide.
const SLIDE_PADDING = 20;

const FALLBACK_ASPECT_RATIO = 16 / 9;
const MAX_IMAGE_SCREEN_FRACTION = 0.55;

function AnnouncementImage({ uri, maxWidth, maxHeight }) {
  const [ratio, setRatio] = useState(FALLBACK_ASPECT_RATIO);
  const handleLoad = useCallback((event) => {
    // Later loads can refine the measurement. Never lock in the first event.
    const size = naturalSizeFromLoadEvent(event);
    if (size) setRatio(size.width / size.height);
  }, []);

  return (
    <View style={[styles.shadowLayer, fittedImageFrame(ratio, maxWidth, maxHeight)]}>
      <CachedImage
        uri={uri}
        type="announcement"
        style={styles.cardImage}
        resizeMode="contain"
        onLoad={handleLoad}
      />
    </View>
  );
}

const Carousel = ({ data, interval = AUTO_SCROLL_INTERVAL, autoPlay = true }) => {
  // Use state for width to ensure re-render on layout calculation
  const [layout, setLayout] = useState({ width: 0, height: 0 });
  const { height: windowHeight } = useWindowDimensions();

  const scrollX = useRef(new Animated.Value(0)).current;
  const scrollViewRef = useRef(null);
  const currentIndex = useRef(0);
  const timerRef = useRef(null);

  const slideCount = data?.length ?? 0;

  // Helper to handle auto-scroll logic
  const startAutoScroll = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);

    if (!autoPlay || slideCount < 2) return;
    timerRef.current = setInterval(() => {
      if (!slideCount || layout.width === 0) return;

      const nextIndex =
        currentIndex.current + 1 >= slideCount ? 0 : currentIndex.current + 1;

      currentIndex.current = nextIndex;

      scrollViewRef.current?.scrollTo({
        x: nextIndex * layout.width,
        animated: true,
      });
      // Depending on the slide count rather than the array itself keeps the timer
      // alive: `data` is a fresh array on every render of the parent, and a new
      // interval was being started (and the old one cleared mid-flight) each time.
    }, interval);
  }, [autoPlay, slideCount, interval, layout.width]);

  const stopAutoScroll = () => {
    if (timerRef.current) clearInterval(timerRef.current);
  };

  useEffect(() => {
    startAutoScroll();
    return () => stopAutoScroll();
  }, [startAutoScroll]);

  // Handle manual scroll (update current index)
  const handleScroll = (event) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    // Calculate index based on scroll position
    const index = Math.round(offsetX / layout.width);
    currentIndex.current = index;
  };

  const cardWidth = Math.max(layout.width - SLIDE_PADDING * 2, 0);

  if (!data || data.length === 0) return null;

  return (
    <View
      style={styles.container}
      onLayout={(e) => setLayout(e.nativeEvent.layout)}
    >
      {layout.width > 0 && (
        <>
          <ScrollView
            ref={scrollViewRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            scrollEventThrottle={16}
            decelerationRate="fast"
            snapToInterval={layout.width}
            onScrollBeginDrag={stopAutoScroll} // Pause on user interaction
            onScrollEndDrag={startAutoScroll}  // Resume after interaction
            onScroll={Animated.event(
              [{ nativeEvent: { contentOffset: { x: scrollX } } }],
              {
                useNativeDriver: false,
                listener: handleScroll
              }
            )}
          >
            {data.map((item, index) => {
              return (
                <View
                  key={item.key || index}
                  style={[styles.slide, { width: layout.width }]}
                >
                  <Pressable
                    disabled={!item.link}
                    accessibilityRole={item.link ? "link" : "text"}
                    onPress={() => {
                      if (item.link) {
                        Linking.openURL(item.link).catch(() =>
                          showAlert(i18n.t("error"), i18n.t("linkOpenFailed"))
                        );
                      }
                    }}
                    android_ripple={{ color: "#e5e5e5" }}
                    style={({ pressed }) => [
                      styles.cardContainer,
                      pressed && { opacity: 0.96 },
                    ]}
                  >
                    {!!item.imageUrl && (
                      <AnnouncementImage
                        key={item.imageUrl}
                        uri={item.imageUrl}
                        maxWidth={cardWidth}
                        maxHeight={windowHeight * MAX_IMAGE_SCREEN_FRACTION}
                      />
                    )}

                    {/* Text Content */}
                    <View style={styles.textContainer}>
                      {/* Deliberately unclamped: announcement titles are written
                          as sentences and are often longer in Chinese, so they
                          wrap onto as many lines as they need. */}
                      <Text style={styles.titleText}>
                        {item.description}
                      </Text>
                      {!!item.link && (
                        <Text style={styles.link}>{i18n.t("openAnnouncement")} ↗</Text>
                      )}
                    </View>
                  </Pressable>
                </View>
              );
            })}
          </ScrollView>

          {/* Pagination. Sits below the cards in normal flow rather than floating
              over them — with a variable card height there is no longer a fixed
              bottom strip guaranteed to be empty. */}
          {slideCount > 1 && (
            <View style={styles.paginationContainer}>
              {data.map((_, index) => {
                const inputRange = [
                  (index - 1) * layout.width,
                  index * layout.width,
                  (index + 1) * layout.width,
                ];

                const opacity = scrollX.interpolate({
                  inputRange,
                  outputRange: [0.3, 1, 0.3],
                  extrapolate: "clamp",
                });

                const scale = scrollX.interpolate({
                  inputRange,
                  outputRange: [0.8, 1, 0.8],
                  extrapolate: "clamp",
                });

                return (
                  <Animated.View
                    key={index}
                    style={[
                      styles.dot,
                      { opacity, transform: [{ scale }] },
                    ]}
                  />
                );
              })}
            </View>
          )}
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  // No fixed height anywhere below: the row of slides is as tall as its tallest
  // card, and the carousel is as tall as that row.
  container: {
    width: "100%",
    backgroundColor: "#fff", // Clean canvas
  },
  slide: {
    justifyContent: "flex-start",
    alignItems: "center",
    paddingHorizontal: SLIDE_PADDING,
  },
  cardContainer: {
    width: "100%",
    justifyContent: "flex-start", // Top align items
    paddingTop: 10,
  },
  shadowLayer: {
    alignSelf: "center",
    borderRadius: 18,
    backgroundColor: "#f0f0f0", // Placeholder color
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 8,
    marginBottom: 24,
  },
  cardImage: {
    width: "100%",
    height: "100%",
    borderRadius: 18,
  },
  textContainer: {
    paddingHorizontal: 4,
    alignItems: 'flex-start', // Left align for Apple feel
  },
  link: { marginTop: 10, fontSize: 15, fontWeight: "600", color: "#075ba8" },
  titleText: {
    fontSize: 26,
    fontWeight: "600",
    color: "#1d1d1f",
    lineHeight: 32,
    letterSpacing: -0.5, // Tighter tracking for headlines
  },
  paginationContainer: {
    flexDirection: "row",
    width: "100%",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 16,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#1d1d1f",
    marginHorizontal: 5,
  },
});

export default Carousel;
