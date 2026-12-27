import { randomInt } from "node:crypto";
import { prisma } from "../../config/prisma.js";
import { requireRole } from "../../utils/scope.js";
import { pageUrl } from "../hostel-pages/hostel-pages.service.js";
import { iso } from "../../utils/money.js";
import { normalizePhone } from "../../utils/validators.js";

/** Residents who can refer, and be rewarded: living in the hostel now. */
export const LIVING = ["active", "notice"];

// No 0/O or 1/I/L, so a code can be read out over the phone.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const newCode = () => Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

/**
 * Who referred this new enquiry, and the reward promised. Null when the code is
 * unknown, referrals are off, the resident is asking for themselves, or the number
 * already belongs to somebody who has lived in one of this owner's hostels.
 */
export async function referralFor(tx, propertyId, code, phone) {
  const referrer = await tx.studentProfile.findUnique({ where: { referralCode: code.trim().toUpperCase() } });
  if (!referrer || referrer.propertyId !== propertyId || !LIVING.includes(referrer.status)) return null;
  const page = await tx.hostelPage.findUnique({ where: { propertyId }, include: { property: { select: { orgId: true } } } });
  if (!page?.referralReward) return null;
  if ([referrer.phone, referrer.guardianPhone, referrer.emergencyPhone].some((p) => normalizePhone(p) === phone)) return null;
  if (await knownNumber(tx, page.property.orgId, phone)) return null;
  return { referrerId: referrer.id, rewardAmount: page.referralReward };
}

/** Did a resident with this number exist in the organization, now or before (apart from `exceptId`)? */
export async function knownNumber(tx, orgId, phone, exceptId = "") {
  const digits = normalizePhone(phone);
  if (!digits) return false;
  const [row] = await tx.$queryRaw`
    SELECT s."id" FROM "StudentProfile" s JOIN "Property" p ON p."id" = s."propertyId"
    WHERE p."orgId" = ${orgId} AND s."id" <> ${exceptId}
      AND right(regexp_replace(s."phone", '[^0-9]', '', 'g'), 10) = ${digits} LIMIT 1`;
  return Boolean(row);
}

/** The resident's own link and how their referrals are doing. Friends are never named here. */
export async function mine(auth) {
  requireRole(auth, "student");
  const s = await prisma.studentProfile.findUnique({
    where: { id: auth.studentId },
    include: {
      property: { select: { name: true, status: true, hostelPage: true } },
      referred: { orderBy: { createdAt: "desc" }, include: { reward: { select: { amount: true } } } },
      rewards: { select: { amount: true, left: true } },
    },
  });
  const page = s.property.hostelPage;
  const active = Boolean(page?.published && page.referralReward && s.property.status === "active" && LIVING.includes(s.status));
  let code = s.referralCode;
  if (active && !code) {
    // Two tabs opening at once keep one code.
    await prisma.studentProfile.updateMany({ where: { id: s.id, referralCode: null }, data: { referralCode: newCode() } });
    code = (await prisma.studentProfile.findUnique({ where: { id: s.id }, select: { referralCode: true } })).referralCode;
  }
  const total = (k) => s.rewards.reduce((a, r) => a + r[k], 0);
  return {
    active, hostelName: s.property.name, reward: active ? page.referralReward : 0,
    link: active ? `${pageUrl(page.slug)}?ref=${code}` : undefined,
    earned: total("amount"), left: total("left"),
    friends: s.referred.map((e) => ({ askedOn: iso(e.receivedOn), status: e.status, reward: e.rewardAmount ?? 0, rewardGiven: Boolean(e.reward) })),
  };
}
