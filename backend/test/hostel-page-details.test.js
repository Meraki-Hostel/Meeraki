import "./helpers/env.js";
import { describe, test, beforeEach, afterEach, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { prisma, resetDb, seedWorld, seedOtherOrg, disconnect } from "./helpers/db.js";
import { api, app, as, mintToken } from "./helpers/api.js";
import { fullDetails, publishPage } from "./helpers/hostelPage.js";
import { setStorageDriver } from "../src/services/storage.js";

let w;
let x;
let owner;
let files;
const anon = api();
beforeEach(async () => {
  await resetDb();
  w = await seedWorld();
  x = await seedOtherOrg();
  owner = await as(w.users.owner);
  files = new Map();
  setStorageDriver({ put: async (k, _t, b) => { files.set(k, b); }, get: async (k) => files.get(k), remove: async (k) => { files.delete(k); } });
});
afterEach(() => setStorageDriver(null));
after(async () => { await resetDb(); await disconnect(); });

const base = () => `/hostel-pages/${w.A.id}`;
const saveDetails = (d) => owner.put(`${base()}/details`, d);
const read = async () => (await anon.get("/public/hostels/hostel-a")).body.data;

describe("price list, deposit rules and parents section", () => {
  test("a page cannot go live until the price list and deposit rules are complete", async () => {
    await owner.put(base(), { slug: "hostel-a", description: "" });
    const first = await owner.post(`${base()}/publish`, { published: true });
    assert.equal(first.status, 409);
    assert.match(first.body.error.message, /electricity, food, laundry, maintenance, deposit amount, notice period/);

    const half = await saveDetails({ charges: [{ item: "food", kind: "included" }], depositAmount: 5000 });
    assert.equal(half.status, 200, "a draft can be saved half-filled");
    assert.deepEqual(half.body.data.missing, ["electricity", "laundry", "maintenance", "deposit refund rule", "notice period"]);
    assert.equal((await owner.post(`${base()}/publish`, { published: true })).status, 409);

    assert.deepEqual((await saveDetails(fullDetails())).body.data.missing, []);
    assert.equal((await owner.post(`${base()}/publish`, { published: true })).status, 200);
    const undo = await saveDetails(fullDetails({ depositRule: "" }));
    assert.equal(undo.status, 409, "a live page cannot lose its deposit rule");
    assert.ok((await read()).details.depositRule);
  });

  test("the monthly total is rent plus what everybody pays, not optional or metered charges", async () => {
    await publishPage(owner, w.A.id);
    const d = await read();
    assert.deepEqual(d.roomTypes.map((r) => [r.rentFrom, r.totalFrom, r.totalTo]), [[9500, 12500, 12500], [9500, 12500, 12500]]);
    assert.ok(d.detailsUpdatedAt);
    assert.equal(d.details.charges.find((c) => c.item === "maintenance").amount, undefined);
  });

  test("a page published before price lists existed shows no total, and is not filled in with guesses", async () => {
    await prisma.hostelPage.create({ data: { propertyId: w.A.id, slug: "hostel-a", published: true } });
    const d = await read();
    assert.equal(d.roomTypes[0].totalFrom, undefined);
    assert.deepEqual(d.details.charges, []);
    assert.equal(d.details.depositAmount, undefined);
    assert.equal(d.details.wardenName, "");
  });

  test("no deposit is a valid answer and needs no refund rule", async () => {
    await owner.put(base(), { slug: "hostel-a", description: "" });
    assert.deepEqual((await saveDetails(fullDetails({ depositAmount: 0, depositRule: "" }))).body.data.missing, []);
  });

  test("the warden appears only if the owner adds one; the property's manager never does", async () => {
    await publishPage(owner, w.A.id);
    assert.ok(!JSON.stringify(await read()).includes(w.users.managerA.name));
    await saveDetails(fullDetails({ wardenName: "R. Singh", wardenPhone: "98765 43210", entryTimings: "10 pm", safety: ["CCTV at the gate"], foodMenu: "Mon: poha", licenceNumber: "LIC/12" }));
    const { details } = await read();
    assert.equal(details.wardenName, "R. Singh");
    assert.equal(details.wardenPhone, "9876543210", "only the 10 digits are kept");
    assert.deepEqual(details.safety, ["CCTV at the gate"]);
  });

  test("bad values are refused with the field that is wrong", async () => {
    await owner.put(base(), { slug: "hostel-a", description: "" });
    const cases = [
      [{ charges: [{ item: "food", kind: "monthly" }] }, "charges.0.amount"],
      [{ charges: [{ item: "electricity", kind: "metered" }] }, "charges.0.note"],
      [{ charges: [{ item: "other", kind: "included" }] }, "charges.0.label"],
      [{ charges: [{ item: "food", kind: "included" }, { item: "food", kind: "included" }] }, "charges"],
      [{ depositAmount: -1 }, "depositAmount"], [{ depositAmount: 10.5 }, "depositAmount"],
      [{ noticeDays: 365 }, "noticeDays"], [{ wardenPhone: "12345" }, "wardenPhone"],
    ];
    for (const [body, field] of cases) {
      const r = await saveDetails(body);
      assert.equal(r.status, 422, field);
      assert.ok(r.body.error.fieldErrors[field], `${field}: ${JSON.stringify(r.body.error.fieldErrors)}`);
    }
  });

  test("only the hostel's own owner can change them, and the page must exist first", async () => {
    assert.equal((await saveDetails(fullDetails())).status, 409);
    await owner.put(base(), { slug: "hostel-a", description: "" });
    assert.equal((await (await as(x.users.ownerX)).put(`${base()}/details`, fullDetails())).status, 404);
    assert.equal((await (await as(w.users.managerA)).put(`${base()}/details`, fullDetails())).status, 403);
  });
});

describe("sample agreement", () => {
  const PDF = Buffer.from("%PDF-1.4\nsample");
  const upload = (body, user = w.users.owner) => request(app).post(`/api/v1${base()}/agreement`)
    .set("Authorization", `Bearer ${mintToken(user)}`).set("Content-Type", "application/pdf").send(body);

  test("visitors can open it only while the page is public, and it can be removed", async () => {
    await owner.put(base(), { slug: "hostel-a", description: "" });
    assert.equal((await upload(PDF)).body.data.hasAgreement, true);
    assert.equal((await anon.get("/public/hostels/hostel-a/agreement.pdf")).status, 404);
    await publishPage(owner, w.A.id);
    assert.equal((await read()).hasAgreement, true);
    const res = await anon.get("/public/hostels/hostel-a/agreement.pdf");
    assert.equal(res.status, 200);
    assert.equal(res.headers["content-type"], "application/pdf");
    assert.equal(res.headers["x-content-type-options"], "nosniff");

    assert.equal((await owner.delete(`${base()}/agreement`)).body.data.hasAgreement, false);
    assert.equal(files.size, 0);
    assert.equal((await anon.get("/public/hostels/hostel-a/agreement.pdf")).status, 404);
  });

  test("only PDFs up to 5 MB, only from the owner", async () => {
    await owner.put(base(), { slug: "hostel-a", description: "" });
    assert.ok((await upload(Buffer.from("<html>"))).body.error.fieldErrors.agreement);
    assert.match((await upload(Buffer.alloc(5 * 1024 * 1024 + 1))).body.error.fieldErrors.agreement, /5 MB/);
    assert.equal((await upload(PDF, w.users.managerA)).status, 403);
    assert.equal((await upload(PDF, x.users.ownerX)).status, 404);
    assert.equal(files.size, 0);
  });
});
