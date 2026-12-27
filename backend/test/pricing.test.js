import "./helpers/env.js";
import { describe, test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { prisma, resetDb, seedWorld, seedOtherOrg, disconnect, makeRoom, makeStudent } from "./helpers/db.js";
import { as, clearTokens } from "./helpers/api.js";
import { monthlyAmount } from "../src/modules/settings/pricing.js";

let w;
beforeEach(async () => { clearTokens(); await resetDb(); w = await seedWorld(); await seedOtherOrg(); });
after(async () => { await resetDb(); await disconnect(); });

describe("pricing: monthly amount", () => {
  for (const [beds, amount] of [
    [0, 499], [10, 499], [24, 499], [25, 500], // the minimum, and the first size above it
    [50, 1000], [75, 1500], [76, 1510], [100, 1750], [200, 2750], [300, 3750], // both sides of the rate change
    [500, 5750], [501, null], // above 500 beds the price is agreed directly
  ]) {
    test(`${beds} occupied beds: ${amount ?? "no estimate"}`, () => assert.equal(monthlyAmount(beds), amount));
  }
});

describe("GET /settings/plan", () => {
  test("adds up occupied beds across the owner's own properties only", async () => {
    const res = await (await as(w.users.owner)).get("/settings/plan");
    assert.equal(res.status, 200);
    // seedWorld: hostel A has 3 beds, hostel B has 2, one resident in each. The other organization's bed is not here.
    assert.deepEqual(res.body.data.properties, [
      { id: w.A.id, name: "Hostel A", occupiedBeds: 1, totalBeds: 3 },
      { id: w.B.id, name: "Hostel B", occupiedBeds: 1, totalBeds: 2 },
    ]);
    assert.equal(res.body.data.occupiedBeds, 2);
    assert.equal(res.body.data.monthlyAmount, 499);
  });

  test("properties are priced together, not one by one", async () => {
    // 38 more residents in each hostel: 39 + 39 = 78 beds, so three beds get the lower rate.
    for (const [property, floor] of [[w.A, 3], [w.B, 4]]) {
      for (let i = 0; i < 19; i++) {
        const { beds } = await makeRoom(property, `${floor}${String(i).padStart(2, "0")}`);
        for (const bed of beds) await makeStudent(property, `Resident ${floor}-${i}-${bed.label}`, { bed });
      }
    }
    const { data } = (await (await as(w.users.owner)).get("/settings/plan")).body;
    assert.equal(data.occupiedBeds, 78);
    assert.equal(data.monthlyAmount, 75 * 20 + 3 * 10);
  });

  test("a property without beds is listed with zero", async () => {
    await prisma.bed.deleteMany({ where: { propertyId: w.B.id, studentId: null } });
    await prisma.studentProfile.update({ where: { id: w.residentB.id }, data: { bedId: null, roomId: null } });
    await prisma.bed.deleteMany({ where: { propertyId: w.B.id } });
    const { data } = (await (await as(w.users.owner)).get("/settings/plan")).body;
    assert.deepEqual(data.properties[1], { id: w.B.id, name: "Hostel B", occupiedBeds: 0, totalBeds: 0 });
  });

  test("managers and students cannot open it, and there is no plan to change", async () => {
    assert.equal((await (await as(w.users.managerA)).get("/settings/plan")).status, 403);
    assert.equal((await (await as(w.users.studentA)).get("/settings/plan")).status, 403);
    assert.equal((await (await as(w.users.owner)).post("/settings/plan", { planId: "growth" })).status, 404);
  });
});

describe("no plan limits", () => {
  test("a new organization can go past 2 properties, 120 beds and 10 staff", async () => {
    const owner = await as(w.users.owner);
    const added = await owner.post("/properties", {
      name: "Hostel C", code: "HC", type: "coed", city: "Gurugram", locality: "Sector 45", address: "Plot 9, Sector 45",
      pincode: "122003", phone: "9876500000", baseRent: 9500, amenities: [],
    });
    assert.equal(added.status, 201, JSON.stringify(added.body.error));

    const rooms = Array.from({ length: 32 }, (_, i) => ({ number: `C${i + 1}`, floor: 1, type: "quad", rent: 9500 }));
    const bulk = await owner.post("/rooms/bulk", { propertyId: added.body.data.id, rooms });
    assert.equal(bulk.status, 201, JSON.stringify(bulk.body.error));
    assert.equal(await prisma.bed.count({ where: { propertyId: added.body.data.id } }), 128);

    await prisma.staffMember.createMany({
      data: Array.from({ length: 10 }, (_, i) => ({ orgId: w.org.id, propertyId: w.A.id, name: `S${i}`, role: "cook", phone: "9800000003", email: "", joinedOn: new Date() })),
    });
    const staff = await owner.post("/staff", { name: "Sunita Rao", role: "warden", phone: "9811122233", email: "sunita@example.test", shift: "night", propertyId: w.A.id });
    assert.equal(staff.status, 201, JSON.stringify(staff.body.error));
  });
});
