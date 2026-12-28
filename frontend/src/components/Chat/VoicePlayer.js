import React, { useState, useEffect, useMemo } from "react";
import { View, TouchableOpacity, Text, ActivityIndicator } from "react-native";
import { useAudioPlayer, useAudioPlayerStatus, setAudioModeAsync } from "expo-audio";
import { Ionicons } from "@expo/vector-icons";
import { getConversationDownloadUrl } from "../../service/OSSService";
import { getLocalUri as getCachedMedia } from "../../service/MediaCacheService";
import i18n from "../../../i18n";
import { makeStyles, useTheme } from "../../theme";

// Sizes that are this player's own, not steps on the shared scales.
const PLAY_BUTTON_SIZE = 36;
const PLAY_ICON_SIZE = 17;
const WAVE_BAR_WIDTH = 3;
const TIME_DOT_SIZE = 3; // dot between the current and total time
const TIME_FONT_SIZE = 11; // smaller than the caption size so the times fit under the waveform
const CARD_RADIUS = 16;
const CARD_PADDING_VERTICAL = 2;
const PLAY_BUTTON_GAP = 10; // between the play button and the waveform
const TIME_GAP = 6; // above the time row, and either side of its dot
const WAVE_PADDING_HORIZONTAL = 7;
const WAVE_PADDING_VERTICAL = 6;

const VoicePlayer = ({ audioUrl, duration, conversationId, isMe = false }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const [resolvedAudioUrl, setResolvedAudioUrl] = useState(null);
  const waveformBars = useMemo(() => [4, 8, 12, 16, 10, 6, 9, 14, 18, 13, 8, 5, 10, 15, 12, 7], []);

  // expo-audio is hook-based, so the player can't be created on demand the way
  // Audio.Sound.createAsync was. useAudioPlayer keys on the source, so passing
  // the URL as soon as it resolves swaps the player over and releases the old
  // one — which also covers unmount, so there's no unload effect any more.
  const player = useAudioPlayer(resolvedAudioUrl ? { uri: resolvedAudioUrl } : null);
  const status = useAudioPlayerStatus(player);

  // Resolve the presigned URL for the audio file
  useEffect(() => {
    const resolveUrl = async () => {
      if (!audioUrl) return;
      
      try {
        // If it's an S3 object key, serve from the on-device cache (downloads once
        // on a miss) and fall back to a presigned URL only if it couldn't be cached.
        if (audioUrl.includes("voice_") && conversationId) {
          const fileName = audioUrl.split("/").pop();
          const resolveRemote = () => getConversationDownloadUrl(fileName, conversationId);
          const local = await getCachedMedia(audioUrl, resolveRemote);
          setResolvedAudioUrl(local || (await resolveRemote()));
        } else {
          // If it's already a full URL, use it directly
          setResolvedAudioUrl(audioUrl);
        }
      } catch (error) {
        console.error("Error resolving audio URL:", error);
        setResolvedAudioUrl(audioUrl); // Fallback to original URL
      }
    };

    resolveUrl();
  }, [audioUrl, conversationId]);

  // expo-audio reports seconds, where expo-av reported milliseconds. The
  // `duration` prop is seconds too — it comes off the message record — so the
  // whole component now works in one unit instead of converting at the edges.
  const formatTime = (seconds) => {
    const whole = Math.max(0, Math.floor(seconds));
    const mins = Math.floor(whole / 60);
    const secs = whole % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const isPlaying = status.playing;
  const isLoading = !resolvedAudioUrl || status.isBuffering;

  // Fall back to the prop until the player has loaded enough to report its own
  // duration, so the bubble shows a sensible length before first play.
  const totalSeconds = status.duration > 0 ? status.duration : duration || 0;
  // Once finished the player parks at the end; show it back at zero, matching
  // the old didJustFinish reset.
  const positionSeconds = status.didJustFinish ? 0 : status.currentTime || 0;

  const handlePlayPause = async () => {
    if (!resolvedAudioUrl) {
      console.warn("Audio URL not resolved yet");
      return;
    }

    try {
      if (isPlaying) {
        player.pause();
        return;
      }

      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
        interruptionMode: "duckOthers",
      });

      // Starting from the end should replay rather than sit there finished.
      if (status.didJustFinish || (totalSeconds > 0 && status.currentTime >= totalSeconds - 0.2)) {
        await player.seekTo(0);
      }

      player.play();
    } catch (error) {
      console.error("Error playing sound:", error);
    }
  };

  const progressRatio = totalSeconds > 0 ? Math.min(1, Math.max(0, positionSeconds / totalSeconds)) : 0;
  const activeBars = Math.floor(progressRatio * waveformBars.length);
  const displayDuration = formatTime(totalSeconds);
  const displayPosition = formatTime(positionSeconds);
  // Your own voice messages sit on a blue bubble, everyone else's on grey.
  const voice = colors.chat.voice;
  const palette = isMe
    ? {
        playButtonBg: colors.onPrimary,
        playIcon: voice.accent,
        waveRowBg: voice.waveRowSent,
        waveActive: colors.onPrimary,
        waveInactive: voice.waveInactiveSent,
        currentTime: colors.onPrimary,
        divider: voice.dividerSent,
        totalTime: colors.chat.timestampSent,
      }
    : {
        playButtonBg: voice.accent,
        playIcon: colors.onPrimary,
        waveRowBg: voice.waveRow,
        waveActive: voice.accent,
        waveInactive: voice.waveInactive,
        currentTime: voice.accent,
        divider: voice.divider,
        totalTime: voice.totalTime,
      };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        onPress={handlePlayPause}
        disabled={isLoading}
        style={[styles.playButton, { backgroundColor: palette.playButtonBg }]}
        activeOpacity={0.86}
        accessibilityRole="button"
        accessibilityLabel={i18n.t(isPlaying ? "pauseVoiceMessage" : "playVoiceMessage")}
        accessibilityState={{ disabled: isLoading, busy: isLoading }}
      >
        {isLoading ? (
          <ActivityIndicator size="small" color={palette.playIcon} />
        ) : (
          <Ionicons name={isPlaying ? "pause" : "play"} size={PLAY_ICON_SIZE} color={palette.playIcon} />
        )}
      </TouchableOpacity>

      <View style={styles.waveformContainer}>
        <View style={[styles.waveRow, { backgroundColor: palette.waveRowBg }]}>
          {waveformBars.map((height, index) => (
            <View
              key={`bar-${index}`}
              style={[
                styles.waveBar,
                { height },
                { backgroundColor: index < activeBars ? palette.waveActive : palette.waveInactive },
              ]}
            />
          ))}
        </View>
        <View style={styles.timeRow}>
          <Text style={[styles.currentTimeText, { color: palette.currentTime }]}>{displayPosition}</Text>
          <View style={[styles.timeDividerDot, { backgroundColor: palette.divider }]} />
          <Text style={[styles.totalTimeText, { color: palette.totalTime }]}>{displayDuration}</Text>
        </View>
      </View>
    </View>
  );
};

const useStyles = makeStyles((t) => ({
  container: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    borderRadius: CARD_RADIUS,
    paddingHorizontal: t.spacing.xs,
    paddingVertical: CARD_PADDING_VERTICAL,
  },
  playButton: {
    width: PLAY_BUTTON_SIZE,
    height: PLAY_BUTTON_SIZE,
    borderRadius: PLAY_BUTTON_SIZE / 2,
    marginRight: PLAY_BUTTON_GAP,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: t.colors.chat.voice.accent,
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  waveformContainer: {
    flex: 1,
    justifyContent: "center",
  },
  waveRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: t.radius.card,
    paddingHorizontal: WAVE_PADDING_HORIZONTAL,
    paddingVertical: WAVE_PADDING_VERTICAL,
  },
  waveBar: {
    width: WAVE_BAR_WIDTH,
    borderRadius: t.radius.full,
  },
  timeRow: {
    marginTop: TIME_GAP,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  currentTimeText: {
    fontSize: TIME_FONT_SIZE,
    fontWeight: t.typography.fontWeight.bold,
    letterSpacing: 0.2,
  },
  timeDividerDot: {
    width: TIME_DOT_SIZE,
    height: TIME_DOT_SIZE,
    borderRadius: t.radius.full,
    marginHorizontal: TIME_GAP,
  },
  totalTimeText: {
    fontSize: TIME_FONT_SIZE,
    fontWeight: t.typography.fontWeight.semibold,
    letterSpacing: 0.15,
  },
}));

export default VoicePlayer;
