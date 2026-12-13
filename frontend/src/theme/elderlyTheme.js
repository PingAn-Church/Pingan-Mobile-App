import { standardTheme } from "./standardTheme";
import { deepMerge } from "./deepMerge";
import { colors } from "./tokens/elderly/colors";
import { fontSize, textVariants } from "./tokens/elderly/typography";
import { spacing } from "./tokens/elderly/spacing";
import { sizes } from "./tokens/elderly/sizes";
import { components } from "./tokens/elderly/components";
import { behaviour } from "./tokens/elderly/behaviour";

// The elderly-friendly theme: the standard theme with the tokens from
// tokens/elderly/ swapped in. Anything those files don't list is the same as
// the standard theme.
export const elderlyTheme = deepMerge(standardTheme, {
  name: "elderly",
  colors,
  typography: { fontSize },
  textVariants,
  spacing,
  sizes,
  components,
  behaviour,
});
