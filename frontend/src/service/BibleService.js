import axios from "axios";
import { apiUrl } from "./apiConfig";

// The device's own calendar date, not UTC: "today's verse" should change at the
// reader's midnight. toISOString() would give the UTC date, which is still
// yesterday until 8am in Singapore.
const localDateString = () => {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

// One verse per date and language, so the home page can ask on every focus
// without a request each time. Keyed by date, so it rolls over on its own.
const cache = new Map();

/**
 * Verse of the day: { date, reference, text, translation }. Public endpoint,
 * so guests get it too. Throws on failure; the home page then shows no card.
 */
export const getDailyVerse = async (language) => {
  const lang = language === "en" ? "en" : "zh";
  const date = localDateString();
  const key = `${date}|${lang}`;
  if (cache.has(key)) return cache.get(key);

  const response = await axios.get(apiUrl(`/api/bible/daily-verse`), {
    params: { date, lang },
  });
  cache.clear(); // yesterday's entries are never asked for again
  cache.set(key, response.data);
  return response.data;
};
