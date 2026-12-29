import "./helpers/env.js";
import { describe, test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { inflateRawSync } from "node:zlib";
import { prisma, resetDb, seedWorld, seedOtherOrg, disconnect } from "./helpers/db.js";
import { as } from "./helpers/api.js";
import { todayISO } from "../src/utils/money.js";
import { crc32, zip } from "../src/utils/zip.js";
import { csvCell, toCsv } from "../src/utils/csv.js";

let w;
let x;
beforeEach(async () => { await resetDb(); w = await seedWorld(); x = await seedOtherOrg(); });
after(disconnect);

/** Reads a ZIP through its central directory, the way unzip tools do. Checks every CRC. */
function unzip(buf) {
  const end = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.ok(end >= 0, "no end of central directory");
  const count = buf.readUInt16LE(end + 10);
  let p = buf.readUInt32LE(end + 16);
  const files = {};
  for (let i = 0; i < count; i++) {
    assert.equal(buf.readUInt32LE(p), 0x02014b50);
    const method = buf.readUInt16LE(p + 10);
    const crc = buf.readUInt32LE(p + 16);
    const size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nameLen).toString("utf8");
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const packed = buf.subarray(start, start + size);
    const data = method === 8 ? inflateRawSync(packed) : packed;
    assert.equal(crc32(data), crc, `${name}: CRC does not match`);
    files[name] = data.toString("utf8");
    p += 46 + nameLen + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return files;
}

/** Splits CSV text into rows of cells (quoted cells may hold commas, quotes and line breaks). */
function parseCsv(text) {
  const rows = [[]];
  let cell = "";
  let quoted = false;
  const s = text.replace(/^\ufeff/, "");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') quoted = false; else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { rows.at(-1).push(cell); cell = ""; } else if (ch === "\r" && s[i + 1] === "\n") { rows.at(-1).push(cell); cell = ""; rows.push([]); i++; } else cell += ch;
  }
  if (cell || rows.at(-1).length) rows.at(-1).push(cell);
  if (!rows.at(-1).length) rows.pop();
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

async function download(user) {
  const res = await (await as(user)).get("/account/export")
    .buffer(true).parse((r, done) => { const chunks = []; r.on("data", (c) => chunks.push(c)); r.on("end", () => done(null, Buffer.concat(chunks))); });
  return res;
}

const EXPECTED_FILES = [
  "README.txt", "properties.csv", "rooms.csv", "beds.csv", "students.csv", "staff.csv", "charges.csv", "payments.csv", "refunds.csv",
  "complaints.csv", "complaint_comments.csv", "complaint_history.csv", "leave.csv", "visitors.csv", "maintenance.csv", "inventory.csv",
  "inventory_movements.csv", "announcements.csv", "events.csv", "feedback.csv", "documents.csv", "emergency_alerts.csv",
];

describe("GET /account/export", () => {
  test("an owner gets one ZIP with a CSV per kind of record", async () => {
    const res = await download(w.users.owner);
    assert.equal(res.status, 200);
    assert.equal(res.headers["content-type"], "application/zip");
    assert.match(res.headers["content-disposition"], new RegExp(`attachment; filename="staypookie-org-one-${todayISO()}\\.zip"`));
    assert.equal(res.headers["cache-control"], "private, no-store");
    const files = unzip(res.body);
    assert.deepEqual(Object.keys(files).sort(), [...EXPECTED_FILES].sort());

    const properties = parseCsv(files["properties.csv"]);
    assert.deepEqual(properties.map((p) => p.Code), ["HA", "HB"]);
    const students = parseCsv(files["students.csv"]);
    assert.deepEqual(students.map((s) => s.Name).sort(), ["Resident A", "Resident B", "Waitlist A"]);
    const a = students.find((s) => s.Name === "Resident A");
    assert.equal(a.Property, "HA");
    assert.equal(a.Room, "101");
    assert.equal(a.Bed, "A");
    assert.equal(parseCsv(files["rooms.csv"]).find((r) => r.Room === "101").Beds, "2");
    const charges = parseCsv(files["charges.csv"]);
    assert.equal(charges.length, 2);
    assert.ok(charges.every((c) => c.Period === "2026-01" && c.Amount === "9500"));
  });

  test("payments name the receipt, the student and the period they pay", async () => {
    const paid = await (await as(w.users.managerA)).post("/payments/record", { chargeId: w.chargeA.id, amount: 4000, method: "upi", paidOn: todayISO(), reference: "UTR123" });
    assert.equal(paid.status, 201, JSON.stringify(paid.body));
    const [row] = parseCsv(unzip((await download(w.users.owner)).body)["payments.csv"]);
    assert.equal(row["Receipt no"], paid.body.data.receiptNo);
    assert.equal(row["Student ID"], w.residentA.studentCode);
    assert.equal(row["For period"], "2026-01");
    assert.equal(row.Amount, "4000");
    assert.equal(row.Reference, "UTR123");
  });

  test("nothing from another organization is in any file", async () => {
    await (await as(x.users.managerX)).post("/payments/record", { chargeId: x.chargeX.id, amount: 100, method: "cash", paidOn: todayISO(), reference: "" });
    await prisma.complaint.create({ data: { ticketNo: "CX-1", propertyId: x.X.id, studentId: x.residentX.id, category: "plumbing", title: "Other org leak", description: "x", priority: "low" } });
    await prisma.feedback.create({ data: { propertyId: x.X.id, studentId: x.residentX.id, category: "food", rating: 2, comment: "Other org food" } });
    const files = unzip((await download(w.users.owner)).body);
    const all = Object.values(files).join("\n");
    for (const marker of ["HX", "Hostel X", "Resident X", "Staff X", "staffx@example.test", x.residentX.studentCode, "901", "Other org leak", "Other org food"]) {
      assert.equal(all.includes(marker), false, `found "${marker}" from the other organization`);
    }
    // And the other way round.
    const theirs = Object.values(unzip((await download(x.users.ownerX)).body)).join("\n");
    for (const marker of ["Hostel A", "Hostel B", "Resident A", w.residentA.studentCode]) assert.equal(theirs.includes(marker), false, marker);
  });

  test("managers and residents cannot download it", async () => {
    for (const user of [w.users.managerA, w.users.studentA]) {
      const res = await (await as(user)).get("/account/export");
      assert.equal(res.status, 403, `${user.role}: ${res.status}`);
    }
    assert.equal(await prisma.activityLog.count(), 0);
  });

  test("anonymous feedback stays anonymous", async () => {
    await prisma.feedback.create({ data: { propertyId: w.A.id, studentId: w.residentA.id, category: "food", rating: 4, comment: "Named", anonymous: false } });
    await prisma.feedback.create({ data: { propertyId: w.A.id, studentId: w.residentA.id, category: "food", rating: 1, comment: "Secret", anonymous: true } });
    const rows = parseCsv(unzip((await download(w.users.owner)).body)["feedback.csv"]);
    const named = rows.find((r) => r.Comment === "Named");
    const secret = rows.find((r) => r.Comment === "Secret");
    assert.equal(named.Student, "Resident A");
    assert.equal(secret.Student, "Anonymous");
    assert.equal(secret["Student ID"], "");
  });

  test("no password hashes, tokens or storage keys are included", async () => {
    await prisma.upload.create({ data: { key: "secret/storage/key.pdf", purpose: "document", orgId: w.org.id, propertyId: w.A.id, ownerUserId: w.users.studentA.id, fileName: "aadhaar.pdf", contentType: "application/pdf", sizeBytes: 2048, confirmedAt: new Date() } })
      .then((u) => prisma.documentRecord.create({ data: { studentId: w.residentA.id, propertyId: w.A.id, type: "id_proof", status: "uploaded", uploadId: u.id } }));
    const files = unzip((await download(w.users.owner)).body);
    const all = Object.values(files).join("\n");
    const user = await prisma.user.findUnique({ where: { id: w.users.owner.id } });
    assert.equal(all.includes(user.passwordHash), false);
    assert.equal(all.includes("secret/storage/key.pdf"), false);
    assert.equal(/passwordHash|tokenHash|pushToken/i.test(all), false);
    const [doc] = parseCsv(files["documents.csv"]);
    assert.equal(doc["File name"], "aadhaar.pdf");
    assert.equal(doc["Size (KB)"], "2");
  });

  test("text that a spreadsheet would run as a formula is neutralised", async () => {
    await prisma.complaint.create({ data: { ticketNo: "C-1", propertyId: w.A.id, studentId: w.residentA.id, category: "plumbing", title: "=HYPERLINK(\"http://evil\")", description: "+1, \"quoted\"\nnext line", priority: "low" } });
    const files = unzip((await download(w.users.owner)).body);
    const [row] = parseCsv(files["complaints.csv"]);
    assert.equal(row.Title, "'=HYPERLINK(\"http://evil\")");
    assert.equal(row.Description, "'+1, \"quoted\"\nnext line");
  });

  test("each download is recorded in the activity log", async () => {
    await download(w.users.owner);
    const logs = await prisma.activityLog.findMany();
    assert.equal(logs.length, 1);
    assert.equal(logs[0].orgId, w.org.id);
    assert.equal(logs[0].propertyId, null);
    assert.equal(logs[0].category, "settings");
    assert.equal(logs[0].actorRole, "owner");
    assert.match(logs[0].message, /downloaded all organization data/);
  });

  test("works for an organization with several hundred residents", async () => {
    const N = 400;
    await prisma.studentProfile.createMany({
      data: Array.from({ length: N }, (_, i) => ({
        studentCode: `BULK${String(i).padStart(4, "0")}`, name: `Bulk ${i}`, email: `bulk${i}@example.test`, phone: "9876543210", gender: "female",
        college: "C", course: "B.A.", year: 1, propertyId: w.A.id, joinedOn: new Date("2025-01-01"), monthlyRent: 8000,
      })),
    });
    const bulk = await prisma.studentProfile.findMany({ where: { studentCode: { startsWith: "BULK" } }, select: { id: true } });
    await prisma.rentCharge.createMany({
      data: bulk.flatMap((s) => ["2026-01", "2026-02", "2026-03"].map((period) => ({ studentId: s.id, propertyId: w.A.id, period, amount: 8000, dueDate: new Date(`${period}-05`) }))),
    });
    const started = Date.now();
    const res = await download(w.users.owner);
    assert.equal(res.status, 200);
    const files = unzip(res.body);
    assert.equal(parseCsv(files["students.csv"]).length, N + 3);
    assert.equal(parseCsv(files["charges.csv"]).length, N * 3 + 2);
    assert.ok(Date.now() - started < 15000, `took ${Date.now() - started} ms`);
  });
});

describe("zip and csv helpers", () => {
  test("crc32 matches the standard check value", () => {
    assert.equal(crc32(Buffer.from("123456789")), 0xcbf43926);
  });

  test("a zip reads back exactly, names included", () => {
    const files = unzip(zip([{ name: "a.txt", content: "hello" }, { name: "नाम.csv", content: "x".repeat(10000) }, { name: "empty.txt", content: "" }]));
    assert.deepEqual(files, { "a.txt": "hello", "नाम.csv": "x".repeat(10000), "empty.txt": "" });
  });

  test("csv cells: quotes, line breaks, booleans, empty values and formula starts", () => {
    assert.equal(csvCell('say "hi", ok'), '"say ""hi"", ok"');
    assert.equal(csvCell(true), "yes");
    assert.equal(csvCell(null), "");
    assert.equal(csvCell(-5), "-5", "numbers are left as numbers");
    for (const s of ["=1+1", "+91", "-x", "@SUM(A1)", "\tx"]) assert.ok(csvCell(s).replace(/^"/, "").startsWith("'"), s);
    assert.equal(toCsv([{ a: 1 }], [["A", (r) => r.a]]), "\ufeffA\r\n1\r\n");
  });
});
