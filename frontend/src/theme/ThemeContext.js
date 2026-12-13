import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { standardTheme } from "./standardTheme";
import { elderlyTheme } from "./elderlyTheme";

const THEMES = { standard: standardTheme, elderly: elderlyTheme };
const STORAGE_KEY = "appTheme";

// Same pattern as LanguageContext: one provider near the top of the app, and
// any component reads the current theme with useTheme(). The choice is saved
// on the device so it is kept after a restart.
const ThemeContext = createContext(standardTheme);
const ThemeSettingsContext = createContext({ themeName: "standard", setThemeName: () => {} });

export function ThemeProvider({ children }) {
  const [themeName, setThemeNameState] = useState("standard");

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (saved && THEMES[saved]) setThemeNameState(saved);
      })
      .catch(() => {}); // unreadable storage: stay on the standard theme
  }, []);

  const setThemeName = useCallback((name) => {
    if (!THEMES[name]) return;
    setThemeNameState(name);
    AsyncStorage.setItem(STORAGE_KEY, name).catch(() => {});
  }, []);

  const settings = useMemo(() => ({ themeName, setThemeName }), [themeName, setThemeName]);

  return (
    <ThemeSettingsContext.Provider value={settings}>
      <ThemeContext.Provider value={THEMES[themeName]}>{children}</ThemeContext.Provider>
    </ThemeSettingsContext.Provider>
  );
}

// The current theme object (colours, sizes, …).
export function useTheme() {
  return useContext(ThemeContext);
}

// Which theme is on, and a function to change it: setThemeName("elderly").
export function useThemeSettings() {
  return useContext(ThemeSettingsContext);
}
