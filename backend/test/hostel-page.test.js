import "./helpers/env.js";
import { describe, test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { prisma, resetDb, seedWorld, seedOtherOrg, disconnect } from "./helpers/db.js";
import { api, as } from "./helpers/api.js";
import { fullDetails } from "./helpers/hostelPage.js";
import { suggestSlug } from "../src/modules/hostel-pages/hostel-pages.service.js";

let w;
let x;
let owner;
const anon = api();
beforeEach(async () => {
  await resetDb();
  w = await seedWorld();
  x = await seedOtherOrg();
  owner = await as(w.users.owner);
});
after(async () => { await resetDb(); await disconnect(); });

const base = () => `/hostel-pages/${w.A.id}`;
const save = async (body = {}) => {
  const res = await owner.put(base(), { slug: "hostel-a", description: "Near the metro.", ...body });
  if (res.status === 200) await owner.put(`${base()}/details`, fullDetails());
  return res;
};
const publish = (published = true) => owner.post(`${base()}/publish`, { published });

describe("public hostel page: visitors", () => {
  test("a published page is readable without login; unpublished and unknown ones look the same", async () => {
    await save();
    const before = await anon.get("/public/hostels/hostel-a");
    const unknown = await anon.get("/public/hostels/no-such-hostel");
    assert.equal(before.status, 404);
    assert.equal(unknown.status, 404);
    assert.equal(before.body.error.message, unknown.body.error.message);

    assert.equal((await publish()).status, 200);
    const res = await anon.get("/public/hostels/hostel-a");
    assert.equal(res.status, 200);
    assert.equal(res.body.data.name, "Hostel A");
    assert.equal(res.body.data.description, "Near the metro.");
    assert.equal((await anon.get("/public/hostels/HOSTEL-A")).status, 200, "a link typed in capitals works");

    await publish(false);
    assert.equal((await anon.get("/public/hostels/hostel-a")).status, 404);
  });

  test("only the listed public fields are sent: no residents, no ids, no codes", async () => {
    await save();
    await publish();
    const { data } = (await anon.get("/public/hostels/hostel-a")).body;
    assert.deepEqual(Object.keys(data).sort(), [
      "address", "amenities", "bedsUpdatedAt", "city", "description", "details", "detailsUpdatedAt", "freeBeds", "hasAgreement", "locality", "name", "phone", "photos", "pincode", "roomTypes", "slug", "type",
    ]);
    assert.deepEqual(Object.keys(data.roomTypes[0]).sort(), ["ac", "attachedBath", "freeBeds", "rentFrom", "rentTo", "totalFrom", "totalTo", "type"]);
    const text = JSON.stringify(data);
    for (const secret of [w.A.id, w.org.id, w.residentA.id, w.residentA.name, w.residentA.phone, w.roomA.room.id, w.roomA.beds[0].id, w.users.managerA.name]) {
      assert.ok(!text.includes(secret), `leaked ${secret}`);
    }
  });

  test("free beds follow the rooms: occupied, blocked and maintenance beds are not offered", async () => {
    await save();
    await publish();
    const read = async () => (await anon.get("/public/hostels/hostel-a")).body.data;
    // Hostel A: double (1 of 2 occupied) + single (free)
    let d = await read();
    assert.equal(d.freeBeds, 2);
    assert.deepEqual(d.roomTypes.map((r) => [r.type, r.freeBeds]), [["single", 1], ["double", 1]]);
    const shown = (await owner.get(`/properties/${w.A.id}`)).body.data.stats.availableBeds;
    assert.equal(d.freeBeds, shown, "same number the owner sees");

    await prisma.bed.update({ where: { id: w.roomA.beds[1].id }, data: { status: "unavailable" } });
    assert.equal((await read()).freeBeds, 1);
    await prisma.room.update({ where: { id: w.roomA2.room.id }, data: { status: "maintenance" } });
    d = await read();
    assert.equal(d.freeBeds, 0);
    assert.deepEqual(d.roomTypes.map((r) => r.type), ["double"]);
  });

  test("rooms of the same kind are grouped with their rent range", async () => {
    await prisma.room.create({ data: { propertyId: w.A.id, number: "103", floor: 1, type: "single", rent: 12000 } });
    await prisma.room.create({ data: { propertyId: w.A.id, number: "104", floor: 1, type: "single", rent: 14000, ac: true } });
    await save();
    await publish();
    const { roomTypes } = (await anon.get("/public/hostels/hostel-a")).body.data;
    assert.deepEqual(roomTypes.map((r) => [r.type, r.ac, r.rentFrom, r.rentTo]), [
      ["single", false, 9500, 12000], ["single", true, 14000, 14000], ["double", false, 9500, 9500],
    ]);
  });

  test("an inactive property's page goes away at once", async () => {
    await save();
    await publish();
    await owner.patch(`/properties/${w.A.id}/status`, { status: "inactive" });
    assert.equal((await anon.get("/public/hostels/hostel-a")).status, 404);
  });

  test("the public route is rate limited", async () => {
    const res = await anon.get("/public/hostels/x-y-z");
    assert.equal(res.headers["ratelimit-limit"], "120");
  });
});

describe("public hostel page: owner", () => {
  test("starts unsaved and unpublished, with a suggested link", async () => {
    const { data } = (await owner.get(base())).body;
    assert.equal(data.saved, false);
    assert.equal(data.published, false);
    assert.equal(data.slug, "hostel-a-gurugram");
    assert.equal(data.url, undefined);
    assert.equal((await publish()).status, 409, "nothing to publish yet");
    assert.equal((await owner.get(`${base()}/qr`)).status, 409);
  });

  test("saving keeps the publish state, and preview works before publishing", async () => {
    assert.equal((await save()).body.data.url, "http://localhost:5173/hostel/hostel-a");
    assert.equal((await owner.get(`${base()}/preview`)).body.data.name, "Hostel A");
    await publish();
    const again = await save({ description: "New text" });
    assert.equal(again.body.data.published, true);
    assert.equal((await anon.get("/public/hostels/hostel-a")).body.data.description, "New text");
  });

  test("bad and duplicate links are refused with a field message", async () => {
    for (const slug of ["ab", "has space", "two--hyphens", "-start", "end-", "हॉस्टल", "a/b"]) {
      const r = await save({ slug });
      assert.equal(r.status, 422, slug);
      assert.ok(r.body.error.fieldErrors.slug, slug);
    }
    await save();
    const dup = await (await as(x.users.ownerX)).put(`/hostel-pages/${x.X.id}`, { slug: "hostel-a", description: "" });
    assert.equal(dup.status, 422);
    assert.ok(dup.body.error.fieldErrors.slug);
  });

  test("a property that is not active cannot be published", async () => {
    await save();
    await owner.patch(`/properties/${w.A.id}/status`, { status: "onboarding" });
    assert.equal((await publish()).status, 409);
  });

  test("only the hostel's own owner can open or change it", async () => {
    await save();
    const other = await as(x.users.ownerX);
    for (const call of [other.get(base()), other.put(base(), { slug: "taken-over", description: "" }), other.post(`${base()}/publish`, { published: true }), other.get(`${base()}/preview`), other.get(`${base()}/qr`)]) {
      assert.equal((await call).status, 404);
    }
    for (const u of [w.users.managerA, w.users.studentA]) {
      const c = await as(u);
      assert.equal((await c.get(base())).status, 403);
      assert.equal((await c.put(base(), { slug: "mine-now", description: "" })).status, 403);
    }
    assert.equal((await anon.get(base())).status, 401);
    assert.equal((await prisma.hostelPage.findUnique({ where: { propertyId: w.A.id } })).slug, "hostel-a");
  });

  test("the QR code is a PNG", async () => {
    await save();
    const res = await owner.get(`${base()}/qr`);
    assert.equal(res.status, 200);
    assert.equal(res.headers["content-type"], "image/png");
    assert.equal(res.body.subarray(1, 4).toString(), "PNG");
  });

  test("changes are in the activity log", async () => {
    await save();
    await publish();
    const rows = await prisma.activityLog.findMany({ where: { propertyId: w.A.id }, orderBy: { createdAt: "asc" } });
    assert.deepEqual(rows.map((r) => r.message), ["Public page updated: Hostel A", "Public price list and rules updated: Hostel A", "Public page published: Hostel A"]);
  });

  test("suggested links are always valid", () => {
    assert.equal(suggestSlug("Lotus Residency", "Lucknow"), "lotus-residency-lucknow");
    assert.equal(suggestSlug("Cafés & Co.", ""), "cafes-co");
    assert.match(suggestSlug("हॉस्टल", ""), /^hostel-page$/);
    assert.match(suggestSlug("x".repeat(90), "y"), /^x{50}$/);
  });
});
