import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Image,
  Modal,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import i18n from "../../../i18n";
import { makeStyles, useTheme } from "../../theme";

// Sizes that belong to this full-screen viewer, not steps on the shared scales.
const CLOSE_BUTTON_SIZE = 40;
const RESET_BUTTON_SIZE = 34;
const CORNER_TOP = 48; // clears the status bar
const CORNER_SIDE = 18;
const ACTION_MIN_WIDTH = 72;
const ACTION_GAP = 6; // icon to label, and the action's vertical padding
const ACTION_BAR_PADDING_TOP = 14;
const ACTION_BAR_PADDING_BOTTOM = 34; // clears the gesture bar / home indicator

const MIN_SCALE = 1;
const MAX_SCALE = 4;
// A press that neither moves far nor lasts long is a tap to dismiss, not the
// start of a pan. Generous enough to survive the wobble of a real finger.
const TAP_SLOP = 12;
const TAP_MS = 250;

const distanceBetween = (touches) => {
  const [a, b] = touches;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * Full-screen photo view for a chat image.
 *
 * Tapping anywhere that is not an action button closes it, so the whole backdrop
 * — including the photo — is a dismiss target. Two fingers pinch to zoom, and one
 * finger pans once zoomed in; while zoomed, a single finger drags the photo
 * rather than dismissing, otherwise panning would be impossible.
 *
 * Gestures run through PanResponder rather than react-native-gesture-handler:
 * GestureDetector needs a GestureHandlerRootView at the app root, which this app
 * does not mount, and adding one changes touch handling everywhere. PanResponder
 * is built in and keeps the whole feature inside this component.
 */
export default function ImageViewer({ visible, uri, actions = [], onClose }) {
  const styles = useStyles();
  const { colors, sizes } = useTheme();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const scale = useRef(new Animated.Value(1)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(0)).current;

  // Committed transform between gestures — Animated.Value has no readable
  // "current" we can safely branch on mid-gesture.
  const committed = useRef({ scale: 1, x: 0, y: 0 });
  const gesture = useRef({ startDistance: 0, startX: 0, startY: 0, startedAt: 0, pinching: false });

  const [zoomed, setZoomed] = useState(false);

  const reset = () => {
    committed.current = { scale: 1, x: 0, y: 0 };
    scale.setValue(1);
    translateX.setValue(0);
    translateY.setValue(0);
    setZoomed(false);
  };

  const springHome = () => {
    committed.current = { scale: 1, x: 0, y: 0 };
    setZoomed(false);
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, bounciness: 0 }),
      Animated.spring(translateX, { toValue: 0, useNativeDriver: true, bounciness: 0 }),
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 0 }),
    ]).start();
  };

  // The action buttons close through the parent rather than through close(), so
  // resetting here is what guarantees the next photo opens unzoomed whichever way
  // the last one was dismissed.
  useEffect(() => {
    if (!visible) reset();
    // reset only touches refs and Animated values, all stable for the component's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Read through a ref: the PanResponder below is built once, so calling the
  // prop directly would pin whichever onClose the first render happened to pass.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const close = () => {
    reset();
    onCloseRef.current?.();
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,

        onPanResponderGrant: (event) => {
          const touches = event.nativeEvent.touches;
          gesture.current.startedAt = Date.now();
          gesture.current.pinching = touches.length >= 2;
          gesture.current.startDistance = touches.length >= 2 ? distanceBetween(touches) : 0;
          gesture.current.startX = committed.current.x;
          gesture.current.startY = committed.current.y;
        },

        onPanResponderMove: (event, gestureState) => {
          const touches = event.nativeEvent.touches;

          if (touches.length >= 2) {
            // A second finger can land after the gesture began, so seed the
            // baseline the first time we see one rather than only on grant.
            if (!gesture.current.pinching) {
              gesture.current.pinching = true;
              gesture.current.startDistance = distanceBetween(touches);
              gesture.current.startX = committed.current.x;
              gesture.current.startY = committed.current.y;
            }

            const ratio = distanceBetween(touches) / (gesture.current.startDistance || 1);
            scale.setValue(clamp(committed.current.scale * ratio, MIN_SCALE, MAX_SCALE));
            return;
          }

          // One finger only pans a zoomed photo. At natural size the drag is
          // left alone so the release can be read as a dismissing tap.
          if (committed.current.scale > 1) {
            translateX.setValue(gesture.current.startX + gestureState.dx);
            translateY.setValue(gesture.current.startY + gestureState.dy);
          }
        },

        onPanResponderRelease: (event, gestureState) => {
          const wasPinching = gesture.current.pinching;
          gesture.current.pinching = false;

          if (wasPinching) {
            // Commit whatever the pinch settled on, and fall back to fitting the
            // screen if it ended below natural size.
            scale.stopAnimation((value) => {
              if (value <= MIN_SCALE + 0.01) {
                springHome();
                return;
              }
              committed.current.scale = value;
              setZoomed(true);
            });
            return;
          }

          if (committed.current.scale > 1) {
            committed.current.x = gesture.current.startX + gestureState.dx;
            committed.current.y = gesture.current.startY + gestureState.dy;
            return;
          }

          const travelled = Math.hypot(gestureState.dx, gestureState.dy);
          const quick = Date.now() - gesture.current.startedAt < TAP_MS;
          if (travelled < TAP_SLOP && quick) close();
        },

        onPanResponderTerminationRequest: () => false,
      }),
    // Values and refs are stable for the component's life, so this is built once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  if (!visible || !uri) return null;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={close}
    >
      <View style={styles.root}>
        <Animated.View
          style={[
            styles.stage,
            { transform: [{ translateX }, { translateY }, { scale }] },
          ]}
          {...panResponder.panHandlers}
        >
          <Image
            source={{ uri }}
            style={{ width: screenWidth, height: screenHeight }}
            resizeMode="contain"
          />
        </Animated.View>

        {actions.length > 0 && (
          // Rendered after the stage so its touches win, which is what makes
          // "tap anywhere else to close" safe to apply to the whole backdrop.
          <View style={styles.actionBar}>
            {actions.map((action) => (
              <TouchableOpacity
                key={action.key}
                style={styles.action}
                onPress={action.onPress}
                accessibilityRole="button"
                accessibilityLabel={action.label}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={action.icon}
                  size={sizes.icon.lg}
                  color={action.destructive ? colors.photoViewer.danger : colors.onPrimary}
                />
                <Text
                  style={[styles.actionText, action.destructive ? styles.actionTextDanger : null]}
                  numberOfLines={1}
                >
                  {action.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* An explicit way out. Tapping the backdrop also closes, but that is not
            discoverable, and once zoomed in a single finger pans instead — so
            without this there is no obvious exit from a zoomed photo. */}
        <TouchableOpacity
          style={styles.closeButton}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel={i18n.t("close")}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          activeOpacity={0.7}
        >
          <Ionicons name="close" size={sizes.icon.lg} color={colors.onPrimary} />
        </TouchableOpacity>

        {zoomed && (
          <TouchableOpacity
            style={styles.resetHint}
            onPress={springHome}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={i18n.t("resetZoom")}
          >
            <Ionicons name="contract-outline" size={sizes.icon.xs} color={colors.onPrimary} />
          </TouchableOpacity>
        )}
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((t) => ({
  root: {
    flex: 1,
    backgroundColor: t.colors.photoViewer.backdrop,
  },
  stage: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  actionBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    paddingTop: ACTION_BAR_PADDING_TOP,
    paddingBottom: ACTION_BAR_PADDING_BOTTOM,
    paddingHorizontal: t.spacing.md,
    backgroundColor: t.colors.photoViewer.actionBar,
  },
  action: {
    alignItems: "center",
    justifyContent: "center",
    minWidth: ACTION_MIN_WIDTH,
    paddingVertical: ACTION_GAP,
    paddingHorizontal: t.spacing.sm,
  },
  actionText: {
    marginTop: ACTION_GAP,
    fontSize: t.typography.fontSize.xs,
    fontWeight: t.typography.fontWeight.semibold,
    color: t.colors.onPrimary,
  },
  actionTextDanger: {
    color: t.colors.photoViewer.danger,
  },
  closeButton: {
    position: "absolute",
    top: CORNER_TOP,
    left: CORNER_SIDE,
    width: CLOSE_BUTTON_SIZE,
    height: CLOSE_BUTTON_SIZE,
    borderRadius: CLOSE_BUTTON_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.colors.photoViewer.button,
  },
  resetHint: {
    position: "absolute",
    top: CORNER_TOP,
    right: CORNER_SIDE,
    width: RESET_BUTTON_SIZE,
    height: RESET_BUTTON_SIZE,
    borderRadius: RESET_BUTTON_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.colors.photoViewer.button,
  },
}));
