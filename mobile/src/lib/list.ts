/** True when every word typed appears somewhere in the given fields. An empty search matches everything. */
export function matchesText(search: string, ...fields: (string | number | null | undefined)[]): boolean {
  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const text = fields.filter((f) => f !== null && f !== undefined).join(' ').toLowerCase();
  return words.every((w) => text.includes(w));
}

/** The current month and the ones before it, newest first, as YYYY-MM. */
export function recentPeriods(count: number, today: string): string[] {
  const index = Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1;
  return Array.from({ length: count }, (_, i) => {
    const m = index - i;
    return `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}`;
  });
}
