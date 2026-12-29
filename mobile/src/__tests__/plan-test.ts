import { amountSteps, bedCount } from '@/lib/plan';

const p = { firstBeds: 75, firstRate: 20, nextRate: 10, minimum: 499, customAbove: 500 };

test('the steps show each rate only for the beds it applies to', () => {
  expect(amountSteps(75, p)).toEqual([['75 beds × ₹20', 1500]]);
  expect(amountSteps(76, p)).toEqual([['75 beds × ₹20', 1500], ['1 bed × ₹10', 10]]);
  expect(amountSteps(0, p)).toEqual([['0 beds × ₹20', 0]]);
  expect(bedCount(1)).toBe('1 bed');
});
