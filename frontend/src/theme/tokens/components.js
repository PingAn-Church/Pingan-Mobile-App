// Values that belong to one component rather than the whole scale.
export const components = {
  card: {
    padding: 16,
    borderWidth: 1,
    accentWidth: 4, // coloured stripe on the left of an "accent" card
  },
  button: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    disabledOpacity: 0.6,
  },
  input: {
    padding: 10,
    borderWidth: 1,
    codeFontSize: 22, // one-time code boxes (Reset Password, Verify)
    codeLetterSpacing: 8,
  },
  link: {
    underline: false, // underline links so they don't rely on colour alone
  },
  selectedRow: {
    borderWidth: 0, // edge around a picked row (colour: colors.borderSelected)
  },
};
