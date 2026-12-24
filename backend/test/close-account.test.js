import "./helpers/env.js";
import { describe, test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { prisma, resetDb, seedWorld, seedOtherOrg, makeStudent, makeUser, makeCharge, disconnect } from "./helpers/db.js";
import { as, api, rawRequest } from "./helpers/api.js";
import { storage, setStorageDriver } from "../src/services/storage.js";
import { closedEmail, purgeClosedAccountFiles } from "../src/modules/students/student.close.js";

let w;
let leaver;
let leaverUser;
let charge;
let storedKey;
beforeEach(async () => {
  await resetDb();
  w = await seedWorld();
  leaver = await makeStudent(w.A, "Leaver", { status: "moved_out" });
  leaverUser = await makeUser(w.org, "student", "Leaver", { propertyId: w.A.id, studentId: leaver.id });
  charge = await makeCharge(leaver);
  await prisma.payment.create({
    data: {
      chargeId: charge.id, studentId: leaver.id, propertyId: w.A.id, amount: 9500, method: "cash", paidOn: new Date("2026-01-06"),
      reference: "cash", receiptNo: "RCPT-LEAVER-1", status: "captured", recordedBy: "Manager A",
    },
  });
  await fillWithPersonalData();
});
after(async () => { await resetDb(); await disconnect(); });

const PDF = Buffer.from("%PDF-1.4\n% test document\n%%EOF\n");
const close = async (user, id = leaver.id) => (await as(user)).post(`/students/${id}/close-account`);

/** Everything the closing is meant to remove, as the resident would have created it. */
async function fillWithPersonalData() {
  const st = await as(leaverUser);
  const up = await st.post("/uploads", { purpose: "document", fileName: "id.pdf", contentType: "application/pdf", sizeBytes: PDF.length });
  assert.equal(up.status, 201, JSON.stringify(up.body));
  const put = await rawRequest().put(new URL(up.body.data.url).pathname).set("Content-Type", "application/pdf").send(PDF);
  assert.equal(put.status, 200);
  const doc = (await st.get("/documents/mine")).body.data.find((d) => d.type === "id_proof");
  const attach = await st.post(`/documents/${doc.id}/upload`, { uploadId: up.body.data.uploadId });
  assert.equal(attach.status, 200, JSON.stringify(attach.body));
  storedKey = (await prisma.upload.findUnique({ where: { id: up.body.data.uploadId } })).key;
  assert.ok(await storage().head(storedKey), "the test file should be stored before closing");

  await prisma.complaint.create({
    data: { ticketNo: "C-LEAVER-1", propertyId: w.A.id, studentId: leaver.id, category: "plumbing", title: "Tap leaks", description: "Drips all night", priority: "low" },
  });
  await prisma.leaveRequest.create({
    data: { studentId: leaver.id, propertyId: w.A.id, fromDate: new Date("2026-02-01"), toDate: new Date("2026-02-03"), destination: "Home", contactPhone: "9876500000", reason: "Family" },
  });
  await prisma.visitorRequest.create({
    data: { studentId: leaver.id, propertyId: w.A.id, visitorName: "Visitor", visitorPhone: "9876511111", relation: "Father", visitDate: new Date("2026-02-10"), visitTime: "10:00", purpose: "Visit", createdBy: "Leaver" },
  });
  await prisma.feedback.create({ data: { propertyId: w.A.id, studentId: leaver.id, category: "food", rating: 3, comment: "Okay" } });
  await prisma.emergencyAlert.create({ data: { propertyId: w.A.id, studentId: leaver.id, type: "medical", message: "Help", location: "Room 1" } });
  await prisma.device.create({ data: { userId: leaverUser.id, pushToken: "ExponentPushToken[leaverleaverleaverlea]", platform: "android" } });
  await prisma.notification.create({ data: { recipientUserId: leaverUser.id, title: "Rent due", body: "x", category: "payment" } });
  await prisma.refreshToken.create({ data: { userId: leaverUser.id, familyId: "f1", tokenHash: "h-leaver", expiresAt: new Date(Date.now() + 864e5) } });
  await prisma.studentProfile.update({
    where: { id: leaver.id },
    data: { address: "12 Some Street", bloodGroup: "O+", guardianName: "Parent", guardianPhone: "9876522222", emergencyName: "Friend", emergencyPhone: "9876533333" },
  });
}

describe("POST /students/:id/close-account", () => {
  test("removes the resident's personal data, files and sign-in", async () => {
    const res = await close(w.users.owner);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.deepEqual(res.body.data, { alreadyClosed: false, requestsRemoved: 5, filesRemoved: 1, filesLeft: 0 });

    const s = await prisma.studentProfile.findUnique({ where: { id: leaver.id } });
    assert.equal(s.name, "Leaver", "the name stays on the hostel's records");
    for (const f of ["email", "phone", "college", "course", "address", "bloodGroup", "guardianName", "guardianRelation", "guardianPhone", "emergencyName", "emergencyPhone"]) {
      assert.equal(s[f], "", `${f} should be cleared`);
    }
    assert.equal(s.dob, null, "no made-up date of birth is stored");
    assert.ok(s.closedAt, "the closing is recorded");

    assert.equal(await prisma.complaint.count({ where: { studentId: leaver.id } }), 0);
    assert.equal(await prisma.leaveRequest.count({ where: { studentId: leaver.id } }), 0);
    assert.equal(await prisma.visitorRequest.count({ where: { studentId: leaver.id } }), 0);
    assert.equal(await prisma.feedback.count({ where: { studentId: leaver.id } }), 0);
    assert.equal(await prisma.emergencyAlert.count({ where: { studentId: leaver.id } }), 0);
    assert.equal(await prisma.documentRecord.count({ where: { studentId: leaver.id } }), 0);
    assert.equal(await prisma.upload.count({ where: { ownerUserId: leaverUser.id } }), 0);
    assert.equal(await storage().head(storedKey), null, "the stored file should be gone");

    const u = await prisma.user.findUnique({ where: { id: leaverUser.id } });
    assert.equal(u.email, closedEmail(u.id));
    assert.equal(u.phone, "");
    assert.ok(u.disabledAt);
    assert.equal(u.tokenVersion, leaverUser.tokenVersion + 1);
    assert.equal(await prisma.device.count({ where: { userId: u.id } }), 0);
    assert.equal(await prisma.notification.count({ where: { recipientUserId: u.id } }), 0);
    assert.equal(await prisma.refreshToken.count({ where: { userId: u.id } }), 0);
  });

  test("the receipts, payments and charges are untouched", async () => {
    await close(w.users.owner);
    assert.equal(await prisma.rentCharge.count({ where: { studentId: leaver.id } }), 1);
    const p = await prisma.payment.findMany({ where: { studentId: leaver.id } });
    assert.equal(p.length, 1);
    assert.equal(p[0].receiptNo, "RCPT-LEAVER-1");
    assert.equal(p[0].amount, 9500);
  });

  test("the closed account can no longer sign in or use its old token", async () => {
    const before = await as(leaverUser);
    assert.equal((await before.get("/students/me")).status, 200);
    await close(w.users.owner);
    assert.equal((await before.get("/students/me")).status, 401, "the token it already held should stop working");
  });

  test("the activity log records it and does not repeat the personal details", async () => {
    await close(w.users.owner);
    const log = await prisma.activityLog.findFirst({ where: { message: { contains: "Account closed" } } });
    assert.equal(log.orgId, w.org.id);
    assert.equal(log.propertyId, w.A.id);
    assert.equal(log.category, "student");
    assert.equal(log.message.includes("12 Some Street"), false);
  });

  test("closing twice changes nothing the second time", async () => {
    await close(w.users.owner);
    const again = await close(w.users.owner);
    assert.equal(again.status, 200);
    assert.deepEqual(again.body.data, { alreadyClosed: true, requestsRemoved: 0, filesRemoved: 0, filesLeft: 0 });
    assert.equal(await prisma.activityLog.count({ where: { message: { contains: "Account closed" } } }), 1);
  });

  test("a file storage refuses to delete stays findable, and closing again removes it", async () => {
    const real = storage();
    setStorageDriver({ ...real, remove: async () => { throw new Error("storage is down"); } });
    try {
      const res = await close(w.users.owner);
      assert.equal(res.status, 200, JSON.stringify(res.body));
      assert.deepEqual(res.body.data, { alreadyClosed: false, requestsRemoved: 5, filesRemoved: 0, filesLeft: 1 });
    } finally {
      setStorageDriver(null);
    }
    assert.ok(await storage().head(storedKey), "the file is still stored");
    assert.equal(await prisma.upload.count({ where: { ownerUserId: leaverUser.id } }), 1, "its row stays so it can be found");

    const again = await close(w.users.owner);
    assert.deepEqual(again.body.data, { alreadyClosed: true, requestsRemoved: 0, filesRemoved: 1, filesLeft: 0 });
    assert.equal(await storage().head(storedKey), null);
    assert.equal(await prisma.upload.count({ where: { ownerUserId: leaverUser.id } }), 0);
  });

  test("the nightly cleanup removes files a closing left behind, and nobody else's", async () => {
    const real = storage();
    setStorageDriver({ ...real, remove: async () => { throw new Error("storage is down"); } });
    try { await close(w.users.owner); } finally { setStorageDriver(null); }
    const othersBefore = await prisma.upload.count({ where: { NOT: { ownerUserId: leaverUser.id } } });

    assert.equal(await purgeClosedAccountFiles(), 1);
    assert.equal(await storage().head(storedKey), null);
    assert.equal(await prisma.upload.count({ where: { ownerUserId: leaverUser.id } }), 0);
    assert.equal(await prisma.upload.count({ where: { NOT: { ownerUserId: leaverUser.id } } }), othersBefore);
    assert.equal(await purgeClosedAccountFiles(), 0);
  });

  test("after a deletion request, the old email appears nowhere in the activity log", async () => {
    const email = leaverUser.email;
    assert.ok(email);
    assert.equal((await (await as(leaverUser)).post("/account/deletion-request")).status, 201);
    await close(w.users.owner);
    const logs = await prisma.activityLog.findMany();
    assert.ok(logs.length >= 2);
    for (const log of logs) assert.equal(`${log.message} ${log.actorName} ${log.link}`.includes(email), false, log.message);
  });

  test("two owners pressing it together log it once", async () => {
    await Promise.all([close(w.users.owner), close(w.users.owner)]);
    assert.equal(await prisma.activityLog.count({ where: { message: { contains: "Account closed" } } }), 1);
  });

  test("a resident who still lives there is refused", async () => {
    const res = await close(w.users.owner, w.residentA.id);
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, "CONFLICT");
    assert.equal((await prisma.studentProfile.findUnique({ where: { id: w.residentA.id } })).phone, w.residentA.phone);
  });

  test("a resident with no sign-in is cleared too", async () => {
    const nobody = await makeStudent(w.A, "No Login", { status: "moved_out" });
    const res = await close(w.users.owner, nobody.id);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal((await prisma.studentProfile.findUnique({ where: { id: nobody.id } })).phone, "");
  });

  test("only the owner may close an account", async () => {
    for (const user of [w.users.managerA, leaverUser]) {
      const res = await close(user);
      assert.equal(res.status, 403);
    }
    assert.equal((await prisma.studentProfile.findUnique({ where: { id: leaver.id } })).closedAt, null);
    assert.equal((await api().post(`/students/${leaver.id}/close-account`)).status, 401);
  });

  test("another organization's owner gets 404 and nothing changes", async () => {
    const x = await seedOtherOrg();
    const res = await close(x.users.ownerX);
    assert.equal(res.status, 404);
    assert.equal((await prisma.studentProfile.findUnique({ where: { id: leaver.id } })).phone === "", false);
    assert.equal(await prisma.complaint.count({ where: { studentId: leaver.id } }), 1);
  });

  test("the API shows a closed resident without a date of birth and with the closing time", async () => {
    await close(w.users.owner);
    const res = await (await as(w.users.owner)).get(`/students/${leaver.id}`);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const s = res.body.data.student;
    assert.equal("dob" in s && s.dob !== undefined, false);
    assert.ok(s.closedAt);
    assert.equal(s.name, "Leaver");
    const open = (await (await as(w.users.owner)).get(`/students/${w.residentA.id}`)).body.data.student;
    assert.equal(open.dob, "2004-03-14", "an open resident still has the date of birth");
    assert.equal(open.closedAt, undefined);
  });

  test("a closed account cannot be edited or have its status changed", async () => {
    await close(w.users.owner);
    const mgr = await as(w.users.managerA);
    const edit = await mgr.patch(`/students/${leaver.id}`, { phone: "9876599999" });
    assert.equal(edit.status, 409, JSON.stringify(edit.body));
    assert.equal(edit.body.error.code, "CONFLICT");
    const status = await mgr.patch(`/students/${leaver.id}/status`, { status: "active" });
    assert.equal(status.status, 409);
    const row = await prisma.studentProfile.findUnique({ where: { id: leaver.id } });
    assert.equal(row.phone, "");
    assert.equal(row.status, "moved_out");
    assert.equal((await prisma.user.findUnique({ where: { id: leaverUser.id } })).email, closedEmail(leaverUser.id), "the sign-in stays closed");
  });

  test("an unknown resident is 404", async () => {
    assert.equal((await close(w.users.owner, "00000000-0000-0000-0000-000000000000")).status, 404);
  });
});
