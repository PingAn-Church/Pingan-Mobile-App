import { buildTextVariants } from "../typography";

// Font sizes for the elderly theme (Elderly Friendly Theme Standard sheet).
// Same names as the standard sizes: body text 18, nothing below 16.
export const fontSize = {
  xs: 16,
  sm: 16,
  md: 18,
  lg: 20,
  xl: 24,
  "2xl": 28,
};

// Elderly theme text styles: the same roles, built from the sizes above.
export const textVariants = buildTextVariants(fontSize);
