/** Keep the API's order for all entries except the one opened from a notification. */
export function focusFirst<T>(items: T[], matches: (item: T) => boolean): T[] {
  const index = items.findIndex(matches);
  if (index <= 0) return items;
  return [items[index], ...items.slice(0, index), ...items.slice(index + 1)];
}
