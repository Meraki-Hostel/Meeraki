import "./helpers/env.js";
import { describe, test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { prisma, resetDb, seedWorld, seedOtherOrg, disconnect, makeRoom, makeStudent, makeOrg, makeUser } from "./helpers/db.js";
import { as, clearTokens } from "./helpers/api.js";
import { saveMonthlyBedCounts, billingStatus } from "../src/modules/settings/bedCount.js";
import { PRICING } from "../src/modules/settings/pricing.js";
import { runJob, JOBS } from "../src/jobs/index.js";

// 00:15 IST on these days (the job's time); 18:45 UTC the evening before.
const at = (isoDate) => new Date(Date.parse(`${isoDate}T00:15:00+05:30`));
const JAN_1 = at("2027-01-01");
const FEB_1 = at("2027-02-01");

let w, x;
const rows = () => prisma.monthlyBedCount.findMany({ orderBy: [{ period: "asc" }, { orgId: "asc" }] });
const rowOf = (org, period) => prisma.monthlyBedCount.findUnique({ where: { orgId_period: { orgId: org.id, period } } });

beforeEach(async () => {
  clearTokens();
  await resetDb();
  w = await seedWorld();
  x = await seedOtherOrg();
  // Both organizations joined well before the months tested, with real-looking owner emails
  // (a .test address counts as a demo account and is never charged).
  await prisma.organization.updateMany({ data: { createdAt: new Date("2026-06-01T00:00:00Z") } });
  await prisma.user.update({ where: { id: w.users.owner.id }, data: { email: "owner@hostel-one.in" } });
  await prisma.user.update({ where: { id: x.users.ownerX.id }, data: { email: "owner@hostel-two.in" } });
});
after(async () => { await resetDb(); await disconnect(); });

describe("bed-count job: one row per organization per month", () => {
  test("saves occupied beds per property, the rates used and the amount", async () => {
    assert.deepEqual(await saveMonthlyBedCounts(JAN_1), { period: "2027-01", saved: 2 });

    const one = await rowOf(w.org, "2027-01");
    assert.equal(one.occupiedBeds, 2);
    assert.deepEqual(one.properties, [
      { id: w.A.id, name: "Hostel A", occupiedBeds: 1 },
      { id: w.B.id, name: "Hostel B", occupiedBeds: 1 },
    ]);
    assert.deepEqual(one.pricing, PRICING);
    assert.equal(one.amount, 499);
    assert.equal(one.status, "due");
    assert.equal(one.countedOn.toISOString().slice(0, 10), "2027-01-01");

    const two = await rowOf(x.org, "2027-01");
    assert.equal(two.occupiedBeds, 1);
    assert.deepEqual(two.properties, [{ id: x.X.id, name: "Hostel X", occupiedBeds: 1 }]);
  });

  test("running it twice leaves one unchanged row per organization", async () => {
    await saveMonthlyBedCounts(JAN_1);
    const first = await rows();

    // A resident moves in before the second run: the saved month must not pick that up.
    const { beds } = await makeRoom(w.A, "301", "single", ["A"]);
    await makeStudent(w.A, "Late arrival", { bed: beds[0] });
    assert.deepEqual(await saveMonthlyBedCounts(at("2027-01-01")), { period: "2027-01", saved: 0 });
    assert.deepEqual(await saveMonthlyBedCounts(at("2027-01-20")), { period: "2027-01", saved: 0 });

    assert.deepEqual(await rows(), first);
  });

  test("two runs at the same moment still save one row each", async () => {
    await Promise.all([saveMonthlyBedCounts(JAN_1), saveMonthlyBedCounts(JAN_1), saveMonthlyBedCounts(JAN_1)]);
    assert.equal((await rows()).length, 2);
  });

  test("through runJob, a second run the same day is skipped and the rows stay", async () => {
    assert.equal(JOBS["bed-count"].cron, "15 0 * * *");
    const result = await runJob("bed-count");
    assert.equal(result.saved, 2);
    const before = await rows();
    assert.deepEqual(await runJob("bed-count"), { skipped: "already ran in this slot" });
    assert.equal((await runJob("bed-count", { force: true })).saved, 0);
    assert.deepEqual(await rows(), before);
  });

  test("a later change to the rates does not change a saved month", async () => {
    await saveMonthlyBedCounts(JAN_1);
    const saved = await rowOf(w.org, "2027-01");
    const original = { ...PRICING };
    try {
      Object.assign(PRICING, { firstRate: 30, minimum: 999 });
      await saveMonthlyBedCounts(at("2027-01-15"));
      const { data } = (await (await as(w.users.owner)).get("/settings/plan")).body;
      assert.equal(data.monthlyAmount, 999); // today's estimate uses the new rates
      assert.equal(data.months[0].amount, 499); // the saved month keeps the old ones
      assert.deepEqual(data.months[0].pricing, original);
      assert.deepEqual(await rowOf(w.org, "2027-01"), saved);
    } finally {
      Object.assign(PRICING, original);
    }
  });
});

describe("bed-count job: late runs and who is left out", () => {
  test("a run after downtime on the 1st saves the month with the day it really counted", async () => {
    await saveMonthlyBedCounts(at("2027-01-03"));
    assert.equal((await rowOf(w.org, "2027-01")).countedOn.toISOString().slice(0, 10), "2027-01-03");
  });

  test("a month that was missed completely is not filled in later", async () => {
    await saveMonthlyBedCounts(FEB_1);
    assert.deepEqual((await rows()).map((r) => r.period), ["2027-02", "2027-02"]);
  });

  test("an organization that joined during the month is first counted the next month", async () => {
    const late = await makeOrg("Joined mid-January");
    await prisma.organization.update({ where: { id: late.id }, data: { createdAt: new Date("2027-01-12T06:00:00Z") } });
    await makeUser(late, "owner", "New Owner", { email: "owner@new-hostel.in" });

    await saveMonthlyBedCounts(at("2027-01-13"));
    assert.equal(await rowOf(late, "2027-01"), null);
    await saveMonthlyBedCounts(FEB_1);
    assert.equal((await rowOf(late, "2027-02")).status, "due");
  });

  test("joining at 00:05 IST on the 1st counts as joining that month", async () => {
    // Still 31 December in UTC, but already 1 January in APP_TIMEZONE.
    await prisma.organization.update({ where: { id: x.org.id }, data: { createdAt: new Date(Date.parse("2027-01-01T00:05:00+05:30")) } });
    await saveMonthlyBedCounts(JAN_1);
    assert.equal(await rowOf(x.org, "2027-01"), null);
    assert.ok(await rowOf(w.org, "2027-01"));
  });

  test("an offboarded organization (no active user) is left out", async () => {
    await prisma.user.updateMany({ where: { orgId: x.org.id }, data: { disabledAt: new Date() } });
    await saveMonthlyBedCounts(JAN_1);
    assert.equal(await rowOf(x.org, "2027-01"), null);
    assert.ok(await rowOf(w.org, "2027-01"));
  });

  test("demo, exempt and free-period organizations are saved but not charged", async () => {
    const demo = await makeOrg("Demo Hostels");
    await prisma.organization.update({ where: { id: demo.id }, data: { createdAt: new Date("2026-06-01T00:00:00Z") } });
    await makeUser(demo, "owner", "Demo Owner", { email: "owner@demo.com" });
    await prisma.organization.update({ where: { id: x.org.id }, data: { billingExempt: true } });
    await prisma.organization.update({ where: { id: w.org.id }, data: { freeUntil: new Date("2027-01-31") } });

    await saveMonthlyBedCounts(JAN_1);
    assert.equal((await rowOf(demo, "2027-01")).status, "exempt");
    assert.equal((await rowOf(x.org, "2027-01")).status, "exempt");
    const free = await rowOf(w.org, "2027-01");
    assert.equal(free.status, "free");
    assert.equal(free.amount, 499); // what it would have come to

    await saveMonthlyBedCounts(FEB_1);
    assert.equal((await rowOf(w.org, "2027-02")).status, "due");
  });
});

describe("billingStatus", () => {
  const org = (extra = {}) => ({ billingExempt: false, freeUntil: null, users: [{ email: "owner@hostel.in" }], ...extra });
  test("due, custom, free and exempt", () => {
    assert.equal(billingStatus(org(), "2027-01", 499), "due");
    assert.equal(billingStatus(org(), "2027-01", null), "custom");
    assert.equal(billingStatus(org({ freeUntil: new Date("2027-01-01") }), "2027-01", 499), "free");
    assert.equal(billingStatus(org({ freeUntil: new Date("2026-12-31") }), "2027-01", 499), "due");
    assert.equal(billingStatus(org({ billingExempt: true, freeUntil: new Date("2027-12-31") }), "2027-01", 499), "exempt");
  });
  test("demo only when every owner is a demo account", () => {
    assert.equal(billingStatus(org({ users: [{ email: "owner@demo.com" }, { email: "x@example.test" }] }), "2027-01", 499), "exempt");
    assert.equal(billingStatus(org({ users: [{ email: "owner@demo.com" }, { email: "real@hostel.in" }] }), "2027-01", 499), "due");
    assert.equal(billingStatus(org({ users: [] }), "2027-01", 499), "due");
  });
});

describe("GET /settings/plan: past months", () => {
  test("an owner sees their own months, newest first, and nobody else's", async () => {
    await saveMonthlyBedCounts(JAN_1);
    await saveMonthlyBedCounts(FEB_1);

    const mine = (await (await as(w.users.owner)).get("/settings/plan")).body.data.months;
    assert.deepEqual(mine.map((m) => m.period), ["2027-02", "2027-01"]);
    assert.deepEqual(mine[1], {
      period: "2027-01", countedOn: "2027-01-01", occupiedBeds: 2,
      properties: [{ id: w.A.id, name: "Hostel A", occupiedBeds: 1 }, { id: w.B.id, name: "Hostel B", occupiedBeds: 1 }],
      pricing: PRICING, amount: 499, status: "due",
    });
    assert.ok(!JSON.stringify(mine).includes(x.X.id));

    const theirs = (await (await as(x.users.ownerX)).get("/settings/plan")).body.data.months;
    assert.equal(theirs.length, 2);
    assert.ok(theirs.every((m) => m.properties.every((p) => p.id === x.X.id)));
  });

  test("a new owner has no months yet", async () => {
    const { data } = (await (await as(w.users.owner)).get("/settings/plan")).body;
    assert.deepEqual(data.months, []);
  });

  test("managers and students cannot see them", async () => {
    await saveMonthlyBedCounts(JAN_1);
    for (const u of [w.users.managerA, w.users.studentA, x.users.managerX]) {
      assert.equal((await (await as(u)).get("/settings/plan")).status, 403);
    }
  });
});

describe("MonthlyBedCount: database rules", () => {
  const base = () => ({ orgId: w.org.id, period: "2027-01", countedOn: new Date("2027-01-01"), occupiedBeds: 2, properties: [], pricing: PRICING, amount: 499, status: "due" });
  test("one row per organization and month", async () => {
    await prisma.monthlyBedCount.create({ data: base() });
    await assert.rejects(prisma.monthlyBedCount.create({ data: base() }), (e) => e.code === "P2002");
  });
  test("rejects a bad status, period or a negative count", async () => {
    for (const bad of [{ status: "paid" }, { period: "2027-13" }, { period: "Jan 2027" }, { occupiedBeds: -1 }, { amount: -5 }]) {
      await assert.rejects(prisma.monthlyBedCount.create({ data: { ...base(), ...bad } }), /check constraint|violates/i, JSON.stringify(bad));
    }
  });
});
