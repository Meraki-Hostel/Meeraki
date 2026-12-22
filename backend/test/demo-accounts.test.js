import "./helpers/env.js";
import { describe, test, before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { prisma, resetDb, seedWorld, disconnect, makeUser, TEST_PASSWORD } from "./helpers/db.js";
import { api, rawRequest, clearTokens } from "./helpers/api.js";
import { env } from "../src/config/env.js";
import { DEMO_EMAILS, isDemoEmail, findActiveDemoUsers, warnAboutDemoUsers } from "../src/utils/demoAccounts.js";

let w;
before(async () => { await resetDb(); clearTokens(); w = await seedWorld(); });
after(disconnect);
afterEach(() => { env.blockDemoAccounts = false; });

const login = (user) =>
  rawRequest().post("/api/v1/auth/login").send({ role: user.role, identifier: user.email, password: TEST_PASSWORD });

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

  test("blocking is on only in production", () => {
    assert.equal(env.blockDemoAccounts, false, "tests run with NODE_ENV=test");
  });
});

describe("demo accounts on production: sign-in refused", () => {
  test("a .test account cannot log in, a real one still can", async () => {
    const real = await makeUser(w.org, "owner", "Real Owner", { email: "real.owner@hostel-example.in" });
    env.blockDemoAccounts = true;

    const refused = await login(w.users.managerA); // seeded as @example.test
    assert.equal(refused.status, 403, JSON.stringify(refused.body));
    assert.equal(refused.body.error.code, "FORBIDDEN");
    assert.match(refused.body.error.message, /Demo accounts/);
    assert.equal(refused.body.data, null, "no tokens for a demo account");

    const ok = await login(real);
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
  });

  test("a wrong password still reads as a wrong password, not as a demo account", async () => {
    env.blockDemoAccounts = true;
    const res = await rawRequest().post("/api/v1/auth/login")
      .send({ role: "manager", identifier: w.users.managerA.email, password: "not-the-password" });
    assert.equal(res.status, 401);
  });

  test("a session a demo account already holds stops working", async () => {
    const res = await login(w.users.studentA);
    assert.equal(res.status, 200);
    const { accessToken, refreshToken } = res.body.data;
    env.blockDemoAccounts = true;

    assert.equal((await api(accessToken).get("/auth/session")).status, 401);
    assert.equal((await rawRequest().post("/api/v1/auth/refresh").send({ refreshToken })).status, 401);
  });

  test("password reset sends nothing for a demo account", async () => {
    env.blockDemoAccounts = true;
    const before = await prisma.passwordResetToken.count({ where: { userId: w.users.owner.id } });
    const res = await rawRequest().post("/api/v1/auth/forgot-password").send({ identifier: w.users.owner.email });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(await prisma.passwordResetToken.count({ where: { userId: w.users.owner.id } }), before);
  });
});

describe("demo accounts: startup warning", () => {
  test("lists active demo/test users only, and warns about them", async () => {
    const seededDemo = await makeUser(w.org, "owner", "Demo Owner", { email: "owner@demo.com" });
    const off = await makeUser(w.org, "owner", "Old Tester", { email: "old@staypookie.test", disabledAt: new Date() });
    const real = await makeUser(w.org, "owner", "Real Person", { email: "person@hostel-example.in" });

    const found = (await findActiveDemoUsers(prisma)).map((u) => u.email);
    assert.ok(found.includes(seededDemo.email));
    assert.ok(found.includes(w.users.managerA.email));
    assert.ok(!found.includes(off.email), "deactivated accounts are not listed");
    assert.ok(!found.includes(real.email), "real accounts are not listed");

    const logged = [];
    await warnAboutDemoUsers(prisma, (m) => logged.push(m));
    assert.equal(logged.length, 1);
    assert.match(logged[0], /owner@demo\.com/);
    assert.ok(!logged[0].includes(real.email));
  });

  test("says nothing when there are none", async () => {
    const logged = [];
    const none = { user: { findMany: async () => [] } };
    assert.deepEqual(await warnAboutDemoUsers(none, (m) => logged.push(m)), []);
    assert.equal(logged.length, 0);
  });
});
