// Colour tokens the elderly theme changes (Elderly Friendly Theme Standard sheet).
// Only colours that differ from tokens/colors.js are listed; the rest come from
// the standard theme. Text ≥ 4.5:1, borders and icons ≥ 3:1 on every page background.
export const colors = {
  // Brand / actions
  primary: "#005BBB",
  danger: "#C62828",
  success: "#1E7E34",
  badge: "#C62828",

  // Text
  textSecondary: "#595959", // also placeholders
  textDisabled: "#666666",

  // Surfaces and borders
  surfaceSelected: "#E3EEF9",
  surfaceDisabled: "#767676", // disabled button background (white label 4.54:1)
  border: "#767676",
  borderSubtle: "#858585",
  borderSelected: "#005BBB",

  // Navigation bar
  navActive: "#005BBB",
  navInactive: "#595959",

  // Chat
  chat: {
    online: "#1E7E34",
    mention: "#9A4A00",
  },

  // Home quick-action tiles (same hue, darker shade; gifts and email already pass)
  tiles: {
    form: "#00796B",
    website: "#2E7D32",
    youtube: "#C62828",
    consultation: "#AD1457",
    location: "#1565C0",
    phone: "#8A5A00",
  },

  // Courses (learning) dark screens
  learning: {
    textMuted: "#B4B4BC",
    link: "#B3AEFF",
    danger: "#FF6B6B",
    overlay: "rgba(0, 0, 0, 0.6)",
  },
};
