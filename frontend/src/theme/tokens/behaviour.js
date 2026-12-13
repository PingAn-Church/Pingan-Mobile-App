// How components behave, not how they look. Components read these instead of
// checking which theme is on. Standard values are what the app does today.
export const behaviour = {
  carouselAutoAdvance: true, // Home announcements slide on their own (false: ‹ › buttons only)
  reduceMotion: false, // turn off non-essential animation
  voiceRecord: "hold", // "hold": press and hold to record · "tap": tap to start, tap to stop
  passwordReveal: "hold", // "hold": press and hold to show · "tap": tap to show / hide
  messageActions: "longPress", // "longPress": hidden menu · "button": visible ⋯ button on each message
  swipeAlternatives: false, // show Refresh and ‹ › buttons next to swipe gestures
  iconLabels: false, // show a short text label next to icon-only buttons
};
