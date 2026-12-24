import "./helpers/env.js";
import { describe, test, beforeEach, afterEach, after } from "node:test";
import assert from "node:assert/strict";
import { prisma, resetDb, seedWorld, disconnect } from "./helpers/db.js";
import { env } from "../src/config/env.js";
import { outbox } from "../src/services/mail.js";
import { sendWeeklyDigest, digestEmail } from "../src/jobs/digest.js";
import { runJob, JOBS } from "../src/jobs/index.js";

const DAY = 864e5;
let w;

const notify = (user, title, { daysAgo = 1, read = false } = {}) =>
  prisma.notification.create({
    data: { recipientUserId: user.id, title, body: `${title} details`, category: "system", read, createdAt: new Date(Date.now() - daysAgo * DAY) },
  });
const setDigest = (user, on) =>
  prisma.user.update({ where: { id: user.id }, data: { preferences: { emailDigest: on, smsAlerts: false, compactTables: false } } });
const recipients = () => outbox.map((m) => m.to).sort();

beforeEach(async () => {
  await resetDb();
  w = await seedWorld();
  outbox.length = 0;
  env.mail.mode = "console";
});
afterEach(() => { env.mail.mode = "console"; });
after(async () => { await resetDb(); await disconnect(); });

describe("weekly email digest", () => {
  test("emails each user with the switch on and something unread from the last 7 days", async () => {
    const { studentA, managerA } = w.users;
    await notify(studentA, "Rent due soon");
    await notify(studentA, "Complaint updated", { daysAgo: 3 });
    await notify(managerA, "New leave request");

    const result = await sendWeeklyDigest();

    assert.deepEqual(result, { sent: 2, failed: 0 });
    assert.deepEqual(recipients(), [managerA.email, studentA.email].sort());
    const mail = outbox.find((m) => m.to === studentA.email);
    assert.equal(mail.subject, "You have 2 unread updates on StayPookie");
    assert.match(mail.text, /Rent due soon/);
    assert.match(mail.text, /Complaint updated/);
    assert.match(mail.text, /\/notifications/);
  });

  test("users who turned the switch off get nothing", async () => {
    const { studentA, studentB } = w.users;
    await setDigest(studentA, false);
    await notify(studentA, "Rent due soon");
    await notify(studentB, "Rent due soon");

    assert.deepEqual(await sendWeeklyDigest(), { sent: 1, failed: 0 });
    assert.deepEqual(recipients(), [studentB.email]);
  });

  test("read, older than a week, or nothing at all: no email", async () => {
    const { studentA, studentB } = w.users;
    await notify(studentA, "Already read", { read: true });
    await notify(studentB, "Last month", { daysAgo: 8 });

    assert.deepEqual(await sendWeeklyDigest(), { sent: 0, failed: 0 });
    assert.equal(outbox.length, 0);
  });

  test("only unread items are listed when some have been read", async () => {
    const { studentA } = w.users;
    await notify(studentA, "Still unread");
    await notify(studentA, "Seen already", { read: true });

    await sendWeeklyDigest();

    assert.equal(outbox.length, 1);
    assert.match(outbox[0].subject, /1 unread update on/);
    assert.match(outbox[0].text, /Still unread/);
    assert.doesNotMatch(outbox[0].text, /Seen already/);
  });

  test("disabled accounts get nothing", async () => {
    const { managerA } = w.users;
    await prisma.user.update({ where: { id: managerA.id }, data: { disabledAt: new Date() } });
    await notify(managerA, "New leave request");

    assert.deepEqual(await sendWeeklyDigest(), { sent: 0, failed: 0 });
    assert.equal(outbox.length, 0);
  });

  test("nothing is sent when email is not set up", async () => {
    await notify(w.users.studentA, "Rent due soon");
    env.mail.mode = "disabled";

    const result = await sendWeeklyDigest();

    assert.equal(result.sent, 0);
    assert.match(result.skipped, /not set up/);
    assert.equal(outbox.length, 0);
  });

  test("a long week is cut short with a count of the rest", () => {
    const items = Array.from({ length: 20 }, (_, i) => ({ title: `Item ${i + 1}`, body: "x", createdAt: new Date() }));
    const mail = digestEmail({ name: "Asha", email: "asha@example.test" }, items);
    assert.equal(mail.subject, "You have 20 unread updates on StayPookie");
    assert.match(mail.text, /Item 15\b/);
    assert.doesNotMatch(mail.text, /Item 16\b/);
    assert.match(mail.text, /…and 5 more\./);
  });

  test("runs as the `digest` job, Mondays in APP_TIMEZONE, once per slot", async () => {
    assert.equal(JOBS.digest.cron, "0 8 * * 1");
    await notify(w.users.studentA, "Rent due soon");

    assert.deepEqual(await runJob("digest"), { sent: 1, failed: 0 });
    assert.deepEqual(await runJob("digest"), { skipped: "already ran in this slot" });
    assert.equal(outbox.length, 1);
  });
});
