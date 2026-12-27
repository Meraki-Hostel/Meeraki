import { prisma } from "../../config/prisma.js";
import { env } from "../../config/env.js";
import { conflict, forbidden, notConfigured, notFound } from "../../utils/ApiError.js";
import { assertPropertyAccess, requireRole } from "../../utils/scope.js";
import { iso, todayISO } from "../../utils/money.js";
import { logActivity, notifyStudentUsers, notifyUsers } from "../../utils/sideEffects.js";
import { reviewsOf } from "./review.view.js";

const DAY = 864e5;
/** Long enough to know the hostel before being asked. */
const INVITE_AFTER_DAYS = 30;
const requireEnabled = () => { if (!env.reviews.enabled) throw notConfigured("Reviews are not available yet."); };

// ── Residents ────────────────────────────────────────────────────────────────
async function writer(auth) {
  requireRole(auth, "student");
  const s = await prisma.studentProfile.findUnique({ where: { id: auth.studentId }, include: { review: true, property: { include: { hostelPage: true } } } });
  const page = s.property.hostelPage;
  // Someone still waiting for a bed, or who joins next week, has not stayed here yet.
  const stayed = !s.closedAt && s.status !== "pending" && iso(s.joinedOn) <= todayISO();
  return { s, stayed, open: Boolean(env.reviews.enabled && page?.published && page.reviewsOn) };
}
const own = (r) => (r ? {
  rating: r.rating, comment: r.comment, createdAt: r.createdAt.toISOString(), reply: r.reply ?? undefined, removedWhy: r.removedAt ? r.removedWhy ?? "" : undefined,
} : undefined);

/** `available` is false while the hostel has no reviews on its page; an existing review can still be deleted. */
export async function mine(auth) {
  const { s, stayed, open } = await writer(auth);
  return { available: open && stayed, hostelName: s.property.name, review: own(s.review) };
}

/** Writes the resident's one review, or changes it. Public at once: nobody approves it first. */
export async function save(auth, { rating, comment }) {
  requireEnabled();
  const { s, stayed, open } = await writer(auth);
  if (!open) throw conflict("This hostel does not show reviews right now.");
  if (!stayed) throw forbidden("Only people who live or have lived here can write a review.");
  if (s.review?.removedAt) throw conflict("Your review was removed after a report, so it can't be changed.");
  const review = await prisma.$transaction(async (tx) => {
    const row = await tx.review.upsert({
      where: { studentId: s.id },
      create: { studentId: s.id, propertyId: s.propertyId, rating, comment },
      // An old reply would answer words that are no longer there.
      update: { rating, comment, reply: null, repliedAt: null },
    });
    const owners = await tx.user.findMany({ where: { role: "owner", orgId: s.property.orgId, disabledAt: null }, select: { id: true } });
    await notifyUsers(tx, owners.map((o) => o.id), s.review ? "A review was changed" : "New review",
      `${rating} of 5 stars for ${s.property.name}. You can reply on its Public page tab.`, "system", `/owner/properties/${s.propertyId}?tab=page`);
    return row;
  });
  return { available: true, hostelName: s.property.name, review: own(review) };
}

export async function remove(auth) {
  const { s, stayed, open } = await writer(auth);
  // A review removed by the team stays on record, or it could simply be posted again.
  if (s.review && !s.review.removedAt) await prisma.review.deleteMany({ where: { studentId: s.id, removedAt: null } });
  return { available: open && stayed, hostelName: s.property.name, review: s.review?.removedAt ? own(s.review) : undefined };
}

// ── Owner ────────────────────────────────────────────────────────────────────
async function ownedPage(auth, propertyId) {
  requireRole(auth, "owner");
  await assertPropertyAccess(auth, propertyId);
  return prisma.hostelPage.findUnique({ where: { propertyId }, include: { property: { select: { name: true } } } });
}

export async function forOwner(auth, propertyId) {
  const page = await ownedPage(auth, propertyId);
  if (!env.reviews.enabled) return { enabled: false, on: false, count: 0, items: [] };
  return { enabled: true, on: Boolean(page?.reviewsOn), ...(await reviewsOf(propertyId)) };
}

/** All reviews or none. Turning them on asks every resident, not a chosen few. */
export async function turn(auth, propertyId, on, actorName) {
  requireEnabled();
  const page = await ownedPage(auth, propertyId);
  if (!page) throw conflict("Save the page first.");
  if (page.reviewsOn !== on) {
    await prisma.$transaction(async (tx) => {
      await tx.hostelPage.update({ where: { propertyId }, data: { reviewsOn: on } });
      await logActivity(tx, auth, actorName, "property", `Reviews turned ${on ? "on" : "off"}: ${page.property.name}`, propertyId, `/owner/properties/${propertyId}?tab=page`);
    });
    if (on) await inviteReviewers({ propertyId });
  }
  return forOwner(auth, propertyId);
}

/** The owner's only power over a single review. An empty reply takes the reply away. */
export async function reply(auth, id, text, actorName) {
  requireEnabled();
  requireRole(auth, "owner");
  const r = await prisma.review.findUnique({ where: { id }, include: { property: { select: { name: true } } } });
  if (!r || r.removedAt) throw notFound("Review");
  await assertPropertyAccess(auth, r.propertyId);
  await prisma.$transaction(async (tx) => {
    await tx.review.update({ where: { id }, data: { reply: text || null, repliedAt: text ? new Date() : null } });
    await logActivity(tx, auth, actorName, "property", `${text ? "Replied to a review" : "Removed a reply to a review"}: ${r.property.name}`, r.propertyId, `/owner/properties/${r.propertyId}?tab=page`);
    if (text && r.studentId) await notifyStudentUsers(tx, r.studentId, "The hostel replied to your review", "Open Feedback to read it.", "system", "/student/feedback");
  });
  return forOwner(auth, r.propertyId);
}

/** Asks every resident once: after 30 days, or once they have left. Returns how many were asked. */
export async function inviteReviewers({ propertyId } = {}) {
  if (!env.reviews.enabled) return 0;
  const monthAgo = new Date(Date.parse(`${todayISO()}T00:00:00Z`) - INVITE_AFTER_DAYS * DAY);
  const people = await prisma.studentProfile.findMany({
    where: {
      reviewInvitedAt: null, closedAt: null, review: null, ...(propertyId && { propertyId }),
      property: { hostelPage: { is: { published: true, reviewsOn: true } } },
      OR: [{ status: { in: ["active", "notice"] }, joinedOn: { lte: monthAgo } }, { status: "moved_out" }],
    },
    select: { id: true, property: { select: { name: true } } },
  });
  let asked = 0;
  for (const p of people) {
    await prisma.$transaction(async (tx) => {
      // Two runs at once: only the one that marks the resident sends the message.
      const { count } = await tx.studentProfile.updateMany({ where: { id: p.id, reviewInvitedAt: null }, data: { reviewInvitedAt: new Date() } });
      if (!count) return;
      asked++;
      await notifyStudentUsers(tx, p.id, `How is ${p.property.name}?`, "You can write an honest review for its public page. Your name is not shown. It is your choice.", "system", "/student/feedback");
    });
  }
  return asked;
}
