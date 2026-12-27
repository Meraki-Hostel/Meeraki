import { prisma } from "../../config/prisma.js";
import { env } from "../../config/env.js";

/** Fewer reviews than this and one person's opinion would decide the average, so none is shown. */
export const MIN_FOR_AVERAGE = 10;

/**
 * A review as the public, and the hostel, may see it: no name, room or exact date.
 * The hostel sees nothing more, so it cannot find out from here who wrote it.
 */
const view = (r) => ({
  id: r.id, rating: r.rating, comment: r.comment, month: r.createdAt.toISOString().slice(0, 7),
  // A closed account has no student left; only people who moved out can have theirs closed.
  stay: r.student && r.student.status !== "moved_out" ? "current" : "past",
  reply: r.reply ?? undefined, replyMonth: r.repliedAt?.toISOString().slice(0, 7),
});

/** Every review of a hostel, newest first, except those the StayPookie team removed. */
export async function reviewsOf(propertyId) {
  const rows = await prisma.review.findMany({
    where: { propertyId, removedAt: null }, orderBy: { createdAt: "desc" }, include: { student: { select: { status: true } } },
  });
  const average = rows.length >= MIN_FOR_AVERAGE ? Math.round((rows.reduce((a, r) => a + r.rating, 0) / rows.length) * 10) / 10 : undefined;
  return { count: rows.length, average, minForAverage: MIN_FOR_AVERAGE, items: rows.map(view) };
}

export async function publicReviews(page) {
  return env.reviews.enabled && page.reviewsOn ? reviewsOf(page.propertyId) : undefined;
}
