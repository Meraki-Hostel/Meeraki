import "./helpers/env.js";
import { describe, test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { prisma, resetDb, seedWorld, seedOtherOrg, makeStudent, makeUser, disconnect } from "./helpers/db.js";
import { api, as } from "./helpers/api.js";
import { publishPage } from "./helpers/hostelPage.js";
import { env, configProblems } from "../src/config/env.js";
import { outbox } from "../src/services/mail.js";
import { reportLimiter } from "../src/middleware/rateLimit.js";
import { JOBS } from "../src/jobs/index.js";
import { decide } from "../src/modules/reviews/review.reports.js";

let w; let x; let owner; let student;
const anon = api();
const TEXT = "Clean rooms and good food, but the wifi is slow at night.";
beforeEach(async () => {
  env.reviews.enabled = true;
  await resetDb();
  for (const ip of ["::ffff:127.0.0.1", "127.0.0.1", "::1"]) await reportLimiter.resetKey(ip);
  w = await seedWorld();
  x = await seedOtherOrg();
  owner = await as(w.users.owner);
  student = await as(w.users.studentA);
  await settledIn(w.residentA, w.chargeA);
  await publishPage(owner, w.A.id);
  assert.equal((await turn(true)).status, 200);
});
after(async () => { env.reviews.enabled = true; await resetDb(); await disconnect(); });

const daysAgo = (n) => new Date(Date.now() - n * 864e5);
const payRent = (c, amount = c.amount) => prisma.payment.create({ data: { chargeId: c.id, studentId: c.studentId, propertyId: c.propertyId, amount, method: "cash", paidOn: new Date(), reference: "x", receiptNo: `T-${c.id}-${amount}`, status: "captured", recordedBy: "t" } });
/** Here for 40 days with one rent paid in full: allowed to write a review. */
async function settledIn(s, charge) {
  await prisma.studentProfile.update({ where: { id: s.id }, data: { joinedOn: daysAgo(40), createdAt: daysAgo(40) } });
  await payRent(charge ?? await prisma.rentCharge.create({ data: { studentId: s.id, propertyId: s.propertyId, period: "2026-01", amount: 9500, dueDate: new Date("2026-01-05") } }));
}
const turn = (on, client = owner) => client.put(`/reviews/property/${w.A.id}`, { on });
const write = (client = student, body = {}) => client.put("/reviews/me", { rating: 4, comment: TEXT, ...body });
const page = async () => (await anon.get("/public/hostels/hostel-a")).body.data;
const addReviews = (n, rating = 5) => prisma.review.createMany({ data: Array.from({ length: n }, () => ({ propertyId: w.A.id, rating, comment: TEXT })) });
const leave = async (id) => {
  await prisma.bed.updateMany({ where: { studentId: id }, data: { status: "available", studentId: null } });
  await prisma.studentProfile.update({ where: { id }, data: { status: "moved_out", bedId: null, roomId: null } });
};

describe("reviews: who can write", () => {
  test("a resident's review is public at once, without a name, room or exact date", async () => {
    assert.equal((await write()).status, 200);
    const { reviews } = await page();
    assert.equal(reviews.count, 1);
    const [r] = reviews.items;
    assert.deepEqual(Object.keys(r).sort(), ["comment", "id", "month", "rating", "stay"]);
    assert.deepEqual([r.rating, r.comment, r.stay], [4, TEXT, "current"]);
    const seen = JSON.stringify([reviews, (await owner.get(`/reviews/property/${w.A.id}`)).body.data]);
    for (const secret of [w.residentA.id, w.residentA.name, w.residentA.studentCode, w.users.studentA.id]) assert.ok(!seen.includes(secret));
    const alert = await prisma.notification.findFirst({ where: { recipientUserId: w.users.owner.id, title: "New review" } });
    assert.ok(alert && !alert.body.includes(w.residentA.name));
  });

  test("one review per stay: writing again changes it and drops the old reply; two at once make one", async () => {
    await Promise.all([write(), write(), write()]);
    assert.equal(await prisma.review.count(), 1);
    const { id } = await prisma.review.findFirst();
    await owner.put(`/reviews/${id}/reply`, { reply: "We are upgrading the wifi." });
    assert.equal((await page()).reviews.items[0].reply, "We are upgrading the wifi.");
    await write(student, { rating: 5 });
    const { reviews } = await page();
    assert.deepEqual([reviews.count, reviews.items[0].rating, reviews.items[0].reply], [1, 5, undefined]);
  });

  test("past residents can; staff, other hostels' residents, people not here yet and visitors cannot", async () => {
    await leave(w.residentA.id);
    assert.equal((await write()).status, 200);
    assert.equal((await page()).reviews.items[0].stay, "past");

    const waiting = await as(await makeUser(w.org, "student", "Waiting", { propertyId: w.A.id, studentId: w.waitlistA.id }));
    assert.equal((await write(waiting)).status, 403);
    assert.equal((await waiting.get("/reviews/me")).body.data.available, false);
    const soon = await makeStudent(w.A, "Soon", { bed: w.roomA2.beds[0] });
    await prisma.studentProfile.update({ where: { id: soon.id }, data: { joinedOn: new Date(Date.now() + 5 * 864e5) } });
    assert.equal((await write(await as(await makeUser(w.org, "student", "Soon", { propertyId: w.A.id, studentId: soon.id })))).status, 403);

    assert.equal((await write(await as(w.users.studentB))).status, 409, "their hostel has no reviews on");
    for (const c of [owner, await as(w.users.managerA)]) assert.equal((await write(c)).status, 403);
    assert.equal((await write(anon)).status, 401);
    assert.equal((await page()).reviews.count, 1);
  });

  test("needs 30 days here, counted from when the record was made too, and one rent paid in full", async () => {
    const s = await makeStudent(w.A, "New", { bed: w.roomA2.beds[0] });
    const c = await as(await makeUser(w.org, "student", "New", { propertyId: w.A.id, studentId: s.id }));
    const set = (joined, created) => prisma.studentProfile.update({ where: { id: s.id }, data: { joinedOn: daysAgo(joined), createdAt: daysAgo(created) } });
    const allowed = async () => [(await c.get("/reviews/me")).body.data.available, (await write(c)).status];
    const rent = await prisma.rentCharge.create({ data: { studentId: s.id, propertyId: w.A.id, period: "2026-01", amount: 9500, dueDate: new Date("2026-01-05") } });

    await set(40, 40);
    assert.deepEqual(await allowed(), [false, 403], "no rent paid");
    await payRent(rent, 9000);
    assert.deepEqual(await allowed(), [false, 403], "part of the rent");
    await payRent(rent, 500);
    await set(400, 5);
    assert.deepEqual(await allowed(), [false, 403], "a backdated joining date does not help");
    await set(20, 40);
    assert.deepEqual(await allowed(), [false, 403], "joined 20 days ago");
    await set(31, 31);
    assert.deepEqual(await allowed(), [true, 200]);

    await prisma.payment.deleteMany({ where: { studentId: s.id } });
    assert.deepEqual(await allowed(), [true, 200], "a review already written can still be changed");
  });

  test("a rent covered only by a credit does not count as paid", async () => {
    await prisma.payment.deleteMany({ where: { studentId: w.residentA.id } });
    await prisma.rentCharge.update({ where: { id: w.chargeA.id }, data: { credit: w.chargeA.amount } });
    assert.equal((await write()).status, 403);
  });

  test("needs 1 to 5 stars and a real sentence; the writer can delete it", async () => {
    const bad = await write(student, { rating: 6, comment: "ok" });
    assert.deepEqual(Object.keys(bad.body.error.fieldErrors).sort(), ["comment", "rating"]);
    await write();
    assert.equal((await student.delete("/reviews/me")).body.data.review, undefined);
    assert.equal((await page()).reviews.count, 0);
  });
});

describe("reviews: what the hostel can and cannot do", () => {
  test("only the owner turns reviews on or off, for all of them together", async () => {
    await write();
    for (const [c, code] of [[await as(w.users.managerA), 403], [student, 403], [await as(x.users.ownerX), 404]]) {
      assert.equal((await turn(false, c)).status, code);
      assert.equal((await c.get(`/reviews/property/${w.A.id}`)).status, code);
    }
    await turn(false);
    assert.equal((await page()).reviews, undefined);
    assert.equal((await write()).status, 409);
    await turn(true);
    assert.equal((await page()).reviews.count, 1);
  });

  test("the owner can reply, but no route changes or hides one review", async () => {
    await write();
    const { id } = await prisma.review.findFirst();
    assert.equal((await (await as(x.users.ownerX)).put(`/reviews/${id}/reply`, { reply: "x" })).status, 404);
    assert.equal((await (await as(w.users.managerA)).put(`/reviews/${id}/reply`, { reply: "x" })).status, 403);
    assert.equal((await owner.put(`/reviews/${id}/reply`, { reply: "Thank you.", rating: 5, comment: "Great!", removedAt: "2026-01-01" })).status, 200);
    const row = await prisma.review.findUnique({ where: { id } });
    assert.deepEqual([row.rating, row.comment, row.removedAt, row.reply], [4, TEXT, null, "Thank you."]);
    for (const m of ["patch", "delete", "put"]) assert.equal((await owner[m](`/reviews/${id}`, { comment: "x" })).status, 404);
    assert.equal((await owner.put(`/reviews/${id}/reply`, { reply: "" })).body.data.items[0].reply, undefined);
  });

  test("closing the writer's account keeps the review and unties it from the person", async () => {
    await write();
    await leave(w.residentA.id);
    assert.equal((await owner.post(`/students/${w.residentA.id}/close-account`)).status, 200);
    const { reviews } = await page();
    assert.deepEqual([reviews.count, reviews.items[0].stay], [1, "past"]);
    assert.equal((await prisma.review.findFirst()).studentId, null);
  });

  test("an average needs 10 reviews, and private feedback is never published", async () => {
    await prisma.feedback.create({ data: { propertyId: w.A.id, studentId: w.residentA.id, category: "food", rating: 1, comment: "PRIVATE words to the office" } });
    await addReviews(9);
    let { reviews } = await page();
    assert.deepEqual([reviews.count, reviews.average, reviews.minForAverage], [9, undefined, 10]);
    await write(student, { rating: 1 });
    ({ reviews } = await page());
    assert.deepEqual([reviews.count, reviews.average], [10, 4.6]);
    assert.ok(!JSON.stringify(await page()).includes("PRIVATE"));
  });
});

describe("reviews: invitations", () => {
  const invites = () => prisma.notification.findMany({ where: { title: { startsWith: "How is" } } });
  test("everyone is asked once, as soon as they may write: when reviews are turned on, or later, even after leaving", async () => {
    assert.deepEqual((await invites()).map((n) => n.recipientUserId), [w.users.studentA.id], "residents of this hostel only");
    const fresh = await makeStudent(w.A, "Fresh", { bed: w.roomA2.beds[0] });
    await prisma.studentProfile.update({ where: { id: fresh.id }, data: { joinedOn: new Date() } });
    const freshUser = await makeUser(w.org, "student", "Fresh", { propertyId: w.A.id, studentId: fresh.id });
    await JOBS["review-invites"].run();
    assert.equal((await invites()).length, 1);
    await leave(fresh.id);
    await JOBS["review-invites"].run();
    assert.equal((await invites()).length, 1, "leaving early does not make them eligible");
    await settledIn(fresh);
    await Promise.all([JOBS["review-invites"].run(), JOBS["review-invites"].run()]);
    await turn(false); await turn(true);
    assert.deepEqual((await invites()).map((n) => n.recipientUserId).sort(), [w.users.studentA.id, freshUser.id].sort());
    assert.ok((await invites()).every((n) => !/reward|₹|off your rent/i.test(`${n.title}${n.body}`)));
  });
});

describe("reviews: reports", () => {
  const send = (id, body = { reason: "false_claim", details: "Never lived here" }) => anon.post(`/public/reviews/${id}/report`, body);
  test("a report reaches the team; the review stays up until they decide; removal needs a reason", async () => {
    await write();
    const { id } = await prisma.review.findFirst();
    const mails = outbox.length;
    assert.equal((await send(id, { reason: "nope" })).status, 422);
    assert.equal((await send("unknown")).status, 404);
    assert.deepEqual((await send(id)).body.data, { received: true });
    await send(id, { reason: "abusive" });
    assert.equal(outbox.length, mails + 2);
    assert.equal(outbox.at(-1).to, "team@example.test");
    assert.ok(!outbox.at(-1).text.includes(w.residentA.name));
    assert.equal((await page()).reviews.count, 1);

    const [first] = await prisma.reviewReport.findMany({ orderBy: { createdAt: "asc" } });
    await assert.rejects(decide(first.id, { remove: true, why: " " }), /reason/);
    await decide(first.id, { remove: true, why: "Rule 2: names a person" });
    assert.equal((await page()).reviews.count, 0);
    assert.equal(await prisma.reviewReport.count({ where: { decidedAt: null } }), 0);
    assert.equal((await student.get("/reviews/me")).body.data.review.removedWhy, "Rule 2: names a person");
    assert.equal((await write()).status, 409, "it can't be posted again");
    await student.delete("/reviews/me");
    assert.equal((await write()).status, 409);
    assert.equal((await send(id)).status, 404);
  });

  test("the team's command lists and keeps", async () => {
    await write();
    await send((await prisma.review.findFirst()).id);
    const run = (...args) => promisify(execFile)(process.execPath, ["src/modules/reviews/reports.cli.js", ...args], { cwd: fileURLToPath(new URL("..", import.meta.url)), env: process.env });
    assert.match((await run()).stdout, /Never lived here[\s\S]*1 open report/);
    const { id } = await prisma.reviewReport.findFirst();
    assert.match((await run("keep", id, "No rule broken")).stdout, /kept: No rule broken/);
    assert.match((await run()).stdout, /0 open reports/);
    assert.equal((await page()).reviews.count, 1);
  });
});

describe("reviews: the server switch", () => {
  test("while off, nothing is shown, written, asked or reported", async () => {
    await write();
    const { id } = await prisma.review.findFirst();
    env.reviews.enabled = false;
    assert.equal((await page()).reviews, undefined);
    assert.equal((await write()).status, 503);
    assert.equal((await turn(true)).status, 503);
    assert.equal((await student.get("/reviews/me")).body.data.available, false);
    assert.equal((await owner.get(`/reviews/property/${w.A.id}`)).body.data.enabled, false);
    assert.equal((await anon.post(`/public/reviews/${id}/report`, { reason: "abusive" })).status, 404);
    assert.equal(await JOBS["review-invites"].run().then((r) => r.invited), 0);
  });

  test("production needs somewhere to send reports before reviews can be on", () => {
    const has = (reviews) => configProblems({ ...env, reviews }, true).some((p) => p.includes("REVIEW_REPORTS_EMAIL"));
    assert.equal(has({ enabled: true, reportsEmail: "" }), true);
    assert.equal(has({ enabled: true, reportsEmail: "a@b.co" }), false);
    assert.equal(has({ enabled: false, reportsEmail: "" }), false);
  });
});
