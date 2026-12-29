import { prisma } from "../../config/prisma.js";
import { notFound, conflict } from "../../utils/ApiError.js";
import { requireRole, assertPropertyAccess } from "../../utils/scope.js";
import { logActivity } from "../../utils/sideEffects.js";
import { deleteUpload } from "../uploads/upload.service.js";

// Closing a moved-out resident's account after they asked for deletion
// (docs/13-deletion-requests.md). The hostel keeps what its accounts need: the
// resident's name and code, their stay dates, and every rent charge, payment,
// receipt and refund, plus the activity log. Everything else about the person is
// removed, matching what the privacy policy promises.

const CLOSED_DOMAIN = "@closed.invalid";
/** The sign-in's email after closing: unique per user, and it frees the real address. */
export const closedEmail = (userId) => `closed-${userId}${CLOSED_DOMAIN}`;

// The text columns are required, so a cleared profile holds "" there; the date of birth is simply absent.
const cleared = () => ({
  email: "", phone: "", dob: null, college: "", course: "", address: "", bloodGroup: "",
  guardianName: "", guardianRelation: "", guardianPhone: "", emergencyName: "", emergencyPhone: "",
  referralCode: null, closedAt: new Date(),
});

export async function closeAccount(auth, id, actorName = "Owner") {
  requireRole(auth, "owner");
  const found = await prisma.studentProfile.findUnique({ where: { id }, select: { propertyId: true } });
  if (!found) throw notFound("Student");
  await assertPropertyAccess(auth, found.propertyId);

  const result = await prisma.$transaction(async (tx) => {
    // Two owners pressing the button at once must not log it twice.
    await tx.$queryRaw`SELECT "id" FROM "StudentProfile" WHERE "id" = ${id} FOR UPDATE`;
    const s = await tx.studentProfile.findUnique({ where: { id } });
    if (s.status !== "moved_out") throw conflict("Mark the resident as moved out before closing their account.");
    const user = await tx.user.findUnique({ where: { studentId: id } });

    // The resident's files, removed from storage after the commit. Closing again
    // retries any that storage refused the first time.
    const filesToRemove = user ? await tx.upload.findMany({ where: { ownerUserId: user.id } }) : [];

    if (s.closedAt) return { alreadyClosed: true, requestsRemoved: 0, filesToRemove };

    const [complaints, leaves, visitors, feedback, emergencies] = await Promise.all([
      tx.complaint.deleteMany({ where: { studentId: id } }),
      tx.leaveRequest.deleteMany({ where: { studentId: id } }),
      tx.visitorRequest.deleteMany({ where: { studentId: id } }),
      tx.feedback.deleteMany({ where: { studentId: id } }),
      tx.emergencyAlert.deleteMany({ where: { studentId: id } }),
    ]);
    await tx.documentRecord.deleteMany({ where: { studentId: id } });
    await tx.invitation.deleteMany({ where: { studentId: id } });
    // The review stays, tied to nobody: an owner must not be able to remove one by closing the account.
    await tx.review.updateMany({ where: { studentId: id }, data: { studentId: null } });
    // Still counted as a move-in, without saying who asked.
    await tx.enquiry.updateMany({ where: { studentId: id }, data: { name: "", phone: "" } });
    await tx.studentProfile.update({ where: { id }, data: cleared() });

    if (user) {
      await tx.refreshToken.deleteMany({ where: { userId: user.id } });
      await tx.passwordResetToken.deleteMany({ where: { userId: user.id } });
      await tx.device.deleteMany({ where: { userId: user.id } });
      await tx.notification.deleteMany({ where: { recipientUserId: user.id } });
      await tx.user.update({
        where: { id: user.id },
        data: { email: closedEmail(user.id), phone: "", disabledAt: new Date(), tokenVersion: { increment: 1 } },
      });
    }

    await logActivity(tx, auth, actorName, "student", `Account closed and personal data removed: ${s.name}`, s.propertyId, `/owner/properties/${s.propertyId}`);
    return {
      alreadyClosed: false,
      requestsRemoved: complaints.count + leaves.count + visitors.count + feedback.count + emergencies.count,
      filesToRemove,
    };
  });

  // The stored objects go after the commit. A failure never undoes the closing:
  // the file's row stays, so closing again or the nightly cleanup retries it.
  let filesRemoved = 0;
  for (const u of result.filesToRemove) if (await deleteUpload(u)) filesRemoved++;
  return {
    alreadyClosed: result.alreadyClosed,
    requestsRemoved: result.requestsRemoved,
    filesRemoved,
    filesLeft: result.filesToRemove.length - filesRemoved,
  };
}

/** Nightly cleanup: files of closed accounts that storage refused to delete at the time. */
export async function purgeClosedAccountFiles() {
  const closed = await prisma.user.findMany({ where: { email: { endsWith: CLOSED_DOMAIN }, disabledAt: { not: null } }, select: { id: true } });
  if (!closed.length) return 0;
  const left = await prisma.upload.findMany({ where: { ownerUserId: { in: closed.map((u) => u.id) } }, take: 500 });
  let removed = 0;
  for (const u of left) if (await deleteUpload(u)) removed++;
  return removed;
}
