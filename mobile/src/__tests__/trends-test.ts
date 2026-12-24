import { DEFAULT_TREND_MONTHS, TREND_MONTHS, trendFilters, trendQueryKey, trendTitle } from '@/lib/trends';

test('offers 3, 6 and 12 months, defaulting to 6', () => {
  expect([...TREND_MONTHS]).toEqual([3, 6, 12]);
  expect(DEFAULT_TREND_MONTHS).toBe(6);
});

test('sends propertyId only when a property is chosen', () => {
  expect(trendFilters(6)).toEqual({ months: 6 });
  expect(trendFilters(12, '')).toEqual({ months: 12 });
  expect(trendFilters(3, null)).toEqual({ months: 3 });
  expect(trendFilters(3, 'p1')).toEqual({ months: 3, propertyId: 'p1' });
  expect('propertyId' in trendFilters(6, '')).toBe(false);
});

test('each months / property combination has its own query key', () => {
  expect(trendQueryKey(6)).toEqual(['analytics', 'trends', 6, 'all']);
  expect(trendQueryKey(6, '')).toEqual(['analytics', 'trends', 6, 'all']);
  expect(trendQueryKey(12, 'p1')).toEqual(['analytics', 'trends', 12, 'p1']);
  expect(trendQueryKey(3, 'p1')).not.toEqual(trendQueryKey(12, 'p1'));
  expect(trendQueryKey(6, 'p1')).not.toEqual(trendQueryKey(6, 'p2'));
});

test('title names the selected range', () => {
  expect(trendTitle(3)).toBe('Collected vs expected · 3 months');
  expect(trendTitle(12)).toBe('Collected vs expected · 12 months');
});
