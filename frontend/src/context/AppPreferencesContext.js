import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { UserContext } from "./UserContext";
import { showAlert } from "../utils/showAlert";
import i18n from "../../i18n";

const defaults = {
  showDailyVerse: true,
  autoPlayAnnouncements: true,
  showContinueLearning: true,
  autoPlayVoice: true,
};

const AppPreferencesContext = createContext(null);
export const useAppPreferences = () => useContext(AppPreferencesContext);

async function readPreferences(key) {
  const saved = JSON.parse(await AsyncStorage.getItem(key));
  const values = { ...defaults };
  for (const name of Object.keys(defaults)) {
    if (typeof saved?.[name] === "boolean") values[name] = saved[name];
  }
  return values;
}

export function AppPreferencesProvider({ children }) {
  const { user } = useContext(UserContext);
  const key = "appPreferences:" + (user?.id ?? "guest");
  const [state, setState] = useState(null);
  const writing = useRef(false);

  useEffect(() => {
    let active = true;
    readPreferences(key)
      .catch(() => defaults)
      .then((values) => {
        if (active) setState({ key, values, saving: false });
      });
    return () => { active = false; };
  }, [key]);

  // During a session change, wait for the new account before showing optional content.
  const preferences = state?.key === key ? state.values : null;
  const setPreference = useCallback(async (name, enabled) => {
    if (!preferences || writing.current || preferences[name] === enabled) return;
    writing.current = true;
    const next = { ...preferences, [name]: enabled };
    setState({ key, values: next, saving: true });
    try {
      await AsyncStorage.setItem(key, JSON.stringify(next));
      setState((current) => current?.key === key ? { ...current, saving: false } : current);
    } catch {
      setState((current) => current?.key === key ? { key, values: preferences, saving: false } : current);
      showAlert(i18n.t("error"), i18n.t("savePreferenceFailed"));
    } finally {
      writing.current = false;
    }
  }, [key, preferences]);

  const value = useMemo(() => ({
    preferences, setPreference, saving: !!state?.saving,
  }), [preferences, setPreference, state?.saving]);

  return <AppPreferencesContext.Provider value={value}>{children}</AppPreferencesContext.Provider>;
}
