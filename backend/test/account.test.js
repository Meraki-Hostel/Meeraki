import "./helpers/env.js";
import { describe, test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { prisma, resetDb, seedWorld, seedOtherOrg, disconnect } from "./helpers/db.js";
import { as, api } from "./helpers/api.js";

let w;
let other;
beforeEach(async () => {
  await resetDb();
  w = await seedWorld();
  other = await seedOtherOrg();
});
after(disconnect);

const request = async (user) => (await as(user)).post("/account/deletion-request");
const recipients = async () => (await prisma.notification.findMany({ where: { title: "Account deletion requested" } })).map((n) => n.recipientUserId).sort();

describe("POST /account/deletion-request", () => {
  test("a resident's request reaches their hostel's manager and the owner, and is logged", async () => {
    const res = await request(w.users.studentA);
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.data.alreadyRequested, false);
    assert.ok(res.body.data.requestedAt);

    assert.deepEqual(await recipients(), [w.users.owner.id, w.users.managerA.id].sort(), "not manager B, not the other organization");
    const notes = await prisma.notification.findMany({ where: { title: "Account deletion requested" } });
    assert.equal(notes.find((n) => n.recipientUserId === w.users.managerA.id).link, `/manager/students/${w.residentA.id}`);
    assert.equal(notes.find((n) => n.recipientUserId === w.users.owner.id).link, `/owner/properties/${w.A.id}`);

    const logs = await prisma.activityLog.findMany();
    assert.equal(logs.length, 1);
    assert.equal(logs[0].orgId, w.org.id);
    assert.equal(logs[0].propertyId, w.A.id);
    assert.equal(logs[0].category, "student");
    assert.match(logs[0].message, /asked for their account and data to be deleted/);
  });

  test("nothing is deleted: the account still signs in", async () => {
    await request(w.users.studentA);
    assert.ok(await prisma.user.findUnique({ where: { id: w.users.studentA.id } }));
    const again = await request(w.users.studentA);
    assert.equal(again.status, 200);
  });

  test("asking again within 30 days does not notify anyone twice", async () => {
    const first = await request(w.users.studentA);
    const second = await request(w.users.studentA);
    assert.equal(second.status, 200);
    assert.equal(second.body.data.alreadyRequested, true);
    assert.equal(second.body.data.requestedAt, first.body.data.requestedAt);
    assert.equal((await recipients()).length, 2);
    assert.equal(await prisma.activityLog.count(), 1);
  });

  test("the activity log names the person but never holds their email", async () => {
    await request(w.users.studentA);
    await request(w.users.managerA);
    const emails = [w.users.studentA.email, w.users.managerA.email];
    for (const log of await prisma.activityLog.findMany()) {
      for (const email of emails) assert.equal(log.message.includes(email), false, `"${log.message}" should not hold ${email}`);
    }
  });

  test("a changed name or email within 30 days is still the same request", async () => {
    await request(w.users.studentA);
    await prisma.user.update({ where: { id: w.users.studentA.id }, data: { name: "Renamed", email: "renamed@example.com" } });
    const again = await request(w.users.studentA);
    assert.equal(again.status, 200);
    assert.equal(again.body.data.alreadyRequested, true);
    assert.equal(await prisma.activityLog.count(), 1);
  });

  test("a manager's repeat is caught too, and one manager doesn't block another", async () => {
    await request(w.users.managerA);
    assert.equal((await request(w.users.managerA)).body.data.alreadyRequested, true);
    const other = await request(w.users.managerB);
    assert.equal(other.status, 201);
    assert.equal(other.body.data.alreadyRequested, false);
  });

  test("two requests at once still notify only once", async () => {
    await Promise.all([request(w.users.studentA), request(w.users.studentA)]);
    assert.equal(await prisma.activityLog.count(), 1);
    assert.equal((await recipients()).length, 2);
  });

  test("a request older than 30 days does not block a new one", async () => {
    await request(w.users.studentA);
    await prisma.activityLog.updateMany({ data: { createdAt: new Date(Date.now() - 31 * 864e5) } });
    const res = await request(w.users.studentA);
    assert.equal(res.status, 201);
    assert.equal(await prisma.activityLog.count(), 2);
  });

  test("a manager's request goes to the owners only", async () => {
    const res = await request(w.users.managerA);
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.deepEqual(await recipients(), [w.users.owner.id]);
    const log = await prisma.activityLog.findFirst();
    assert.equal(log.category, "staff");
    assert.equal(log.orgId, w.org.id);
  });

  test("another organization's request stays in that organization", async () => {
    await request(other.users.studentX);
    assert.deepEqual(await recipients(), [other.users.managerX.id, other.users.ownerX.id].sort());
    assert.equal(await prisma.activityLog.count({ where: { orgId: w.org.id } }), 0);
  });

  test("an owner is told to contact the StayPookie team instead", async () => {
    const res = await request(w.users.owner);
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, "FORBIDDEN");
    assert.equal(await prisma.notification.count(), 0);
    assert.equal(await prisma.activityLog.count(), 0);
  });

  test("needs a signed-in user", async () => {
    const res = await api().post("/account/deletion-request");
    assert.equal(res.status, 401);
  });
});
