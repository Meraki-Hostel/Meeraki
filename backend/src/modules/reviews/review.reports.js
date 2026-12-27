import { prisma } from "../../config/prisma.js";
import { env } from "../../config/env.js";
import { conflict, notFound } from "../../utils/ApiError.js";
import { sendMail } from "../../services/mail.js";
import { notifyStudentUsers } from "../../utils/sideEffects.js";

// Reports are checked by the StayPookie team under docs/15-review-rules.md, never by the hostel.

/** Anyone can report a review that is public right now. It stays public until the team decides. */
export async function report(reviewId, { reason, details }) {
  const r = await prisma.review.findUnique({ where: { id: reviewId }, include: { property: { select: { name: true, status: true, hostelPage: true } } } });
  const page = r?.property.hostelPage;
  if (!env.reviews.enabled || !r || r.removedAt || !page?.published || !page.reviewsOn || r.property.status !== "active") throw notFound("Review");
  const row = await prisma.reviewReport.create({ data: { reviewId, reason, details } });
  if (env.reviews.reportsEmail) {
    // The report is saved either way; a mail problem is not the visitor's problem.
    await sendMail({
      to: env.reviews.reportsEmail, subject: `Review reported: ${r.property.name} (${reason})`,
      text: `Report ${row.id}\nReason: ${reason}\nDetails: ${details || "-"}\n\nReview (${r.rating}/5):\n${r.comment}\n\nPage: ${env.appUrl}/hostel/${page.slug}\nDecide with: npm run reviews`,
    }).catch((err) => console.error(`Report ${row.id} was saved but not emailed:`, err.message));
  }
  return { received: true };
}

export const openReports = () => prisma.reviewReport.findMany({
  where: { decidedAt: null }, orderBy: { createdAt: "asc" }, include: { review: { include: { property: { select: { name: true } } } } },
});

/** The team's decision. Removing needs a reason, which the writer is told. */
export async function decide(reportId, { remove, why }) {
  if (!why?.trim()) throw conflict("Give the reason, with the rule it is based on.");
  return prisma.$transaction(async (tx) => {
    const found = await tx.reviewReport.findUnique({ where: { id: reportId }, include: { review: true } });
    if (!found) throw notFound("Report");
    if (found.decidedAt) throw conflict("This report was already decided.");
    const decision = `${remove ? "removed" : "kept"}: ${why.trim()}`;
    if (!remove) return tx.reviewReport.update({ where: { id: reportId }, data: { decidedAt: new Date(), decision } });
    await tx.review.update({ where: { id: found.reviewId }, data: { removedAt: new Date(), removedWhy: why.trim() } });
    // Other open reports about the same review are settled by this.
    await tx.reviewReport.updateMany({ where: { reviewId: found.reviewId, decidedAt: null }, data: { decidedAt: new Date(), decision } });
    if (found.review.studentId) await notifyStudentUsers(tx, found.review.studentId, "Your review was removed", `StayPookie removed it after a report: ${why.trim()}`, "system", "/student/feedback");
    return tx.reviewReport.findUnique({ where: { id: reportId } });
  });
}
