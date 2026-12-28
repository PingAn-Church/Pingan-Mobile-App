import { showAlert } from "../../utils/showAlert";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  View,
  TouchableOpacity,
  Text,
  Alert,
  Modal,
  Platform,
} from "react-native";
import {
  useAudioRecorder,
  useAudioPlayer,
  useAudioPlayerStatus,
  setAudioModeAsync,
  requestRecordingPermissionsAsync,
  RecordingPresets,
} from "expo-audio";
import { Ionicons } from "@expo/vector-icons";
import i18n from "../../../i18n";
import { makeStyles, useTheme } from "../../theme";

// Hard ceiling on a single voice message. Reaching it stops the recording and
// drops into the normal preview, so the clip is kept rather than lost — and a
// recording whose press is never released still ends on its own.
const MAX_RECORDING_SECONDS = 180;

// Sizes that are this recorder's own, not steps on the shared scales.
const DEFAULT_BUTTON_SIZE = 46;
const MIN_BUTTON_SIZE = 40;
const PULSE_GROWTH = 18; // the red ring is this much wider than the mic button
const BADGE_GAP = 8; // "Recording" badge sits this far above the mic button
const RECORD_DOT_SIZE = 8;
const PREVIEW_MAX_WIDTH = 342;
const PREVIEW_PADDING = 14;
const PREVIEW_RADIUS = 20;
const PLAYBACK_RADIUS = 14;
const PLAYBACK_PADDING = 9;
const PLAY_BUTTON_SIZE = 32;
const PLAY_ICON_SIZE = 22;
const ACTION_ICON_SIZE = 14;
const ACTION_HEIGHT = 40;
const SMALL_GAP = 5; // between Cancel and Send, and icon to label
const WAVE_BAR_WIDTH = 3;
const DURATION_WIDTH = 40;
const BADGE_MIN_WIDTH = 168;
const BADGE_PADDING_HORIZONTAL = 11;
const TEXT_SMALL = 11; // duration and hint under the preview
const TEXT_ACTION = 13; // Cancel / Send labels
const TEXT_TITLE = 15; // "Voice Message"
const TITLE_GAP = 10; // title to playback row, playback row to buttons
const OVERLAY_PADDING = 18;

const VoiceRecorder = ({
  onRecordingComplete,
  iconSize,
  iconColor,
  buttonSize = DEFAULT_BUTTON_SIZE,
}) => {
  const styles = useStyles();
  const { colors, sizes } = useTheme();
  iconSize = iconSize ?? sizes.icon.lg;
  iconColor = iconColor ?? colors.primary;
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [showPreview, setShowPreview] = useState(false);
  const [recordedUri, setRecordedUri] = useState(null);
  const [recordedDuration, setRecordedDuration] = useState(0);
  const [isSending, setIsSending] = useState(false);

  const durationTimerRef = useRef(null);
  // Refs, not state: all three are read inside async handlers and interval
  // callbacks that outlive the render they were created in, where the matching
  // state would be stale.
  const isRecordingRef = useRef(false);
  const pressActiveRef = useRef(false);
  const elapsedRef = useRef(0);
  const controlSize = Math.max(MIN_BUTTON_SIZE, buttonSize);

  // expo-audio's recorder and player are hooks, so they replace the imperative
  // recordingRef/soundRef pair. Both release themselves on unmount, and the
  // preview player is rebuilt whenever recordedUri changes — including back to
  // null on cancel, which is what tears the old clip down.
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const previewPlayer = useAudioPlayer(recordedUri ? { uri: recordedUri } : null);
  const previewStatus = useAudioPlayerStatus(previewPlayer);

  const isPlaying = previewStatus.playing;
  // Prefer the player's own duration once known; recordedDuration is the
  // wall-clock count from the recording timer. Both are seconds — expo-audio
  // reports seconds throughout, where expo-av used milliseconds.
  const previewDuration =
    previewStatus.duration > 0 ? previewStatus.duration : recordedDuration;
  const playbackProgress =
    previewStatus.didJustFinish || previewDuration <= 0
      ? 0
      : Math.min(1, Math.max(0, (previewStatus.currentTime || 0) / previewDuration));

  const clearDurationTimer = useCallback(() => {
    if (durationTimerRef.current) {
      clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    }
  }, []);

  /**
   * Throws away an in-flight recording and releases the microphone.
   *
   * For the cases where the press can never be completed: the screen unmounts, or
   * the app leaves the foreground. Discarding rather than saving is deliberate —
   * there is no longer anyone in front of the preview to decide whether to send.
   */
  const cancelRecording = useCallback(() => {
    pressActiveRef.current = false;
    if (!isRecordingRef.current) return;

    isRecordingRef.current = false;
    elapsedRef.current = 0;
    clearDurationTimer();
    setIsRecording(false);
    setRecordingDuration(0);

    recorder.stop().catch(() => {});
    setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
  }, [clearDurationTimer, recorder]);

  // Backgrounding cannot be undone with a finger still on the button, so anything
  // still recording is abandoned rather than left holding the mic open.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState !== "active") cancelRecording();
    });
    return () => subscription.remove();
  }, [cancelRecording]);

  // Unmount: leaving the chat page mid-recording must not leave it running.
  useEffect(() => cancelRecording, [cancelRecording]);

  const waveformBars = useMemo(() => [5, 9, 13, 17, 12, 8, 6, 10, 14, 18, 12, 8], []);

  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const resetPreviewState = async () => {
    if (previewStatus.playing) {
      previewPlayer.pause();
    }

    setShowPreview(false);
    // Clearing the URI rebuilds the hook's player, which releases this clip.
    setRecordedUri(null);
    setRecordedDuration(0);
  };

  const startRecording = async () => {
    if (isRecordingRef.current) return;
    pressActiveRef.current = true;

    try {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) {
        pressActiveRef.current = false;
        showAlert("Permission Required", "Please allow microphone access to record voice messages.");
        return;
      }

      // The permission dialog outlives the press: the finger lifts while it is up,
      // so onPressOut has already run and found nothing to stop. Starting now would
      // leave the microphone open with no gesture left to close it.
      if (!pressActiveRef.current) return;

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      await recorder.prepareToRecordAsync();
      recorder.record();

      isRecordingRef.current = true;
      elapsedRef.current = 0;
      setIsRecording(true);
      setRecordingDuration(0);

      clearDurationTimer();
      durationTimerRef.current = setInterval(() => {
        elapsedRef.current += 1;
        setRecordingDuration(elapsedRef.current);

        // Ends the clip at the ceiling and hands it to the preview, so a press
        // that is never released still produces something sendable instead of
        // recording forever.
        if (elapsedRef.current >= MAX_RECORDING_SECONDS) {
          stopRecording();
        }
      }, 1000);
    } catch {
      showAlert("Error", "Failed to start recording. Please try again.");
    }
  };

  const stopRecording = async () => {
    pressActiveRef.current = false;

    // Read the ref, not isRecording. onPressOut can fire before React has
    // re-rendered with the new state, and this closure would then capture a stale
    // false and skip the stop entirely — leaving the recorder running and the
    // duration counter climbing with no way to end it.
    if (!isRecordingRef.current) return;
    isRecordingRef.current = false;

    try {
      clearDurationTimer();

      setIsRecording(false);
      await recorder.stop();

      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });

      // The recorder exposes the finished file on itself rather than returning it.
      const uri = recorder.uri;
      // From the ref, not recordingDuration: the auto-stop calls this from the
      // interval callback, whose closure still holds the state value from the
      // render that started the recording — always 0, which would discard the clip.
      const duration = elapsedRef.current;

      elapsedRef.current = 0;
      setRecordingDuration(0);

      if (!uri || duration <= 0) return;

      setRecordedUri(uri);
      setRecordedDuration(duration);
      setShowPreview(true);
    } catch {
      showAlert("Error", "Failed to stop recording. Please try again.");
    }
  };

  const togglePlayback = async () => {
    if (!recordedUri) return;

    try {
      if (isPlaying) {
        previewPlayer.pause();
        return;
      }

      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });

      const isAtEnd =
        previewStatus.didJustFinish ||
        (previewDuration > 0 && (previewStatus.currentTime || 0) >= previewDuration - 0.25);

      if (isAtEnd) {
        await previewPlayer.seekTo(0);
      }

      previewPlayer.play();
    } catch {
      showAlert("Error", "Failed to play recording.");
    }
  };

  const handleSend = async () => {
    if (isSending) return;
    setIsSending(true);

    const uri = recordedUri;
    const duration = recordedDuration;

    try {
      await resetPreviewState();

      if (onRecordingComplete && uri) {
        await Promise.resolve(onRecordingComplete(uri, duration));
      }
    } finally {
      setIsSending(false);
    }
  };

  const handleCancel = async () => {
    await resetPreviewState();
  };

  return (
    <>
      <View style={styles.triggerWrap}>
        {isRecording ? (
          <View
            pointerEvents="none"
            style={[
              styles.recordingPulse,
              {
                width: controlSize + PULSE_GROWTH,
                height: controlSize + PULSE_GROWTH,
                borderRadius: (controlSize + PULSE_GROWTH) / 2,
                top: -PULSE_GROWTH / 2,
                left: -PULSE_GROWTH / 2,
              },
            ]}
          />
        ) : null}

        {isRecording ? (
          <View
            style={[
              styles.recordingBadge,
              {
                right: 0,
                bottom: controlSize + BADGE_GAP,
              },
            ]}
          >
            <View style={styles.recordDot} />
            <Text numberOfLines={1} style={styles.recordingBadgeText}>
              Recording {formatDuration(recordingDuration)} / {formatDuration(MAX_RECORDING_SECONDS)}
            </Text>
          </View>
        ) : null}

        <TouchableOpacity
          onPressIn={startRecording}
          onPressOut={stopRecording}
          hitSlop={{ top: BADGE_GAP, bottom: BADGE_GAP, left: BADGE_GAP, right: BADGE_GAP }}
          accessibilityRole="button"
          accessibilityLabel={i18n.t("holdToRecordVoice")}
          style={[
            styles.iconButton,
            {
              width: controlSize,
              height: controlSize,
              borderRadius: controlSize / 2,
            },
            isRecording ? styles.iconButtonRecording : null,
          ]}
          activeOpacity={0.85}
        >
          <Ionicons
            name="mic"
            size={isRecording ? iconSize + 4 : iconSize}
            color={isRecording ? colors.onPrimary : iconColor}
          />
        </TouchableOpacity>
      </View>

      <Modal visible={showPreview} transparent animationType="fade" onRequestClose={handleCancel}>
        <View style={styles.modalOverlay}>
          <View style={styles.previewCard}>
            <Text style={styles.previewTitle}>Voice Message</Text>

            <View style={styles.playbackRow}>
              <TouchableOpacity
                onPress={togglePlayback}
                style={styles.playButton}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={i18n.t(isPlaying ? "pauseVoiceMessage" : "playVoiceMessage")}
              >
                <Ionicons
                  name={isPlaying ? "pause" : "play"}
                  size={PLAY_ICON_SIZE}
                  color={colors.chat.recorder.playIcon}
                />
              </TouchableOpacity>

              <View style={styles.waveContainer}>
                {waveformBars.map((height, index) => {
                  const threshold = (index + 1) / waveformBars.length;
                  const active = playbackProgress >= threshold;
                  return (
                    <View
                      key={`wave-${index}`}
                      style={[
                        styles.waveBar,
                        { height },
                        active ? styles.waveBarActive : styles.waveBarInactive,
                      ]}
                    />
                  );
                })}
              </View>

              <Text style={styles.durationText}>{formatDuration(recordedDuration)}</Text>
            </View>

            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={[styles.actionButton, styles.cancelButton]}
                onPress={handleCancel}
                accessibilityRole="button"
              >
                <Ionicons name="close" size={ACTION_ICON_SIZE} color={colors.chat.recorder.cancelText} />
                <Text style={[styles.actionText, styles.cancelText]}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionButton, styles.sendButton, isSending ? styles.sendButtonDisabled : null]}
                onPress={handleSend}
                disabled={isSending}
                accessibilityRole="button"
                accessibilityState={{ disabled: isSending, busy: isSending }}
              >
                <Ionicons name="arrow-up" size={ACTION_ICON_SIZE} color={colors.onPrimary} />
                <Text style={[styles.actionText, styles.sendText]}>Send</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.previewHint}>
              {Platform.OS === "ios" ? "Preview before sending" : "Tap play to preview"}
            </Text>
          </View>
        </View>
      </Modal>
    </>
  );
};

const useStyles = makeStyles((t) => {
  const rec = t.colors.chat.recorder;
  return {
    triggerWrap: {
      position: "relative",
      alignItems: "center",
      justifyContent: "center",
    },
    recordingPulse: {
      position: "absolute",
      backgroundColor: rec.pulse,
      borderWidth: 1,
      borderColor: rec.pulseBorder,
    },
    iconButton: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: rec.micButton,
      borderWidth: 1,
      borderColor: rec.micButtonBorder,
    },
    iconButtonRecording: {
      backgroundColor: t.colors.danger,
      borderColor: t.colors.danger,
      shadowColor: t.colors.danger,
      shadowOpacity: 0.35,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
      elevation: 4,
    },
    recordingBadge: {
      position: "absolute",
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: BADGE_PADDING_HORIZONTAL,
      paddingVertical: 6,
      borderRadius: t.radius.full,
      // Wide enough for "Recording 0:00 / 3:00" so the badge does not resize as
      // the counter ticks past each digit boundary.
      minWidth: BADGE_MIN_WIDTH,
      backgroundColor: rec.badge,
      borderWidth: 1,
      borderColor: rec.badgeBorder,
      zIndex: 8,
    },
    recordDot: {
      width: RECORD_DOT_SIZE,
      height: RECORD_DOT_SIZE,
      borderRadius: RECORD_DOT_SIZE / 2,
      backgroundColor: rec.recordDot,
      marginRight: 6,
    },
    recordingBadgeText: {
      fontSize: t.typography.fontSize.xs,
      color: t.colors.onPrimary,
      fontWeight: t.typography.fontWeight.bold,
      letterSpacing: 0.2,
      flexShrink: 0,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: rec.backdrop,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: OVERLAY_PADDING,
    },
    previewCard: {
      width: "100%",
      maxWidth: PREVIEW_MAX_WIDTH,
      borderRadius: PREVIEW_RADIUS,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: rec.previewBorder,
      paddingHorizontal: PREVIEW_PADDING,
      paddingVertical: PREVIEW_PADDING,
      shadowColor: rec.ink,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.12,
      shadowRadius: 12,
      elevation: 8,
    },
    previewTitle: {
      fontSize: TEXT_TITLE,
      fontWeight: t.typography.fontWeight.bold,
      color: rec.ink,
      textAlign: "center",
      marginBottom: TITLE_GAP,
    },
    playbackRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      width: "100%",
      borderRadius: PLAYBACK_RADIUS,
      backgroundColor: rec.playbackPanel,
      borderWidth: 1,
      borderColor: rec.playbackPanelBorder,
      paddingHorizontal: PLAYBACK_PADDING,
      paddingVertical: PLAYBACK_PADDING,
    },
    playButton: {
      width: PLAY_BUTTON_SIZE,
      height: PLAY_BUTTON_SIZE,
      borderRadius: PLAY_BUTTON_SIZE / 2,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: rec.playButton,
    },
    waveContainer: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginHorizontal: t.spacing.sm,
    },
    waveBar: {
      width: WAVE_BAR_WIDTH,
      borderRadius: 2,
    },
    waveBarActive: {
      backgroundColor: rec.accent,
    },
    waveBarInactive: {
      backgroundColor: rec.waveInactive,
    },
    durationText: {
      width: DURATION_WIDTH,
      textAlign: "right",
      fontSize: TEXT_SMALL,
      color: rec.duration,
      fontWeight: t.typography.fontWeight.bold,
    },
    actionsRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      marginTop: TITLE_GAP,
    },
    actionButton: {
      flex: 1,
      height: ACTION_HEIGHT,
      borderRadius: t.radius.card,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
    },
    cancelButton: {
      marginRight: SMALL_GAP,
      backgroundColor: rec.cancelButton,
      borderWidth: 1,
      borderColor: rec.cancelButtonBorder,
    },
    sendButton: {
      marginLeft: SMALL_GAP,
      backgroundColor: rec.accent,
    },
    sendButtonDisabled: {
      opacity: 0.65,
    },
    actionText: {
      marginLeft: SMALL_GAP,
      fontSize: TEXT_ACTION,
      fontWeight: t.typography.fontWeight.bold,
    },
    cancelText: {
      color: rec.cancelText,
    },
    sendText: {
      color: t.colors.onPrimary,
    },
    previewHint: {
      marginTop: t.spacing.sm,
      textAlign: "center",
      fontSize: TEXT_SMALL,
      color: rec.hint,
    },
  };
});

export default VoiceRecorder;
