// A birthday or event day is a calendar value, independent of the device's UTC offset.
const pad = (value) => String(value).padStart(2, "0");

export const localDayString = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export function parseLocalDay(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || "");
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return localDayString(date) === value ? date : null;
}

// Stored event times may use either the native 12-hour or web 24-hour format.
export function timeInputValue(value) {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(String(value || "").trim());
  if (!match) return "";
  const [, h, minutes, meridiem] = match;
  let hour = Number(h);
  if (Number(minutes) > 59 || hour > 23) return "";
  if (meridiem) {
    if (hour < 1 || hour > 12) return "";
    hour = hour % 12 + (meridiem.toUpperCase() === "PM" ? 12 : 0);
  }
  return `${pad(hour)}:${minutes}`;
}
