import "./helpers/env.js";
import { describe, test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { prisma, resetDb, seedWorld, seedOtherOrg, disconnect } from "./helpers/db.js";
import { api, as } from "./helpers/api.js";
import { publishPage } from "./helpers/hostelPage.js";
import { enquiryLimiter } from "../src/middleware/rateLimit.js";
import { settleReferrals } from "../src/modules/referrals/referral.settle.js";
import { currentPeriod, todayISO } from "../src/utils/money.js";
import { generateRent } from "../src/modules/payments/charge.service.js";

let w; let x; let owner; let manager; let student;
const anon = api();
const PHONE = "9811122233";
beforeEach(async () => {
  await resetDb();
  for (const ip of ["::ffff:127.0.0.1", "127.0.0.1", "::1"]) await enquiryLimiter.resetKey(ip);
  w = await seedWorld();
  x = await seedOtherOrg();
  owner = await as(w.users.owner);
  manager = await as(w.users.managerA);
  student = await as(w.users.studentA);
  await publishPage(owner, w.A.id);
  assert.equal((await setReward(1000)).status, 200);
});
after(async () => { await resetDb(); await disconnect(); });

const setReward = (amount) => owner.put(`/hostel-pages/${w.A.id}/referral-reward`, { amount });
const mine = async (client = student) => (await client.get("/referrals/me")).body.data;
const myCode = async () => new URL((await mine()).link).searchParams.get("ref");
const ask = (ref, phone = PHONE) => anon.post("/public/hostels/hostel-a/enquiries", { name: "Ravi Kumar", phone, filledBy: "adult", ref });
const enquiries = async () => (await manager.get("/enquiries")).body.data;

/** A friend asks through the link and is admitted with their own bed and rent charge. */
async function friendMovesIn({ phone = PHONE, bed = w.roomA2.beds[0] } = {}) {
  await ask(await myCode(), phone);
  const e = (await enquiries()).find((r) => r.phone === phone);
  const res = await manager.post("/students", {
    name: "Ravi Kumar", email: `f${phone}@example.test`, phone, gender: "male", dob: "2006-01-01", college: "LU", course: "BCom", year: 1,
    joinedOn: `${currentPeriod()}-01`, monthlyRent: 8000, sendInvite: false, bedId: bed.id, enquiryId: e.id,
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const rent = await prisma.rentCharge.findFirst({ where: { studentId: res.body.data.id, kind: "rent" } });
  return { friend: res.body.data, enquiryId: e.id, rent };
}
const pay = (chargeId, amount) => manager.post("/payments/record", { chargeId, amount, method: "cash", paidOn: todayISO(), reference: "" });
const dueOf = async (id) => (await manager.get(`/students/${id}`)).body.data;

describe("referrals: the link", () => {
  test("off by default, only the owner sets the reward, and only that hostel's residents get a link", async () => {
    await setReward(0);
    assert.deepEqual([(await mine()).active, (await mine()).link], [false, undefined]);
    assert.equal((await manager.put(`/hostel-pages/${w.A.id}/referral-reward`, { amount: 500 })).status, 403);
    assert.equal((await (await as(x.users.ownerX)).put(`/hostel-pages/${w.A.id}/referral-reward`, { amount: 500 })).status, 404);
    for (const bad of [-1, 10.5, 99999]) assert.equal((await setReward(bad)).status, 422);
    await setReward(750);
    const m = await mine();
    assert.equal(m.active, true);
    assert.equal(m.reward, 750);
    assert.match(m.link, /\/hostel\/hostel-a\?ref=[2-9A-Z]{8}$/);
    assert.equal((await mine()).link, m.link, "the link does not change");
    assert.equal((await mine(await as(w.users.studentB))).active, false);
    assert.equal((await manager.get("/referrals/me")).status, 403);
    assert.ok(!JSON.stringify((await manager.get(`/students/${w.residentA.id}`)).body).includes(m.link.slice(-8)));
  });

  test("a friend's enquiry is credited to the resident; the resident is never told who it was", async () => {
    await ask((await myCode()).toLowerCase());
    const [e] = await enquiries();
    assert.deepEqual([e.source, e.referrerName, e.rewardAmount, e.rewardGiven], ["referral", "Resident A", 1000, false]);
    const m = await mine();
    assert.equal(m.friends.length, 1);
    assert.deepEqual([m.friends[0].status, m.friends[0].reward, m.friends[0].rewardGiven], ["new", 1000, false]);
    assert.ok(!/Ravi|98111/.test(JSON.stringify(m)));
  });

  test("no referral for the resident's own numbers, residents past or present, unknown codes, or someone who already asked", async () => {
    const code = await myCode();
    await prisma.studentProfile.update({ where: { id: w.residentA.id }, data: { guardianPhone: "+91 98111 00001" } });
    await prisma.bed.updateMany({ where: { studentId: w.residentB.id }, data: { status: "available", studentId: null } });
    await prisma.studentProfile.update({ where: { id: w.residentB.id }, data: { phone: "9811100002", status: "moved_out", bedId: null, roomId: null } });
    await ask(code, w.residentA.phone);
    await ask(code, "9811100001");
    await ask(code, "9811100002");
    await ask("NOPE2345", "9811100003");
    await ask(undefined, "9811100004");
    await ask(code, "9811100004");
    const rows = await enquiries();
    assert.equal(rows.length, 5);
    assert.ok(rows.every((e) => e.source === "page" && !e.referrerName));
  });
});

describe("referrals: the reward", () => {
  test("waits for the first rent to be paid in full, then comes off the resident's rent once", async () => {
    const { friend, rent } = await friendMovesIn();
    assert.equal(await prisma.referralReward.count(), 0, "moving in is not enough");
    await pay(rent.id, rent.amount - 1);
    assert.equal(await prisma.referralReward.count(), 0, "part of the rent is not enough");
    const before = await dueOf(w.residentA.id);
    assert.equal((await pay(rent.id, 1)).status, 201);

    const reward = await prisma.referralReward.findFirst();
    assert.deepEqual([reward.friendId, reward.referrerId, reward.amount, reward.left], [friend.id, w.residentA.id, 1000, 0]);
    const after = await dueOf(w.residentA.id);
    assert.equal(after.student.balance, before.student.balance - 1000);
    const c = after.charges.find((r) => r.id === w.chargeA.id);
    assert.deepEqual([c.amount, c.paid, c.credit, c.balance], [9500, 0, 1000, 8500], "the charge itself is unchanged and nothing counts as paid");
    assert.equal(after.payments.length, 0);

    await Promise.all([settleReferrals(), settleReferrals(), settleReferrals()]);
    await generateRent({ propertyId: w.A.id });
    assert.equal(await prisma.referralReward.count(), 1);
    assert.equal(await prisma.chargeCredit.count(), 1);

    const notes = await prisma.notification.findMany({ where: { recipientUserId: w.users.studentA.id, title: { contains: "eferral reward" } } });
    assert.equal(notes.length, 2);
    assert.ok(notes.every((n) => !n.body.includes("Ravi")));
    assert.ok(await prisma.activityLog.findFirst({ where: { message: { contains: "Referral reward of ₹1,000 for Resident A" } } }));
    const m = await mine();
    assert.deepEqual([m.earned, m.left, m.friends[0].rewardGiven], [1000, 0, true]);
  });

  test("two settlements at the same moment give one reward", async () => {
    const { rent } = await friendMovesIn();
    await prisma.payment.create({ data: { chargeId: rent.id, studentId: rent.studentId, propertyId: rent.propertyId, amount: rent.amount, method: "cash", paidOn: new Date(), reference: "x", receiptNo: "R-1", status: "captured", recordedBy: "t" } });
    await Promise.all(Array.from({ length: 6 }, () => settleReferrals()));
    assert.equal(await prisma.referralReward.count(), 1);
    assert.equal((await prisma.chargeCredit.aggregate({ _sum: { amount: true } }))._sum.amount, 1000);
    assert.equal((await prisma.rentCharge.findUnique({ where: { id: w.chargeA.id } })).credit, 1000);
  });

  test("the resident, the manager and the owner see the same amounts", async () => {
    const { rent } = await friendMovesIn();
    await pay(rent.id, rent.amount);
    await pay(w.chargeA.id, 8500);
    const period = w.chargeA.period;
    const q = { propertyId: w.A.id, period };
    const own = (await student.get("/students/me")).body.data;
    const [m] = (await manager.get("/charges", { period })).body.data.filter((c) => c.studentId === w.residentA.id);
    const [o] = (await owner.get("/charges", q)).body.data.filter((c) => c.studentId === w.residentA.id);
    const s = own.charges.find((c) => c.id === w.chargeA.id);
    for (const c of [s, m, o]) assert.deepEqual([c.amount, c.credit, c.paid, c.balance, c.status], [9500, 1000, 8500, 0, "paid"]);
    const sum = (await owner.get("/payments/summary", q)).body.data;
    assert.deepEqual([sum.expected, sum.collected, sum.pending + sum.overdue, sum.collectionPct], [8500, 8500, 0, 100], "a credit is never counted as money collected");
    assert.deepEqual((await manager.get("/payments/summary", { period })).body.data, sum);
    assert.equal((await pay(w.chargeA.id, 1)).status, 422, "nothing more can be collected");
  });

  test("a reward bigger than the due rent carries over to the next rent", async () => {
    await setReward(12000);
    const { rent } = await friendMovesIn();
    await pay(rent.id, rent.amount);
    const charges = (await dueOf(w.residentA.id)).charges.filter((c) => c.kind === "rent").sort((a, b) => a.period.localeCompare(b.period));
    assert.equal(charges[0].credit, 9500);
    assert.equal(charges[0].status, "paid");
    const used = charges.reduce((a, c) => a + c.credit, 0);
    assert.equal((await mine()).left, 12000 - used);
    if (used < 12000) {
      await prisma.rentCharge.create({ data: { studentId: w.residentA.id, propertyId: w.A.id, period: "2030-01", amount: 9500, dueDate: new Date("2030-01-05") } });
      await settleReferrals();
    }
    assert.equal((await mine()).left, 0);
    assert.equal((await prisma.chargeCredit.aggregate({ _sum: { amount: true } }))._sum.amount, 12000);
  });

  test("the amount promised when the friend asked is kept if the owner changes or stops the offer", async () => {
    const { rent } = await friendMovesIn();
    await setReward(0);
    await pay(rent.id, rent.amount);
    assert.equal((await prisma.referralReward.findFirst()).amount, 1000);
  });

  test("no reward if the resident or the friend has left, or the rent was given back", async () => {
    const { friend, rent } = await friendMovesIn();
    await prisma.bed.updateMany({ where: { studentId: w.residentA.id }, data: { status: "available", studentId: null } });
    await prisma.studentProfile.update({ where: { id: w.residentA.id }, data: { status: "moved_out", bedId: null, roomId: null } });
    await pay(rent.id, rent.amount);
    assert.equal(await prisma.referralReward.count(), 0);

    await prisma.studentProfile.update({ where: { id: w.residentA.id }, data: { status: "active" } });
    const p = await prisma.payment.findFirst({ where: { studentId: friend.id } });
    assert.equal((await owner.post(`/payments/${p.id}/refund`, { amount: rent.amount, reason: "Left early", adjustCharge: true })).status, 201);
    await settleReferrals();
    assert.equal(await prisma.referralReward.count(), 0);
  });

  test("linking an enquiry to somebody who already lived here earns nothing", async () => {
    await ask(await myCode());
    const [e] = await enquiries();
    await manager.patch(`/enquiries/${e.id}`, { status: "moved_in", studentId: w.waitlistA.id });
    await prisma.studentProfile.update({ where: { id: w.waitlistA.id }, data: { status: "active", createdAt: new Date(Date.now() - 864e5) } });
    const c = await prisma.rentCharge.create({ data: { studentId: w.waitlistA.id, propertyId: w.A.id, period: "2026-02", amount: 500, dueDate: new Date("2026-02-05") } });
    await pay(c.id, 500);
    await settleReferrals();
    assert.equal(await prisma.referralReward.count(), 0);
  });

  test("a rewarded enquiry is locked, and a charge can't be lowered below what was credited", async () => {
    const { rent, enquiryId } = await friendMovesIn();
    await pay(rent.id, rent.amount);
    assert.equal((await manager.patch(`/enquiries/${enquiryId}`, { status: "visited" })).status, 409);
    const res = await manager.patch(`/charges/${w.chargeA.id}`, { amount: 900, reason: "Discount" });
    assert.equal(res.status, 422);
    assert.match(res.body.error.fieldErrors.amount, /₹1,000 already paid or credited/);
  });

  test("a charge with an online payment under way is left alone until later", async () => {
    await prisma.payment.create({ data: { chargeId: w.chargeA.id, studentId: w.residentA.id, propertyId: w.A.id, amount: 9500, method: "upi", paidOn: new Date(), reference: "PENDING_o", receiptNo: "PENDING-o", status: "pending", recordedBy: "t", gatewayOrderId: "o" } });
    const { rent } = await friendMovesIn();
    await pay(rent.id, rent.amount);
    assert.equal((await prisma.rentCharge.findUnique({ where: { id: w.chargeA.id } })).credit, 0);
    await prisma.payment.updateMany({ where: { gatewayOrderId: "o" }, data: { createdAt: new Date(Date.now() - 31 * 60000) } });
    await settleReferrals();
    assert.equal((await prisma.chargeCredit.aggregate({ _sum: { amount: true } }))._sum.amount, 1000);
  });

  describe("the owner cancels a wrong reward", () => {
    const cancel = (id, client = owner) => client.delete(`/enquiries/${id}/reward`);
    const rewarded = async (amount = 1000) => {
      await setReward(amount);
      const r = await friendMovesIn();
      await pay(r.rent.id, r.rent.amount);
      assert.equal(await prisma.referralReward.count(), 1);
      return r;
    };

    test("the money taken off is due again, the link goes, and the reward does not come back by itself", async () => {
      const { enquiryId, friend } = await rewarded();
      const before = await dueOf(w.residentA.id);
      const res = await cancel(enquiryId);
      assert.equal(res.status, 200, JSON.stringify(res.body));
      const e = res.body.data;
      assert.deepEqual([e.status, e.studentId, e.rewardGiven, e.rewardAmount, e.referrerName], ["visited", undefined, false, 1000, "Resident A"]);
      const after = await dueOf(w.residentA.id);
      assert.equal(after.student.balance, before.student.balance + 1000);
      assert.equal(after.charges.find((c) => c.id === w.chargeA.id).credit, 0);
      await settleReferrals();
      await settleReferrals({ friendId: friend.id });
      assert.deepEqual([await prisma.referralReward.count(), await prisma.chargeCredit.count()], [0, 0]);
      assert.deepEqual([(await mine()).earned, (await mine()).left], [0, 0]);
      const note = await prisma.notification.findFirst({ where: { recipientUserId: w.users.studentA.id, title: "Referral reward cancelled" } });
      assert.match(note.body, /₹1,000 already taken off your rent is due again/);
      assert.ok(!note.body.includes("Ravi"));
      assert.ok(await prisma.activityLog.findFirst({ where: { message: "Referral reward of ₹1,000 for Resident A cancelled; ₹1,000 is due again" } }));
      assert.equal((await cancel(enquiryId)).status, 409, "there is nothing left to cancel");
      assert.equal((await manager.patch(`/enquiries/${enquiryId}`, { status: "contacted" })).status, 200, "the enquiry can be corrected");
    });

    test("every credit is undone when a big reward was spread over several rents", async () => {
      const { enquiryId } = await rewarded(12000);
      await prisma.rentCharge.create({ data: { studentId: w.residentA.id, propertyId: w.A.id, period: "2030-01", amount: 9500, dueDate: new Date("2030-01-05") } });
      await settleReferrals();
      assert.ok(await prisma.chargeCredit.count() > 1);
      assert.equal((await cancel(enquiryId)).status, 200);
      assert.equal(await prisma.chargeCredit.count(), 0);
      assert.equal((await prisma.rentCharge.aggregate({ _sum: { credit: true } }))._sum.credit, 0);
    });

    test("cancelling twice, or while a settlement runs, leaves no credit behind", async () => {
      const { enquiryId } = await rewarded(12000);
      await prisma.rentCharge.create({ data: { studentId: w.residentA.id, propertyId: w.A.id, period: "2030-01", amount: 9500, dueDate: new Date("2030-01-05") } });
      const [a, b] = await Promise.all([cancel(enquiryId), cancel(enquiryId), settleReferrals(), settleReferrals()]);
      assert.deepEqual([a.status, b.status].sort(), [200, 409]);
      assert.deepEqual([await prisma.referralReward.count(), await prisma.chargeCredit.count()], [0, 0]);
      assert.equal((await prisma.rentCharge.aggregate({ _sum: { credit: true } }))._sum.credit, 0);
    });

    test("only the owner of that hostel can", async () => {
      const { enquiryId } = await rewarded();
      for (const [c, code] of [[manager, 403], [student, 403], [await as(x.users.ownerX), 404], [anon, 401]]) assert.equal((await cancel(enquiryId, c)).status, code);
      assert.equal(await prisma.referralReward.count(), 1);
    });
  });
});
