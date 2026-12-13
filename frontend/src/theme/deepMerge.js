const isPlainObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

// Returns a copy of `base` with the values in `overrides` swapped in, at any
// depth. Keys not in `overrides` keep the base value.
//
// Every override key must already exist in `base`, so a typo (e.g. "boder")
// fails at load instead of quietly adding a token nothing reads, and every
// theme keeps the same keys as the standard theme.
export function deepMerge(base, overrides, path = "theme") {
  const result = { ...base };
  for (const key of Object.keys(overrides)) {
    if (!(key in base)) {
      throw new Error(`${path}.${key} does not exist in the standard theme`);
    }
    const baseValue = base[key];
    const overrideValue = overrides[key];
    result[key] =
      isPlainObject(baseValue) && isPlainObject(overrideValue)
        ? deepMerge(baseValue, overrideValue, `${path}.${key}`)
        : overrideValue;
  }
  return result;
}
