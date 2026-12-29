// Occupied beds on the 1st of each month, saved once per organization. The price for
// a month depends on this count, and it cannot be worked out later because beds change
// whenever a resident moves in or out. Nothing is charged from these rows yet.
import { prisma } from "../../config/prisma.js";
import { currentPeriod, todayISO, iso } from "../../utils/money.js";
import { isDemoEmail } from "../../utils/demoAccounts.js";
import { PRICING, monthlyAmount } from "./pricing.js";

/** Occupied and total beds in each of the organization's properties, by name. */
export async function bedsByProperty(orgId, db = prisma) {
  const [properties, groups] = await Promise.all([
    db.property.findMany({ where: { orgId }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.bed.groupBy({ by: ["propertyId", "status"], where: { property: { orgId } }, _count: true }),
  ]);
  return properties.map((p) => {
    const mine = groups.filter((g) => g.propertyId === p.id);
    return {
      id: p.id, name: p.name,
      occupiedBeds: mine.find((g) => g.status === "occupied")?._count ?? 0,
      totalBeds: mine.reduce((sum, g) => sum + g._count, 0),
    };
  });
}

/**
 * Why a month is or isn't charged. Demo organizations (every owner on a demo or `.test`
 * address) and ones the team marked exempt are never charged; a free period covers every
 * month that starts on or before `freeUntil`.
 */
export function billingStatus(org, period, amount) {
  const owners = org.users ?? [];
  if (org.billingExempt || (owners.length > 0 && owners.every((u) => isDemoEmail(u.email)))) return "exempt";
  if (org.freeUntil && `${period}-01` <= iso(org.freeUntil)) return "free";
  return amount === null ? "custom" : "due";
}

/**
 * Saves this month's count for every organization that doesn't have one yet. Runs
 * daily, so a 1st missed through downtime is saved on the next run, with the day it
 * was really counted. A month already saved is never changed, and a past month is
 * never filled in afterwards. Left out: organizations that joined during this month
 * (their first count is next month) and offboarded ones (no active user left).
 */
export async function saveMonthlyBedCounts(now = new Date()) {
  const period = currentPeriod(now);
  const countedOn = new Date(`${todayISO(now)}T00:00:00.000Z`);
  const orgs = await prisma.organization.findMany({
    where: { bedCounts: { none: { period } }, users: { some: { disabledAt: null } } },
    select: {
      id: true, createdAt: true, billingExempt: true, freeUntil: true,
      users: { where: { role: "owner", disabledAt: null }, select: { email: true } },
    },
  });
  let saved = 0;
  for (const org of orgs) {
    if (todayISO(org.createdAt) >= `${period}-01`) continue;
    const properties = (await bedsByProperty(org.id)).map(({ id, name, occupiedBeds }) => ({ id, name, occupiedBeds }));
    const occupiedBeds = properties.reduce((sum, p) => sum + p.occupiedBeds, 0);
    const amount = monthlyAmount(occupiedBeds);
    try {
      await prisma.monthlyBedCount.create({
        data: { orgId: org.id, period, countedOn, occupiedBeds, properties, pricing: { ...PRICING }, amount, status: billingStatus(org, period, amount) },
      });
      saved++;
    } catch (err) {
      if (err?.code !== "P2002") throw err; // another run saved it first: keep that row
    }
  }
  return { period, saved };
}

/** The organization's saved months, newest first. */
export async function pastMonths(orgId, limit = 12) {
  const rows = await prisma.monthlyBedCount.findMany({ where: { orgId }, orderBy: { period: "desc" }, take: limit });
  return rows.map((r) => ({
    period: r.period, countedOn: iso(r.countedOn), occupiedBeds: r.occupiedBeds,
    properties: r.properties, pricing: r.pricing, amount: r.amount, status: r.status,
  }));
}
