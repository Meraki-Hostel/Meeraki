// Guards #27: each query is a network round trip to the hosted database, so a
// page that quietly starts re-reading the same rows gets slow in production
// long before anyone notices locally. These budgets fail the build instead.
import "./helpers/dbStatsOn.js";
import "./helpers/env.js";
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { resetDb, seedWorld, disconnect } from "./helpers/db.js";
import { as } from "./helpers/api.js";

let w;
before(async () => { await resetDb(); w = await seedWorld(); });
after(disconnect);

/** Number of database queries one request made, read from the LOG_DB_STATS line. */
async function queriesFor(call) {
  const lines = [];
  const log = console.log;
  console.log = (...args) => { const s = args.join(" "); if (s.startsWith("[db]")) lines.push(s); else log(...args); };
  try {
    const res = await call();
    assert.equal(res.status, 200, JSON.stringify(res.body));
  } finally {
    console.log = log;
  }
  assert.equal(lines.length, 1, lines.join("\n"));
  return Number(lines[0].match(/(\d+) queries/)[1]);
}

describe("query budgets (#27)", () => {
  test("a student's own profile", async () => {
    const student = await as(w.users.studentA);
    await student.get("/students/me"); // the first view creates the document records
    const n = await queriesFor(() => student.get("/students/me"));
    assert.ok(n <= 13, `GET /students/me made ${n} queries (budget 13; it was 25 before #27)`);
  });

  test("a manager viewing a resident's profile", async () => {
    const manager = await as(w.users.managerA);
    await manager.get(`/students/${w.residentA.id}`);
    const n = await queriesFor(() => manager.get(`/students/${w.residentA.id}`));
    assert.ok(n <= 13, `GET /students/:id made ${n} queries (budget 13; it was 25 before #27)`);
  });
});
