import "./helpers/env.js";
import { describe, test, beforeEach, afterEach, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import sharp from "sharp";
import { prisma, resetDb, seedWorld, seedOtherOrg, disconnect } from "./helpers/db.js";
import { api, app, as, mintToken } from "./helpers/api.js";
import { localStorageDriver, setStorageDriver } from "../src/services/storage.js";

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
  // Storage in memory, so a test can see exactly which files exist.
  files = new Map();
  setStorageDriver({
    put: async (k, type, buf) => { files.set(k, buf); },
    get: async (k) => files.get(k),
    remove: async (k) => { files.delete(k); },
    createDownloadUrl: async (k) => `https://signed.test/${k}`,
  });
});
afterEach(() => setStorageDriver(null));
after(async () => { await resetDb(); await disconnect(); });

const base = () => `/hostel-pages/${w.A.id}/photos`;
const picture = (width = 2400, height = 1200) => sharp({ create: { width, height, channels: 3, background: "#8c5850" } });
const jpeg = () => picture().jpeg().toBuffer();
const upload = (body, { user = w.users.owner, type = "image/jpeg", path = base() } = {}) =>
  request(app).post(`/api/v1${path}`).set("Authorization", `Bearer ${mintToken(user)}`).set("Content-Type", type).send(body);
const publishPage = async () => {
  await owner.put(`/hostel-pages/${w.A.id}`, { slug: "hostel-a", description: "" });
  await owner.post(`/hostel-pages/${w.A.id}/publish`, { published: true });
};

describe("hostel photos", () => {
  test("a photo is stored only as smaller copies, without location or camera data", async () => {
    const original = await picture().withExif({ IFD0: { Make: "PhoneCo" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "26/1 50/1 0/1" } }).jpeg().toBuffer();
    assert.ok((await sharp(original).metadata()).exif, "the test photo really has metadata");
    const res = await upload(original);
    assert.equal(res.status, 201);
    assert.equal(res.body.data.length, 1);
    assert.equal(files.size, 2);
    for (const [key, buf] of files) {
      const m = await sharp(buf).metadata();
      assert.equal(m.format, "jpeg");
      assert.equal(m.exif, undefined, `${key} still has metadata`);
      assert.equal(m.width, key.endsWith("-small.jpg") ? 640 : 1600);
      assert.ok(!buf.includes("PhoneCo"));
    }
  });

  test("a sideways phone photo is turned upright", async () => {
    await upload(await picture(1000, 500).withMetadata({ orientation: 6 }).jpeg().toBuffer());
    const m = await sharp([...files.values()][0]).metadata();
    assert.ok(m.height > m.width);
  });

  test("only real photos are accepted, whatever the file claims to be", async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>1</script></svg>');
    for (const body of [Buffer.from("not a photo"), svg, (await jpeg()).subarray(0, 300)]) {
      const r = await upload(body);
      assert.equal(r.status, 422);
      assert.ok(r.body.error.fieldErrors.photo);
    }
    assert.equal((await upload(Buffer.from("%PDF-1.4"), { type: "application/pdf" })).status, 422);
    assert.equal(files.size, 0);
    assert.equal(await prisma.propertyPhoto.count(), 0);
  });

  test("a file over 10 MB is refused with a clear message", async () => {
    const r = await upload(Buffer.alloc(10 * 1024 * 1024 + 1));
    assert.equal(r.status, 422);
    assert.match(r.body.error.fieldErrors.photo, /10 MB/);
  });

  test("PNG and WebP work too", async () => {
    assert.equal((await upload(await picture(50, 50).png().toBuffer(), { type: "image/png" })).status, 201);
    assert.equal((await upload(await picture(50, 50).webp().toBuffer(), { type: "image/webp" })).status, 201);
  });

  test("visitors see photos in order, only while the page is published", async () => {
    await upload(await jpeg());
    const second = (await upload(await jpeg())).body.data[1];
    await owner.patch(`${base()}/${second.id}`, { caption: "Dining hall" });
    const ids = (await owner.get(base())).body.data.map((p) => p.id);
    assert.equal((await anon.get(`/public/photos/${ids[0]}/small.jpg`)).status, 404, "not public before publishing");

    await publishPage();
    await owner.put(`${base()}/order`, { ids: [ids[1], ids[0]] });
    const { photos } = (await anon.get("/public/hostels/hostel-a")).body.data;
    assert.deepEqual(photos.map((p) => p.caption), ["Dining hall", ""]);
    assert.deepEqual(Object.keys(photos[0]).sort(), ["addedOn", "caption", "large", "small"]);
    const img = await anon.get(photos[0].large);
    assert.equal(img.status, 200);
    assert.equal(img.headers["content-type"], "image/jpeg");
    assert.equal(img.headers["cross-origin-resource-policy"], "cross-origin");
    assert.equal((await anon.get(`/public/photos/${ids[0]}/original.jpg`)).status, 404);

    const preview = (await owner.get(`/hostel-pages/${w.A.id}/preview`)).body.data.photos;
    assert.match(preview[0].small, /^https:\/\/signed\.test\//);

    await owner.post(`/hostel-pages/${w.A.id}/publish`, { published: false });
    assert.equal((await anon.get(photos[0].large)).status, 404);
  });

  test("deleting removes the files and closes the gap in the order", async () => {
    for (let i = 0; i < 3; i++) await upload(await jpeg());
    const [a, b, c] = (await owner.get(base())).body.data.map((p) => p.id);
    const left = await owner.delete(`${base()}/${a}`);
    assert.deepEqual(left.body.data.map((p) => p.id), [b, c]);
    assert.equal(files.size, 4);
    assert.deepEqual((await prisma.propertyPhoto.findMany({ orderBy: { position: "asc" } })).map((p) => p.position), [0, 1]);
  });

  test("a new order must name every photo exactly once", async () => {
    await upload(await jpeg());
    await upload(await jpeg());
    const [a, b] = (await owner.get(base())).body.data.map((p) => p.id);
    for (const ids of [[a], [a, a], [a, b, "x"], [a, "x"]]) assert.equal((await owner.put(`${base()}/order`, { ids })).status, 409);
  });

  test("at most 20 photos, also when several arrive at once", async () => {
    await prisma.propertyPhoto.createMany({ data: Array.from({ length: 18 }, (_, position) => ({ propertyId: w.A.id, position })) });
    const body = await picture(60, 60).jpeg().toBuffer();
    const codes = (await Promise.all(Array.from({ length: 5 }, () => upload(body)))).map((r) => r.status).sort();
    assert.deepEqual(codes, [201, 201, 409, 409, 409]);
    assert.equal(files.size, 4, "files of the refused photos were removed");
    const rows = await prisma.propertyPhoto.findMany({ orderBy: { position: "asc" } });
    assert.deepEqual(rows.map((r) => r.position), Array.from({ length: 20 }, (_, i) => i));
  });

  test("another owner, a manager and a resident cannot touch a hostel's photos", async () => {
    const id = (await upload(await jpeg())).body.data[0].id;
    const other = await as(x.users.ownerX);
    for (const r of [other.get(base()), other.patch(`${base()}/${id}`, { caption: "x" }), other.put(`${base()}/order`, { ids: [id] }), other.delete(`${base()}/${id}`),
      other.delete(`/hostel-pages/${x.X.id}/photos/${id}`), other.patch(`/hostel-pages/${x.X.id}/photos/${id}`, { caption: "x" })]) assert.equal((await r).status, 404);
    assert.equal((await upload(await jpeg(), { user: x.users.ownerX })).status, 404);
    for (const user of [w.users.managerA, w.users.studentA]) assert.equal((await upload(await jpeg(), { user })).status, 403);
    assert.equal((await anon.get(base())).status, 401);
    assert.equal(files.size, 2);
  });

  test("a resident's private document cannot be read through the photo route", async () => {
    const doc = await prisma.upload.create({
      data: { key: "org/o/property/p/documents/u/f.jpg", purpose: "document", orgId: w.org.id, propertyId: w.A.id, ownerUserId: w.users.studentA.id, fileName: "id.jpg", contentType: "image/jpeg", sizeBytes: 3, confirmedAt: new Date() },
    });
    files.set(doc.key, Buffer.from("ID!"));
    await publishPage();
    assert.equal((await anon.get(`/public/photos/${doc.id}/large.jpg`)).status, 404);
    assert.equal((await anon.get(`/uploads/${doc.id}/url`)).status, 401);
  });

  test("the local driver stores and returns the same bytes", async () => {
    await localStorageDriver.put("public/property/t/a.jpg", "image/jpeg", Buffer.from("abc"));
    assert.equal((await localStorageDriver.get("public/property/t/a.jpg")).toString(), "abc");
    await localStorageDriver.remove("public/property/t/a.jpg");
  });
});
