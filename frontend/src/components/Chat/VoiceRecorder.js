import i18n from "../../../i18n";
import { useIsFocused } from "@react-navigation/native";
import { pauseChatAudio } from "./VoicePlayer";
import { showAlert } from "../../utils/showAlert";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  View,
  TouchableOpacity,
  Text,
  StyleSheet,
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

// Hard ceiling on a single voice message. Reaching it stops the recording and
// drops into the normal preview, so the clip is kept rather than lost — and a
// recording whose press is never released still ends on its own.
const MAX_RECORDING_SECONDS = 180;

const VoiceRecorder = ({
  onRecordingComplete,
  iconSize = 24,
  iconColor = "#007AFF",
  buttonSize = 46,
}) => {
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
  const focused = useIsFocused();
  const [locked, setLocked] = useState(false);
  const gesture = useRef(null);
  const preparing = useRef(false);
  const started = useRef(0);
  const controlSize = Math.max(40, buttonSize);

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
    gesture.current = null;
    setLocked(false);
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

  useEffect(() => {
    if (!focused) cancelRecording();
  }, [focused, cancelRecording]);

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
    if (preparing.current || isRecordingRef.current) return;
    preparing.current = true;
    pauseChatAudio();
    pressActiveRef.current = true;

    try {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) {
        pressActiveRef.current = false;
        showAlert(i18n.t("error"), i18n.t("chatNeedMic"));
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
      if (!pressActiveRef.current) {
        await recorder.stop();
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        return;
      }
      recorder.record();
      started.current = Date.now();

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
      cancelRecording();
      setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
      showAlert(i18n.t("error"), i18n.t("chatRecordError"));
    } finally {
      preparing.current = false;
    }
  };

  const stopRecording = async () => {
    gesture.current = null;
    setLocked(false);
    const elapsedMs = Date.now() - started.current;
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
      const duration = Math.min(MAX_RECORDING_SECONDS, Math.max(1, Math.round(elapsedMs / 1000)));

      elapsedRef.current = 0;
      setRecordingDuration(0);

      if (!uri || elapsedMs < 350) {
        showAlert(i18n.t("chatKind_voice"), i18n.t("chatVoiceHold"));
        return;
      }

      setRecordedUri(uri);
      setRecordedDuration(duration);
      setShowPreview(true);
    } catch {
      showAlert(i18n.t("error"), i18n.t("chatRecordError"));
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
      showAlert(i18n.t("error"), i18n.t("chatRecordError"));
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
                width: controlSize + 18,
                height: controlSize + 18,
                borderRadius: (controlSize + 18) / 2,
                top: -9,
                left: -9,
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
                bottom: controlSize + 8,
              },
            ]}
          >
            <View style={styles.recordDot} />
            <Text numberOfLines={1} style={styles.recordingBadgeText}>
              {formatDuration(recordingDuration)} · {i18n.t(locked ? "chatVoiceStop" : "chatVoiceSlide")}
            </Text>
          </View>
        ) : null}

        <View
          accessible accessibilityRole="button" accessibilityLabel={i18n.t(locked ? "chatVoiceStop" : "chatVoiceHold")}
          onAccessibilityTap={() => {
            if (locked) stopRecording();
            else { setLocked(true); startRecording(); }
          }}
          onStartShouldSetResponder={() => true}
          onResponderGrant={event => {
            if (locked) { stopRecording(); return; }
            const { pageX, pageY } = event.nativeEvent;
            gesture.current = { pageX, pageY };
            startRecording();
          }}
          onResponderMove={event => {
            const start = gesture.current;
            if (!start || !isRecordingRef.current) return;
            const { pageX, pageY } = event.nativeEvent;
            if (pageX < start.pageX - 64) cancelRecording();
            else if (pageY < start.pageY - 55) {
              gesture.current = null;
              setLocked(true);
            }
          }}
          onResponderRelease={() => { if (gesture.current) stopRecording(); }}
          onResponderTerminationRequest={() => false}
          onResponderTerminate={cancelRecording}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={[
            styles.iconButton,
            {
              width: controlSize,
              height: controlSize,
              borderRadius: controlSize / 2,
            },
            isRecording ? styles.iconButtonRecording : null,
          ]}
        >
          <Ionicons
            name={locked ? "stop" : "mic"}
            size={isRecording ? iconSize + 4 : iconSize}
            color={isRecording ? "#FFFFFF" : iconColor}
          />
        </View>
      </View>

      <Modal visible={showPreview} transparent animationType="fade" onRequestClose={handleCancel}>
        <View style={styles.modalOverlay}>
          <View style={styles.previewCard}>
            <Text style={styles.previewTitle}>{i18n.t("chatKind_voice")}</Text>

            <View style={styles.playbackRow}>
              <TouchableOpacity onPress={togglePlayback} style={styles.playButton} activeOpacity={0.85}>
                <Ionicons name={isPlaying ? "pause" : "play"} size={22} color="#0B5FFF" />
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
              <TouchableOpacity style={[styles.actionButton, styles.cancelButton]} onPress={handleCancel}>
                <Ionicons name="close" size={14} color="#1F2937" />
                <Text style={[styles.actionText, styles.cancelText]}>{i18n.t("cancel")}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionButton, styles.sendButton, isSending ? styles.sendButtonDisabled : null]}
                onPress={handleSend}
                disabled={isSending}
              >
                <Ionicons name="arrow-up" size={14} color="#FFFFFF" />
                <Text style={[styles.actionText, styles.sendText]}>{i18n.t("send")}</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.previewHint}>
              {i18n.t("chatVoicePreview")}
            </Text>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  triggerWrap: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  recordingPulse: {
    position: "absolute",
    backgroundColor: "rgba(255, 59, 48, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(255, 59, 48, 0.45)",
  },
  iconButton: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#D7D9E0",
    borderWidth: 1,
    borderColor: "#C5C8D1",
  },
  iconButtonRecording: {
    backgroundColor: "#FF3B30",
    borderColor: "#FF3B30",
    shadowColor: "#FF3B30",
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  recordingBadge: {
    position: "absolute",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    // Wide enough for "Recording 0:00 / 3:00" so the badge does not resize as
    // the counter ticks past each digit boundary.
    minWidth: 168,
    backgroundColor: "rgba(28, 28, 30, 0.92)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    zIndex: 8,
  },
  recordDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#FF453A",
    marginRight: 6,
  },
  recordingBadgeText: {
    fontSize: 12,
    color: "#FFFFFF",
    fontWeight: "700",
    letterSpacing: 0.2,
    flexShrink: 0,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.28)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 18,
  },
  previewCard: {
    width: "100%",
    maxWidth: 342,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E9EDF3",
    paddingHorizontal: 14,
    paddingVertical: 14,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
  },
  previewTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
    textAlign: "center",
    marginBottom: 10,
  },
  playbackRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    borderRadius: 14,
    backgroundColor: "#F8FAFD",
    borderWidth: 1,
    borderColor: "#E5EAF2",
    paddingHorizontal: 9,
    paddingVertical: 9,
  },
  playButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ECF3FF",
  },
  waveContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: 8,
  },
  waveBar: {
    width: 3,
    borderRadius: 2,
  },
  waveBarActive: {
    backgroundColor: "#0A5AF6",
  },
  waveBarInactive: {
    backgroundColor: "#CFD7E4",
  },
  durationText: {
    width: 40,
    textAlign: "right",
    fontSize: 11,
    color: "#5B6778",
    fontWeight: "700",
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },
  actionButton: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  cancelButton: {
    marginRight: 5,
    backgroundColor: "#F4F6FA",
    borderWidth: 1,
    borderColor: "#E4E8EF",
  },
  sendButton: {
    marginLeft: 5,
    backgroundColor: "#0A5AF6",
  },
  sendButtonDisabled: {
    opacity: 0.65,
  },
  actionText: {
    marginLeft: 5,
    fontSize: 13,
    fontWeight: "700",
  },
  cancelText: {
    color: "#1F2937",
  },
  sendText: {
    color: "#FFFFFF",
  },
  previewHint: {
    marginTop: 8,
    textAlign: "center",
    fontSize: 11,
    color: "#7A8699",
  },
});

export default VoiceRecorder;
