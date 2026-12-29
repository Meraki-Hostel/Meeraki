// One price for every owner, with every feature included. It is charged on occupied
// beds, added up across all of the owner's properties. No money is collected for it
// yet: the Plan page only shows an estimate.
export const PRICING = {
  firstBeds: 75, // this many beds are charged at firstRate, every bed after them at nextRate
  firstRate: 20,
  nextRate: 10,
  minimum: 499,
  customAbove: 500, // above this many beds the price is agreed with the owner directly
};

/** Monthly amount in rupees, or null when the price has to be agreed directly. */
export function monthlyAmount(occupiedBeds, p = PRICING) {
  if (occupiedBeds > p.customAbove) return null;
  const first = Math.min(occupiedBeds, p.firstBeds);
  return Math.max(p.minimum, first * p.firstRate + (occupiedBeds - first) * p.nextRate);
}
