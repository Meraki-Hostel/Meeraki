import { sharePct, stars } from '@/lib/feedback';

test('stars renders five characters for a rating', () => {
  expect(stars(0)).toBe('☆☆☆☆☆');
  expect(stars(3)).toBe('★★★☆☆');
  expect(stars(5)).toBe('★★★★★');
  expect(stars(4)).toHaveLength(5);
});

test('stars clamps out-of-range and invalid ratings', () => {
  expect(stars(-2)).toBe('☆☆☆☆☆');
  expect(stars(9)).toBe('★★★★★');
  expect(stars(NaN)).toBe('☆☆☆☆☆');
  expect(stars(3.6)).toBe('★★★★☆');
});

test('sharePct is a whole percentage of the total', () => {
  expect(sharePct(1, 4)).toBe(25);
  expect(sharePct(2, 3)).toBe(67);
  expect(sharePct(5, 5)).toBe(100);
  expect(sharePct(0, 10)).toBe(0);
});

test('sharePct is 0 when there is no total or the count is invalid', () => {
  expect(sharePct(0, 0)).toBe(0);
  expect(sharePct(3, 0)).toBe(0);
  expect(sharePct(-1, 5)).toBe(0);
  expect(sharePct(NaN, 5)).toBe(0);
  expect(sharePct(9, 5)).toBe(100);
});
