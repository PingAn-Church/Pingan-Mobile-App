const two = n => String(n).padStart(2, "0");

export const localMinute = date =>
  `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())} ${two(date.getHours())}:${two(date.getMinutes())}`;

export function parseMinute(value) {
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(value.replace(" ", "T") + ":00");
  return localMinute(date) === value ? date : null;
}

export function dayWindow(day) {
  if (!day) return {};
  const start = parseMinute(day + " 00:00");
  if (!start) return null;
  const end = new Date(start);
  end.setDate(start.getDate() + 1);
  return { start: start.getTime(), end: end.getTime() };
}
