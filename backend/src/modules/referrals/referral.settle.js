import { prisma } from "../../config/prisma.js";
import { iso, todayISO, withBalance } from "../../utils/money.js";
import { balanceOf, ledgerRows } from "../../utils/ledger.js";
import { logActivity, notifyStudentUsers } from "../../utils/sideEffects.js";
import { LIVING, knownNumber } from "./referral.service.js";

const inr = (n) => `₹${Number(n).toLocaleString("en-IN")}`;
const monthName = (period) => new Date(`${period}-01T00:00:00Z`).toLocaleString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
/** An online payment for the old amount may be on its way: leave that charge alone for now. */
const CHECKOUT_MS = 30 * 60 * 1000;

/** The friend's first rent is paid in full, with real money that was not returned. */
async function firstRentPaid(friendId) {
  const first = await prisma.rentCharge.findFirst({ where: { studentId: friendId, kind: "rent" }, orderBy: [{ period: "asc" }, { createdAt: "asc" }] });
  if (!first || first.amount <= 0) return false;
  const { paid, balance } = withBalance(first, await ledgerRows(prisma, { chargeId: first.id }), todayISO());
  return balance === 0 && paid > 0;
}

/** Gives the reward for one enquiry if it is due. The unique keys make a second run do nothing. */
async function release(e) {
  const friend = e.student;
  // The friend must be new to the hostel: admitted after asking, and never here before.
  if (friend.id === e.referrerId || friend.createdAt < e.createdAt) return 0;
  if (await knownNumber(prisma, e.property.orgId, friend.phone, friend.id)) return 0;
  if (!(await firstRentPaid(friend.id))) return 0;
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.referralReward.createMany({
      data: [{ enquiryId: e.id, referrerId: e.referrerId, friendId: friend.id, propertyId: e.propertyId, amount: e.rewardAmount, left: e.rewardAmount }],
      skipDuplicates: true,
    });
    if (!count) return 0;
    await logActivity(tx, null, "System", "payment", `Referral reward of ${inr(e.rewardAmount)} for ${e.referrer.name}: ${friend.name} moved in and paid the first rent`, e.propertyId, `/manager/students/${e.referrerId}`);
    await notifyStudentUsers(tx, e.referrerId, "You earned a referral reward", `A friend you referred has moved in and paid the first rent. ${inr(e.rewardAmount)} will be taken off your rent.`, "payment", "/student/refer");
    return 1;
  });
}

/** Takes what is left of one reward off the resident's oldest unpaid rent. */
async function apply(rewardId) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "ReferralReward" WHERE "id" = ${rewardId} FOR UPDATE`;
    const reward = await tx.referralReward.findUnique({ where: { id: rewardId } });
    if (!reward) return 0; // cancelled by the owner a moment ago
    let { left } = reward;
    const rents = await tx.rentCharge.findMany({
      where: { studentId: reward.referrerId, propertyId: reward.propertyId, kind: "rent", payments: { none: { status: "pending", createdAt: { gt: new Date(Date.now() - CHECKOUT_MS) } } } },
      orderBy: [{ period: "asc" }], select: { id: true },
    });
    for (const { id } of rents) {
      if (left <= 0) break;
      // Same lock as every payment on this charge, so the balance can't change underneath.
      await tx.$queryRaw`SELECT "id" FROM "RentCharge" WHERE "id" = ${id} FOR UPDATE`;
      const charge = await tx.rentCharge.findUnique({ where: { id } });
      const amount = Math.min(left, await balanceOf(tx, charge));
      if (amount <= 0) continue;
      await tx.chargeCredit.create({ data: { chargeId: id, studentId: reward.referrerId, amount, reason: "Referral reward", rewardId } });
      await tx.rentCharge.update({ where: { id }, data: { credit: { increment: amount } } });
      left -= amount;
      const st = await tx.studentProfile.findUnique({ where: { id: reward.referrerId }, select: { name: true } });
      await logActivity(tx, null, "System", "payment", `${inr(amount)} referral reward taken off ${st.name}'s rent for ${monthName(charge.period)}`, reward.propertyId, `/manager/students/${reward.referrerId}`);
      await notifyStudentUsers(tx, reward.referrerId, "Referral reward used", `${inr(amount)} was taken off your rent for ${monthName(charge.period)}, due ${iso(charge.dueDate)}.`, "payment", "/student/rent");
    }
    const used = reward.left - left;
    if (used) await tx.referralReward.update({ where: { id: rewardId }, data: { left } });
    return used;
  });
}

/**
 * Takes a reward back: the part already used is due again on the same rent, and the
 * rest is dropped. Runs inside the caller's transaction, with the locks in the same
 * order as `apply`. Returns the amounts, or null when there is no reward.
 */
export async function takeBack(tx, enquiryId) {
  await tx.$queryRaw`SELECT "id" FROM "ReferralReward" WHERE "enquiryId" = ${enquiryId} FOR UPDATE`;
  const reward = await tx.referralReward.findUnique({ where: { enquiryId }, include: { credits: { orderBy: { chargeId: "asc" } } } });
  if (!reward) return null;
  for (const c of reward.credits) {
    await tx.$queryRaw`SELECT "id" FROM "RentCharge" WHERE "id" = ${c.chargeId} FOR UPDATE`;
    await tx.rentCharge.update({ where: { id: c.chargeId }, data: { credit: { decrement: c.amount } } });
    await tx.chargeCredit.delete({ where: { id: c.id } });
  }
  await tx.referralReward.delete({ where: { id: reward.id } });
  const dueAgain = reward.credits.reduce((a, c) => a + c.amount, 0);
  await notifyStudentUsers(tx, reward.referrerId, "Referral reward cancelled",
    `The hostel cancelled a reward of ${inr(reward.amount)}.${dueAgain ? ` ${inr(dueAgain)} already taken off your rent is due again.` : ""} Ask the hostel office if you have a question.`, "payment", "/student/rent");
  return { referrerId: reward.referrerId, amount: reward.amount, dueAgain };
}

/**
 * Gives rewards that are due and takes waiting ones off rent. Runs after a payment
 * (for that friend) and whenever rent is raised, which includes the daily job, so a
 * payment recorded by any other route is picked up within a day.
 */
export async function settleReferrals({ friendId, orgId, propertyId } = {}) {
  const place = { ...(propertyId && { propertyId }), ...(orgId && { property: { orgId } }) };
  const due = await prisma.enquiry.findMany({
    where: {
      ...place, status: "moved_in", referrerId: { not: null }, rewardAmount: { gt: 0 }, reward: null,
      referrer: { status: { in: LIVING } },
      student: { status: { in: LIVING }, broughtBy: null, ...(friendId && { id: friendId }) },
    },
    include: { student: true, referrer: { select: { name: true } }, property: { select: { orgId: true } } },
  });
  let given = 0;
  for (const e of due) given += await release(e);
  if (friendId && !given) return { given, credited: 0 };

  const waiting = await prisma.referralReward.findMany({
    where: { ...place, left: { gt: 0 }, referrer: { status: { in: LIVING } }, ...(friendId && { friendId }) }, orderBy: { createdAt: "asc" }, select: { id: true },
  });
  let credited = 0;
  for (const r of waiting) credited += await apply(r.id);
  return { given, credited };
}

/** For callers whose own work is already saved: a problem here must not look like a failed payment. */
export async function settleReferralsQuietly(filter) {
  try { return await settleReferrals(filter); }
  catch (err) { console.error("settling referrals failed:", err.message); return null; }
}
