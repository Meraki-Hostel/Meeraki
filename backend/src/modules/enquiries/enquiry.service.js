import { prisma } from "../../config/prisma.js";
import { conflict, invalid, notFound } from "../../utils/ApiError.js";
import { assertPropertyAccess, propertyScope, requireRole } from "../../utils/scope.js";
import { iso, todayISO } from "../../utils/money.js";
import { normalizePhone } from "../../utils/validators.js";
import { logActivity, notifyStaffUsers } from "../../utils/sideEffects.js";
import { findPublished } from "../hostel-pages/hostel-pages.service.js";
import { referralFor } from "../referrals/referral.service.js";
import { takeBack } from "../referrals/referral.settle.js";
import { SOURCES } from "./enquiry.validation.js";

const DAY = 864e5;
/** Told to people in the privacy policy: change both together. */
const KEEP_DAYS = 365;
const OPEN = ["new", "contacted", "visited"];
const day = (d) => new Date(`${d}T00:00:00.000Z`);
const inMonth = (month) => {
  const from = day(`${month}-01`);
  return { gte: from, lt: new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 1)) };
};

const include = { property: { select: { name: true } }, student: { select: { name: true } }, referrer: { select: { name: true } }, reward: { select: { id: true } } };
const view = (e) => ({
  id: e.id, propertyId: e.propertyId, propertyName: e.property.name,
  name: e.name, phone: e.phone, filledBy: e.filledBy, moveInMonth: e.moveInMonth ?? undefined, budget: e.budget ?? undefined,
  source: e.source, status: e.status, receivedOn: iso(e.receivedOn), createdAt: e.createdAt.toISOString(),
  firstReplyAt: e.firstReplyAt?.toISOString(), visitedAt: e.visitedAt?.toISOString(),
  studentId: e.studentId ?? undefined, studentName: e.student?.name, addedBy: e.addedBy ?? undefined,
  referrerName: e.referrer?.name, rewardAmount: e.rewardAmount ?? undefined, rewardGiven: e.referrerId ? Boolean(e.reward) : undefined,
});

/**
 * Adds an enquiry, or refreshes the open one from the same phone number at the
 * same hostel. Enquiries for one hostel queue on its row, so two submissions at
 * the same moment cannot both be "first".
 */
async function addOrMerge(tx, propertyId, { name, phone, filledBy, moveInMonth, budget, source, ref }, addedBy) {
  await tx.$queryRaw`SELECT "id" FROM "Property" WHERE "id" = ${propertyId} FOR NO KEY UPDATE`;
  const open = await tx.enquiry.findFirst({ where: { propertyId, phone, status: { in: OPEN } } });
  if (open) {
    // Plans may have changed. The name stays: anyone can type someone else's number.
    const row = await tx.enquiry.update({ where: { id: open.id }, data: { moveInMonth: moveInMonth ?? open.moveInMonth, budget: budget ?? open.budget }, include });
    return { row, isNew: false };
  }
  // Only a new enquiry can be a referral: whoever reached the friend first keeps the credit.
  const referral = ref ? await referralFor(tx, propertyId, ref, phone) : null;
  const row = await tx.enquiry.create({
    data: { propertyId, name, phone, filledBy, moveInMonth, budget, source: referral ? "referral" : source, ...referral, addedBy, receivedOn: day(todayISO()) }, include,
  });
  return { row, isNew: true };
}

/** From the public form. The answer never tells whether this number asked before. */
export async function createFromPage(slug, input) {
  const page = await findPublished(slug);
  if (input.website) return { received: true };
  await prisma.$transaction(async (tx) => {
    const { isNew } = await addOrMerge(tx, page.propertyId, input);
    // No name or number here: notifications outlive the enquiry and go to phones and email.
    if (isNew) {
      await notifyStaffUsers(tx, page.propertyId, "New enquiry", `Someone asked about a bed at ${page.property.name}. Call them soon.`,
        "enquiry", "/manager/enquiries", "/owner/enquiries");
    }
  });
  return { received: true };
}

/** A walk-in or a phone call, typed in by staff. */
export async function createManual(auth, input, actorName) {
  requireRole(auth, "owner", "manager");
  const propertyId = auth.role === "owner" ? input.propertyId : auth.propertyId;
  if (!propertyId) throw invalid({ propertyId: "Choose a property" });
  await assertPropertyAccess(auth, propertyId);
  return prisma.$transaction(async (tx) => {
    const { row, isNew } = await addOrMerge(tx, propertyId, input, actorName);
    if (!isNew) throw conflict(`${row.name} already has an open enquiry with this number.`);
    await logActivity(tx, auth, actorName, "enquiry", `Enquiry added (${input.source === "walk_in" ? "walk-in" : "phone call"})`, propertyId, "/manager/enquiries");
    return view(row);
  });
}

export async function list(auth, { propertyId, status, month }) {
  requireRole(auth, "owner", "manager");
  const rows = await prisma.enquiry.findMany({
    where: { ...(await propertyScope(auth, propertyId)), ...(status && { status }), ...(month && { receivedOn: inMonth(month) }) },
    orderBy: { createdAt: "desc" }, include,
  });
  return rows.map(view);
}

/** Enquiries received in one month, and how many of those have visited and moved in so far. */
export async function summary(auth, { propertyId, month }) {
  const rows = await list(auth, { propertyId, month });
  const count = (of) => ({ enquiries: of.length, visits: of.filter((e) => e.visitedAt).length, moveIns: of.filter((e) => e.status === "moved_in").length });
  return { month, total: count(rows), bySource: SOURCES.map((source) => ({ source, ...count(rows.filter((e) => e.source === source)) })) };
}

async function load(auth, id) {
  requireRole(auth, "owner", "manager");
  const row = await prisma.enquiry.findUnique({ where: { id } });
  if (!row) throw notFound("Enquiry");
  await assertPropertyAccess(auth, row.propertyId);
  return row;
}

/** Links the enquiry to the resident it became. Runs inside the caller's transaction. */
export async function linkMoveIn(tx, enquiryId, student) {
  await tx.$queryRaw`SELECT "id" FROM "Enquiry" WHERE "id" = ${enquiryId} FOR UPDATE`;
  const e = await tx.enquiry.findUnique({ where: { id: enquiryId } });
  if (!e || e.propertyId !== student.propertyId) throw invalid({ enquiryId: "This enquiry is not in the resident's hostel" });
  if (e.studentId === student.id) return;
  if (e.studentId) throw conflict("This enquiry is already linked to another resident.");
  if (await tx.enquiry.findUnique({ where: { studentId: student.id }, select: { id: true } })) {
    throw invalid({ studentId: "This resident is already linked to another enquiry" });
  }
  await tx.enquiry.update({ where: { id: e.id }, data: { status: "moved_in", studentId: student.id, firstReplyAt: e.firstReplyAt ?? new Date() } });
}

export async function setStatus(auth, id, { status, studentId }, actorName) {
  const { propertyId } = await load(auth, id);
  if (await prisma.referralReward.findUnique({ where: { enquiryId: id }, select: { id: true } })) {
    throw conflict("A referral reward was already given for this enquiry. The owner has to cancel the reward before it can be changed.");
  }
  return prisma.$transaction(async (tx) => {
    if (status === "moved_in") {
      const student = studentId ? await tx.studentProfile.findUnique({ where: { id: studentId } }) : null;
      if (!student || student.propertyId !== propertyId || student.closedAt) throw invalid({ studentId: "Choose the resident this person became" });
      await linkMoveIn(tx, id, student);
      await logActivity(tx, auth, actorName, "enquiry", `Enquiry became a resident: ${student.name}`, propertyId, "/manager/enquiries");
    } else {
      const [e] = await tx.$queryRaw`SELECT "phone", "firstReplyAt", "visitedAt" FROM "Enquiry" WHERE "id" = ${id} FOR UPDATE`;
      if (!e) throw notFound("Enquiry");
      if (!e.phone) throw conflict("This resident's account is closed, so the enquiry can't be changed.");
      const now = new Date();
      await tx.enquiry.update({
        where: { id },
        data: {
          status, studentId: null,
          // Stepping back undoes a wrong tap; closing the enquiry keeps what really happened.
          ...(status === "new" && { firstReplyAt: null, visitedAt: null }),
          ...(status === "contacted" && { firstReplyAt: e.firstReplyAt ?? now, visitedAt: null }),
          ...(status === "visited" && { firstReplyAt: e.firstReplyAt ?? now, visitedAt: e.visitedAt ?? now }),
        },
      });
    }
    return view(await tx.enquiry.findUnique({ where: { id }, include }));
  });
}

/**
 * The owner undoes a reward given by mistake, usually because the wrong resident was
 * linked. The link goes too, or the next settlement would give the reward again.
 */
export async function cancelReward(auth, id, actorName) {
  requireRole(auth, "owner");
  const { propertyId } = await load(auth, id);
  return prisma.$transaction(async (tx) => {
    const taken = await takeBack(tx, id);
    if (!taken) throw conflict("No reward was given for this enquiry.");
    const e = await tx.enquiry.findUnique({ where: { id } });
    // After the friend's account is closed the enquiry stays as it is: someone who left earns no reward.
    if (e.phone) await tx.enquiry.update({ where: { id }, data: { status: "visited", studentId: null, visitedAt: e.visitedAt ?? new Date() } });
    const inr = (n) => `₹${n.toLocaleString("en-IN")}`;
    const { name } = await tx.studentProfile.findUnique({ where: { id: taken.referrerId }, select: { name: true } });
    await logActivity(tx, auth, actorName, "payment", `Referral reward of ${inr(taken.amount)} for ${name} cancelled${taken.dueAgain ? `; ${inr(taken.dueAgain)} is due again` : ""}`, propertyId, `/manager/students/${taken.referrerId}`);
    return view(await tx.enquiry.findUnique({ where: { id }, include }));
  });
}

/** For a person who asks the hostel to delete their details, and for junk. */
export async function remove(auth, id, actorName) {
  const e = await load(auth, id);
  if (e.studentId) throw conflict("This person moved in. Their details are removed when their resident account is closed.");
  await prisma.$transaction(async (tx) => {
    await tx.enquiry.deleteMany({ where: { id, studentId: null } });
    await logActivity(tx, auth, actorName, "enquiry", "Enquiry deleted", e.propertyId, "/manager/enquiries");
  });
  return { id };
}

/** Residents whose own or guardian's number matches, offered first when marking "moved in". */
export async function matches(auth, id) {
  const e = await load(auth, id);
  if (!e.phone) return [];
  const residents = await prisma.studentProfile.findMany({
    where: { propertyId: e.propertyId, closedAt: null, enquiry: null }, select: { id: true, name: true, phone: true, guardianPhone: true }, orderBy: { name: "asc" },
  });
  return residents.map((s) => ({ id: s.id, name: s.name, likely: [s.phone, s.guardianPhone].some((p) => normalizePhone(p) === e.phone) }))
    .sort((a, b) => Number(b.likely) - Number(a.likely));
}

/** Nightly: people who never moved in are forgotten a year after the last contact. */
export async function purgeOldEnquiries(now = new Date()) {
  const { count } = await prisma.enquiry.deleteMany({ where: { studentId: null, updatedAt: { lt: new Date(now.getTime() - KEEP_DAYS * DAY) } } });
  return count;
}
