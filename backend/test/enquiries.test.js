import "./helpers/env.js";
import { describe, test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { prisma, resetDb, seedWorld, seedOtherOrg, makeStudent, disconnect } from "./helpers/db.js";
import { api, as } from "./helpers/api.js";
import { publishPage } from "./helpers/hostelPage.js";
import { enquiryLimiter } from "../src/middleware/rateLimit.js";
import { JOBS } from "../src/jobs/index.js";
import { currentPeriod } from "../src/utils/money.js";

let w; let x; let owner; let manager;
const anon = api();
const resetLimit = async () => { for (const ip of ["::ffff:127.0.0.1", "127.0.0.1", "::1"]) await enquiryLimiter.resetKey(ip); };
beforeEach(async () => {
  await resetDb();
  await resetLimit();
  w = await seedWorld();
  x = await seedOtherOrg();
  owner = await as(w.users.owner);
  manager = await as(w.users.managerA);
  await publishPage(owner, w.A.id);
});
after(async () => { await resetDb(); await disconnect(); });

const form = (extra = {}) => ({ name: "Ravi Kumar", phone: "98111 22233", filledBy: "adult", moveInMonth: "2027-01", budget: 9000, ...extra });
const send = (extra, slug = "hostel-a") => anon.post(`/public/hostels/${slug}/enquiries`, form(extra));
const listOf = async (client, query) => (await client.get("/enquiries", query)).body.data;
const only = async () => (await listOf(manager))[0];

describe("enquiries: the public form", () => {
  test("reaches the right hostel only, with its source, and alerts manager and owner without personal data", async () => {
    const res = await send({ source: "qr" });
    assert.equal(res.status, 201);
    assert.deepEqual(res.body.data, { received: true });

    const [e] = await listOf(manager);
    assert.equal(e.name, "Ravi Kumar");
    assert.equal(e.phone, "9811122233");
    assert.equal(e.source, "qr");
    assert.equal(e.status, "new");
    assert.equal(e.propertyId, w.A.id);
    assert.equal((await listOf(await as(w.users.managerB))).length, 0);

    const alerts = await prisma.notification.findMany({ where: { category: "enquiry" } });
    assert.deepEqual(alerts.map((n) => [n.recipientUserId, n.link]).sort(), [[w.users.managerA.id, "/manager/enquiries"], [w.users.owner.id, "/owner/enquiries"]].sort());
    assert.ok(alerts.every((n) => !/Ravi|98111/.test(`${n.title} ${n.body}`)));
  });

  test("asks for a real name, mobile number and who is asking; the rest is optional", async () => {
    const bad = await send({ name: " ", phone: "12345", filledBy: undefined, moveInMonth: "2027-13", budget: 10 });
    assert.equal(bad.status, 422);
    assert.deepEqual(Object.keys(bad.body.error.fieldErrors).sort(), ["budget", "filledBy", "moveInMonth", "name", "phone"]);
    assert.equal((await send({ moveInMonth: undefined, budget: undefined, filledBy: "parent" })).status, 201);
    assert.equal((await only()).filledBy, "parent");
  });

  test("a visitor cannot claim another source, status or resident", async () => {
    await send({ source: "referral", status: "moved_in", studentId: w.residentA.id });
    const e = await only();
    assert.equal(e.source, "page");
    assert.equal(e.status, "new");
    assert.equal(e.studentId, undefined);
  });

  test("sending again updates the open enquiry instead of adding one, and looks the same to the sender", async () => {
    const first = await send();
    const again = await send({ name: "Someone Else", phone: "+91 9811122233", budget: 12000 });
    assert.deepEqual(again.body.data, first.body.data);
    const rows = await listOf(manager);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].name, "Ravi Kumar");
    assert.equal(rows[0].budget, 12000);
    assert.equal(await prisma.notification.count({ where: { category: "enquiry", recipientUserId: w.users.managerA.id } }), 1);
  });

  test("five submissions at the same moment make one enquiry", async () => {
    await Promise.all(Array.from({ length: 5 }, () => send()));
    assert.equal(await prisma.enquiry.count(), 1);
  });

  test("someone who said no can ask again later", async () => {
    await send();
    await manager.patch(`/enquiries/${(await only()).id}`, { status: "not_interested" });
    await send();
    assert.equal((await listOf(manager)).length, 2);
  });

  test("bots that fill the hidden field get a normal answer and nothing is saved", async () => {
    const res = await send({ website: "http://spam.example" });
    assert.equal(res.status, 201);
    assert.equal(await prisma.enquiry.count(), 0);
  });

  test("is refused for an unpublished hostel and after too many tries", async () => {
    assert.equal((await send({}, "nope")).status, 404);
    await owner.post(`/hostel-pages/${w.A.id}/publish`, { published: false });
    assert.equal((await send()).status, 404);
    await resetLimit();
    const codes = [];
    for (let i = 0; i < 11; i++) codes.push((await send()).status);
    assert.equal(codes.at(-1), 429);
    assert.equal(codes.filter((c) => c === 429).length, 1);
  });
});

describe("enquiries: the staff list", () => {
  test("managers see their hostel, owners their organization, residents and other organizations nothing", async () => {
    await send();
    const { id } = await only();
    assert.equal((await listOf(owner)).length, 1);
    assert.equal((await listOf(owner, { propertyId: w.B.id })).length, 0);
    const student = await as(w.users.studentA);
    const otherOwner = await as(x.users.ownerX);
    const managerB = await as(w.users.managerB);
    assert.equal((await anon.get("/enquiries")).status, 401);
    for (const [client, code] of [[student, 403], [managerB, 403], [otherOwner, 404]]) {
      assert.equal((await client.patch(`/enquiries/${id}`, { status: "contacted" })).status, code);
      assert.equal((await client.delete(`/enquiries/${id}`)).status, code);
      assert.equal((await client.get(`/enquiries/${id}/residents`)).status, code);
    }
    assert.equal((await student.get("/enquiries")).status, 403);
    assert.equal((await student.get("/enquiries/summary", { month: "2027-01" })).status, 403);
    assert.equal((await student.post("/enquiries", form({ source: "phone" }))).status, 403);
    assert.equal((await listOf(otherOwner)).length, 0);
    assert.equal((await otherOwner.get("/enquiries", { propertyId: w.A.id })).status, 404);
    assert.equal((await manager.get("/enquiries", { propertyId: w.B.id })).status, 403);
  });

  test("walk-ins and calls are added by hand; an open duplicate is refused", async () => {
    const add = (extra) => manager.post("/enquiries", form({ source: "walk_in", ...extra }));
    const res = await add();
    assert.equal(res.status, 201);
    assert.equal(res.body.data.addedBy, "Manager A");
    assert.equal((await add()).status, 409);
    assert.equal((await add({ source: "page", phone: "9811122244" })).status, 422);
    assert.equal((await owner.post("/enquiries", form({ source: "phone", phone: "9811122255" }))).status, 422, "an owner chooses the hostel");
    assert.equal((await owner.post("/enquiries", form({ source: "phone", phone: "9811122255", propertyId: x.X.id }))).status, 404);
    assert.equal((await owner.post("/enquiries", form({ source: "phone", phone: "9811122255", propertyId: w.B.id }))).body.data.propertyId, w.B.id);
  });

  test("records the first reply once, and stepping back undoes a wrong tap", async () => {
    await send();
    const { id } = await only();
    const to = async (status) => (await manager.patch(`/enquiries/${id}`, { status })).body.data;
    const contacted = await to("contacted");
    assert.ok(contacted.firstReplyAt);
    const visited = await to("visited");
    assert.equal(visited.firstReplyAt, contacted.firstReplyAt);
    assert.ok(visited.visitedAt);
    assert.ok((await to("not_interested")).visitedAt, "the visit still counts");
    assert.equal((await to("contacted")).visitedAt, undefined);
    assert.equal((await to("new")).firstReplyAt, undefined);
    assert.equal((await to("not_interested")).firstReplyAt, undefined, "junk was never answered");
  });

  test("moved in needs the resident; each resident counts once", async () => {
    await send();
    await send({ phone: "9811122244", name: "Aman" });
    const [b, a] = await listOf(manager);
    const move = (id, studentId) => manager.patch(`/enquiries/${id}`, { status: "moved_in", studentId });
    assert.equal((await move(a.id)).status, 422);
    assert.equal((await move(a.id, w.residentB.id)).status, 422, "a resident of another hostel");
    const res = await move(a.id, w.residentA.id);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.studentName, "Resident A");
    assert.ok(res.body.data.firstReplyAt);
    assert.equal((await move(b.id, w.residentA.id)).status, 422);
    assert.equal((await move(a.id, w.waitlistA.id)).status, 409);
    assert.equal((await manager.delete(`/enquiries/${a.id}`)).status, 409);
    assert.equal((await manager.patch(`/enquiries/${a.id}`, { status: "visited" })).body.data.studentId, undefined, "undo unlinks");
  });

  test("the resident with the same number, or the guardian's, is offered first", async () => {
    const s = await makeStudent(w.A, "Zed");
    await prisma.studentProfile.update({ where: { id: s.id }, data: { guardianPhone: "+91 98111 22233" } });
    await send({ filledBy: "parent" });
    const { body } = await manager.get(`/enquiries/${(await only()).id}/residents`);
    assert.deepEqual([body.data[0].name, body.data[0].likely], ["Zed", true]);
    assert.ok(body.data.slice(1).every((r) => !r.likely));
  });

  test("admitting a resident from an enquiry links the two; a wrong enquiry admits nobody", async () => {
    await send();
    const { id } = await only();
    const admit = (enquiryId, phone) => manager.post("/students", {
      name: "Ravi Kumar", email: `ravi${phone}@example.test`, phone, gender: "male", dob: "2006-01-01", college: "LU", course: "BCom", year: 1,
      joinedOn: "2027-01-01", monthlyRent: 9000, sendInvite: false, enquiryId,
    });
    const before = await prisma.studentProfile.count();
    assert.equal((await admit("nope", "9811122266")).status, 422);
    assert.equal(await prisma.studentProfile.count(), before);
    const res = await admit(id, "9811122233");
    assert.equal(res.status, 201);
    const e = await only();
    assert.equal(e.status, "moved_in");
    assert.equal(e.studentId, res.body.data.id);
  });
});

describe("enquiries: monthly numbers and privacy", () => {
  test("the monthly summary matches the list", async () => {
    const month = currentPeriod();
    await send();
    await send({ phone: "9811122244", source: "qr" });
    await manager.post("/enquiries", form({ phone: "9811122255", source: "walk_in" }));
    const rows = await listOf(manager);
    const by = (source) => rows.find((e) => e.source === source).id;
    await manager.patch(`/enquiries/${by("qr")}`, { status: "visited" });
    await manager.patch(`/enquiries/${by("walk_in")}`, { status: "visited" });
    await manager.patch(`/enquiries/${by("walk_in")}`, { status: "moved_in", studentId: w.residentA.id });
    await prisma.enquiry.update({ where: { id: by("page") }, data: { receivedOn: new Date("2026-01-31T00:00:00Z") } });

    const s = (await owner.get("/enquiries/summary", { month })).body.data;
    assert.deepEqual(s.total, { enquiries: 2, visits: 2, moveIns: 1 });
    assert.deepEqual(s.bySource.find((r) => r.source === "walk_in"), { source: "walk_in", enquiries: 1, visits: 1, moveIns: 1 });
    assert.equal(s.total.enquiries, (await listOf(owner, { month })).length);
    assert.equal((await listOf(owner, { month: "2026-01" })).length, 1, "the last day of a month is in that month");
    assert.equal((await owner.get("/enquiries/summary")).status, 422);
  });

  test("the nightly cleanup forgets people who never moved in, a year after the last contact", async () => {
    await send();
    await send({ phone: "9811122244" });
    await send({ phone: "9811122255" });
    const [fresh, moved, old] = await listOf(manager);
    await manager.patch(`/enquiries/${moved.id}`, { status: "moved_in", studentId: w.residentA.id });
    const longAgo = new Date(Date.now() - 366 * 864e5);
    for (const { id } of [moved, old]) await prisma.$executeRaw`UPDATE "Enquiry" SET "updatedAt" = ${longAgo} WHERE "id" = ${id}`;
    assert.equal((await JOBS.cleanup.run()).oldEnquiries, 1);
    assert.deepEqual((await listOf(manager)).map((e) => e.id).sort(), [fresh.id, moved.id].sort());
  });

  test("staff can delete an enquiry; closing a resident's account removes the name and number", async () => {
    await send();
    await send({ phone: "9811122244" });
    const [a, b] = await listOf(manager);
    assert.equal((await manager.delete(`/enquiries/${a.id}`)).status, 200);
    await manager.patch(`/enquiries/${b.id}`, { status: "moved_in", studentId: w.waitlistA.id });
    await prisma.studentProfile.update({ where: { id: w.waitlistA.id }, data: { status: "moved_out" } });
    assert.equal((await owner.post(`/students/${w.waitlistA.id}/close-account`)).status, 200);
    const row = await prisma.enquiry.findUnique({ where: { id: b.id } });
    assert.deepEqual([row.name, row.phone, row.status], ["", "", "moved_in"]);
    assert.equal((await manager.patch(`/enquiries/${b.id}`, { status: "contacted" })).status, 409);
    const log = await prisma.activityLog.findMany({ where: { category: "enquiry" } });
    assert.ok(log.length && log.every((l) => !l.message.includes("Ravi")));
  });
});
