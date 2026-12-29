import type { Pricing } from '@/contract/domain';
import { inr } from '@/lib/format';

export const bedCount = (n: number) => `${n.toLocaleString('en-IN')} ${n === 1 ? 'bed' : 'beds'}`;

/** The steps from occupied beds to the amount the API returned. The amount itself always comes from the API. */
export function amountSteps(occupied: number, p: Pricing): [string, number][] {
  const first = Math.min(occupied, p.firstBeds);
  const rest = occupied - first;
  const steps: [string, number][] = [[`${bedCount(first)} × ${inr(p.firstRate)}`, first * p.firstRate]];
  if (rest > 0) steps.push([`${bedCount(rest)} × ${inr(p.nextRate)}`, rest * p.nextRate]);
  return steps;
}
