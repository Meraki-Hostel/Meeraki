import type { TrendFilters, TrendPoint } from '@/contract/interfaces';

/** Month ranges the owner can pick for the dashboard trend chart. */
export const TREND_MONTHS = [3, 6, 12] as const;
export type TrendMonths = (typeof TREND_MONTHS)[number];
export const DEFAULT_TREND_MONTHS: TrendMonths = 6;

/** Filters for analytics.trends. An empty / missing property means all properties (no propertyId sent). */
export function trendFilters(months: number, propertyId?: string | null): TrendFilters {
  return propertyId ? { months, propertyId } : { months };
}

/** Each month range + property combination is cached separately, so changing either one refetches. */
export function trendQueryKey(months: number, propertyId?: string | null): (string | number)[] {
  return ['analytics', 'trends', months, propertyId || 'all'];
}

export function trendTitle(months: number): string {
  return `Collected vs expected · ${months} months`;
}

/** Money added up over the months shown; occupancy is their average. */
export function trendTotals(points: TrendPoint[]) {
  const sum = (k: 'expected' | 'collected' | 'arrears') => points.reduce((a, p) => a + p[k], 0);
  return {
    expected: sum('expected'), collected: sum('collected'), arrears: sum('arrears'),
    occupancyPct: points.length ? Math.round(points.reduce((a, p) => a + p.occupancyPct, 0) / points.length) : 0,
  };
}
