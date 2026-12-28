// Colour tokens for the standard theme.
// Names describe what a colour is FOR, not what it looks like, so a value can
// change later without renaming anything that uses it.
export const colors = {
  // Brand / actions
  primary: "#007AFF",
  onPrimary: "#FFFFFF", // text and icons drawn on top of `primary`
  danger: "#FF3B30",
  neutral: "#808080", // less important action next to a primary one (Cancel, Back)
  success: "#28A745",
  badge: "#EF4444", // unread / notification count bubbles

  // Text
  textPrimary: "#000000", // headings, titles and the main line of a list row
  textBody: "#333333", // paragraphs
  textSecondary: "#666666", // dates, captions, empty states, status notes, low-emphasis icons (5.7:1 on white)
  textDisabled: "#8A8A8A",

  // Surfaces
  background: "#FFFFFF",
  backgroundMuted: "#F1F5F9", // screens with white panels (Chats, Settings)
  surface: "#FFFFFF",
  surfaceSubtle: "#F8F9FA", // light panel set apart from its surroundings: bottom bars, composers, subtle cards, profile rows
  surfaceMuted: "#F0F0F0", // grey band, chip or track: segmented tab track, chat editing / blocked banners, empty part of a progress bar or slider rail
  surfaceControlMuted: "#E7E7EA", // grey fill of a low-emphasis icon button (web details close ✕, chat attach 📎)
  surfaceSelected: "#F0F8FF", // highlighted row: picked in a pick list, or the chat that's open
  surfaceDisabled: "#C4C8D0", // background of a disabled button (chat send button with nothing to send)
  surfaceTinted: "#F2F7FF", // pale brand blue behind blue text or icons (secondary buttons, badges)
  inputFilled: "#F1F5F9", // background of filled inputs (search boxes, thread title/content)
  border: "#CCCCCC", // input fields
  borderSubtle: "#E5E7EB", // dividers between rows, panel and bar edges, card outlines
  borderTinted: "#CFE2FF", // pale blue edge: surfaceTinted elements (cover buttons), your own chat photos
  borderSelected: "transparent", // edge of a picked row in a pick list (width: components.selectedRow.borderWidth)
  placeholder: "#EEEEEE", // image loading background
  media: "#000000", // video player background
  overlay: "rgba(0, 0, 0, 0.6)", // buttons drawn on top of photos
  overlayBorder: "rgba(255, 255, 255, 0.3)", // pale edge of something drawn on a photo or a coloured bubble

  // Navigation bar (kept as today until the tab colour is signed off)
  navActive: "blue",
  navInactive: "gray",

  // Chat
  chat: {
    online: "#10B981", // presence dot, group online count
    mention: "#F97316", // "[@]" marker when you were mentioned, @names in messages
    timestampSent: "rgba(255,255,255,0.82)", // time and status in your own (primary) bubble: softer than the message text
    mentionInSent: "#FFE8C7", // @name inside your own (primary) bubble: pale so it reads on blue
    topicsAvatar: "#0F766E", // Topics & Threads row
    assistantBadge: "#E7E3FF", // background of the "AI" tag beside the assistant's name
    assistantBadgeText: "#5B4BD6", // text of the "AI" tag
    bubbleReceived: "#E9E9EB", // other people's message bubbles (yours use primary)
    dateChip: "#E9E9EB", // date label between days of messages: a grey chip on the grey chat background
    composerInput: "#E7E7EA", // the message box in the chat composer: a filled input on the grey composer bar
    voiceCardSent: "rgba(255,255,255,0.14)", // faint panel behind the voice player in your own (primary) bubble
    translationDivider: "rgba(0,0,0,0.1)", // line above a translation inside a bubble: a darker tint of either bubble
    // Voice recorder: mic button, "Recording" badge and the preview pop-up (components/Chat/VoiceRecorder).
    // The recording state itself uses `danger`.
    recorder: {
      micButton: "#D7D9E0", // grey mic button when not recording
      micButtonBorder: "#C5C8D1",
      pulse: "rgba(255, 59, 48, 0.16)", // pale red ring around the mic while recording
      pulseBorder: "rgba(255, 59, 48, 0.45)",
      badge: "rgba(28, 28, 30, 0.92)", // dark "Recording 0:05 / 3:00" pill
      badgeBorder: "rgba(255,255,255,0.2)",
      recordDot: "#FF453A", // red dot in that pill
      backdrop: "rgba(15, 23, 42, 0.28)", // dim behind the preview
      previewBorder: "#E9EDF3",
      ink: "#0F172A", // preview title, and its card shadow
      playbackPanel: "#F8FAFD", // panel holding play button, waveform and length
      playbackPanelBorder: "#E5EAF2",
      playButton: "#ECF3FF",
      playIcon: "#0B5FFF",
      accent: "#0A5AF6", // played bars and the Send button
      waveInactive: "#CFD7E4",
      duration: "#5B6778",
      cancelButton: "#F4F6FA",
      cancelButtonBorder: "#E4E8EF",
      cancelText: "#1F2937",
      hint: "#7A8699", // "Tap play to preview"
    },
    // Voice message player (components/Chat/VoicePlayer)
    voice: {
      accent: "#0A84FF", // play button, played part of the waveform and current time (other people's messages); play icon in your own
      waveRow: "rgba(15, 23, 42, 0.06)", // panel behind the waveform, other people's messages
      waveInactive: "rgba(15, 23, 42, 0.2)", // not-yet-played bars, other people's messages
      divider: "rgba(15, 23, 42, 0.25)", // dot between the two times, other people's messages
      totalTime: "rgba(15, 23, 42, 0.56)", // total length, other people's messages
      waveRowSent: "rgba(255, 255, 255, 0.22)", // the same four on your own (primary) bubble
      waveInactiveSent: "rgba(255, 255, 255, 0.5)",
      dividerSent: "rgba(255, 255, 255, 0.58)",
    },
  },

  // Full-screen chat photo viewer (components/Chat/ImageViewer)
  photoViewer: {
    backdrop: "rgba(0, 0, 0, 0.94)", // behind the photo
    actionBar: "rgba(0, 0, 0, 0.55)", // Save / Forward / Delete bar along the bottom
    button: "rgba(255, 255, 255, 0.18)", // round close and reset-zoom buttons
    danger: "#FF6B6B", // destructive action (Delete): a lighter red that reads on black
  },

  // Add participants to a group (components/Chat/AddParticipantsModal)
  participantPicker: {
    divider: "#DDDDDD", // search box outline and lines between rows
    placeholder: "#999999", // search box placeholder
    selected: "#D0E7FF", // a picked person's row
    hint: "#8E8E93", // "adds the assistant" note under its name
    empty: "#9CA3AF", // "No users found"
  },

  // Role badges on a member's profile
  roles: {
    verified: "#10B981",
    admin: "#3B82F6",
    instructor: "#8B5CF6",
  },

  // Threads
  thread: {
    following: "#F59E0B", // bell when you follow a topic
    notFollowing: "#9CA3AF", // bell when you don't
  },

  // Storage settings
  storage: {
    notice: "#FFF6DA", // background of the web-only "caching is mobile-only" notice
    noticeText: "#8A6D00", // its text
    clearBorder: "#F0C0C0", // pale red outline of the Clear Cache button
  },

  // Spiritual gifts
  gifts: {
    accent: "#176B55", // spinners, buttons and links, active page dot, picked answer border, filled part of progress and score bars, score values
    tileText: "#24483C", // gift names on the discovery tiles and results podium cards
    tileBorder: "#D9E5DF", // pale green outline of a discovery tile or podium card
    pageDot: "#C9D2D0", // inactive page dot under the gift grid
    backdrop: "rgba(15, 23, 42, 0.48)", // dim behind the gift explanation and tie-break dialogs
    barTrack: "#DDE4E1", // empty part of the assessment progress bar and the result score bars
    optionBorder: "#C9D8D2", // outline of an answer tile
    optionSelected: "#E7F2EE", // background of the picked answer
    optionSelectedText: "#155B49", // label of the picked answer
    secondaryButtonBorder: "#C9D8D2", // outline of the white Retake / Back to Home buttons
    rankFirst: "#D5A11E", // gold rank badge on the results podium
    rankSecond: "#8C98A4", // silver rank badge
    rankThird: "#B97845", // bronze rank badge
  },

  // Home quick-action tiles
  tiles: {
    form: "#009688",
    gifts: "#2A8068",
    website: "#4CAF50",
    youtube: "#F44336",
    consultation: "#E91E63",
    location: "#2196F3",
    phone: "#FFC107",
    email: "#673AB7",
  },

  // Courses (learning) screens keep their own dark look. Same values as
  // src/learning/constants/Colors.ts, which the instructor screens still use.
  learning: {
    background: "#2F2F37", // screen background
    surface: "#2F2F37", // cards, chips, inputs on the list screens
    surfaceAccent: "#3A339F", // highlighted cards
    input: "#3E3E47", // text inputs
    placeholder: "#2E2E2E", // image loading background
    accent: "#564BEB", // buttons, active chips, links
    link: "#564BEB", // purple used as TEXT or an icon (links, 证书/成就/目标); accent stays the button background
    onAccent: "#FFFFFF", // text and icons on `accent`
    text: "#FFFFFF",
    textSecondary: "#D4D4D4",
    textMuted: "#636363",
    star: "#FFD700",
    success: "#49AC33",
    danger: "#ED1B1B",
    info: "#3B82F6",
    streak: "#FF6B35",
    progressTrack: "#D1D5DB",
    progressFill: "#4F46E5",
    media: "#000000", // video player background
    overlay: "rgba(0, 0, 0, 0.4)", // buttons drawn on top of images
  },
};
