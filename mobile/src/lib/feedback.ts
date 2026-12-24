/** "★★★☆☆" for a 0–5 rating; anything outside the range (or not a number) is clamped. */
export function stars(rating: number): string {
  const n = Number.isFinite(rating) ? Math.min(5, Math.max(0, Math.round(rating))) : 0;
  return '★'.repeat(n) + '☆'.repeat(5 - n);
}

/** Share of `total` that `count` is, as a whole 0–100 percentage for a bar. 0 when there is nothing to divide. */
export function sharePct(count: number, total: number): number {
  if (!(total > 0) || !Number.isFinite(count) || count <= 0) return 0;
  return Math.min(100, Math.round((count / total) * 100));
}
