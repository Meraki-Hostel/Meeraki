import "./helpers/env.js";
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { prisma, resetDb, seedWorld, disconnect, makeUser } from "./helpers/db.js";
import { clearTokens } from "./helpers/api.js";
import { DEMO_EMAILS, isDemoEmail, demoUserWhere } from "../src/utils/demoAccounts.js";

let w;
before(async () => { await resetDb(); clearTokens(); w = await seedWorld(); });
after(disconnect);

describe("demo accounts: which emails count", () => {
  test("the demo seed's logins and any .test address", () => {
    for (const e of [...DEMO_EMAILS, "OWNER@demo.com", " student@demo.com ", "x@staypookie.test", "owner1@example.test"]) {
      assert.equal(isDemoEmail(e), true, e);
    }
  });

  test("real addresses do not", () => {
    for (const e of ["someone@gmail.com", "test@gmail.com", "a@test.com", "other@demo.com.in", "x@contest", "", null, undefined]) {
      assert.equal(isDemoEmail(e), false, String(e));
    }
  });

  test("the database filter finds the same accounts", async () => {
    const demo = await makeUser(w.org, "owner", "Demo Owner", { email: "owner@demo.com" });
    const off = await makeUser(w.org, "owner", "Old Tester", { email: "old@staypookie.test", disabledAt: new Date() });
    const real = await makeUser(w.org, "owner", "Real Person", { email: "person@hostel-example.in" });

    const found = (await prisma.user.findMany({ where: demoUserWhere, select: { email: true } })).map((u) => u.email);
    assert.ok(found.includes(demo.email));
    assert.ok(found.includes(off.email), "deactivated test accounts are listed too");
    assert.ok(found.includes(w.users.managerA.email));
    assert.ok(!found.includes(real.email), "real accounts are not listed");
    for (const e of found) assert.equal(isDemoEmail(e), true, e);
  });
});
