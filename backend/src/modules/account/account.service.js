import { prisma } from "../../config/prisma.js";
import { forbidden } from "../../utils/ApiError.js";
import { logActivity, notifyStaffUsers, notifyUsers } from "../../utils/sideEffects.js";

// A request to delete one's own account and data (Google Play / App Store rule).
// Nothing is deleted here: the hostel decides what it must keep (rent receipts
// for its accounts) and removes the rest. The request is recorded as an activity
// row and sent to the people who act on it, so no new table is needed:
//   resident → the hostel's managers and the organization's owners
//   manager  → the organization's owners
// An owner closes the whole organization's account, which nobody in the app can
// act on, so that is refused rather than shown as sent.

const REPEAT_WINDOW_MS = 30 * 864e5;
const TITLE = "Account deletion requested";

export async function requestDeletion(auth) {
  if (auth.role === "owner") {
    throw forbidden("As the owner, contact the StayPookie team to close your organization's account.");
  }
  const user = await prisma.user.findUnique({ where: { id: auth.userId }, select: { name: true, email: true } });
  const student = auth.studentId
    ? await prisma.studentProfile.findUnique({ where: { id: auth.studentId }, select: { id: true, propertyId: true } })
    : null;
  const propertyId = student?.propertyId ?? auth.propertyId ?? null;
  // The email makes the message unique per account, so a repeat can be found.
  const message = `${user.name} (${user.email}) asked for their account and data to be deleted`;

  return prisma.$transaction(async (tx) => {
    // Two clicks at once must not send two requests.
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${auth.userId} FOR UPDATE`;
    const latest = () => tx.activityLog.findFirst({
      where: { orgId: auth.orgId, message, createdAt: { gt: new Date(Date.now() - REPEAT_WINDOW_MS) } },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });
    const earlier = await latest();
    if (earlier) return { requestedAt: earlier.createdAt.toISOString(), alreadyRequested: true };

    const body = `${user.name} asked for their account and data to be deleted. Reply within 30 days.`;
    if (student) {
      const managerLink = `/manager/students/${student.id}`;
      await logActivity(tx, auth, user.name, "student", message, propertyId, managerLink);
      await notifyStaffUsers(tx, propertyId, TITLE, body, "system", managerLink, `/owner/properties/${propertyId}`);
    } else {
      await logActivity(tx, auth, user.name, "staff", message, propertyId, "/owner/staff");
      const owners = await tx.user.findMany({ where: { orgId: auth.orgId, role: "owner", disabledAt: null }, select: { id: true } });
      await notifyUsers(tx, owners.map((o) => o.id), TITLE, body, "system", "/owner/staff");
    }
    return { requestedAt: (await latest()).createdAt.toISOString(), alreadyRequested: false };
  });
}
