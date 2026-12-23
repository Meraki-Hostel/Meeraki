import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

// `npm audit` reports zod < 4.6.6 (GHSA-mrhx-c7xc-m3w5: memory exhaustion in Zod 4's array
// parser, `$ZodArray`). We run zod 3.25.x and import "zod", which is the Zod 3 API; the Zod 4
// code ships in the same package under "zod/v4" but is never loaded here, so the finding does
// not affect us. These tests keep that true: if the code ever moves to Zod 4, zod must first be
// upgraded to 4.6.6 or newer (see backend/CLAUDE.md).

const SRC = fileURLToPath(new URL("../src", import.meta.url));
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : e.name.endsWith(".js") ? [path.join(dir, e.name)] : []));

describe("zod stays on the Zod 3 API", () => {
  test('every import is exactly "zod", never a Zod 4 path', () => {
    const bad = [];
    for (const f of files(SRC)) {
      for (const m of fs.readFileSync(f, "utf8").matchAll(/from\s+["'](zod[^"']*)["']/g)) {
        if (m[1] !== "zod") bad.push(`${path.relative(SRC, f)} imports "${m[1]}"`);
      }
    }
    assert.deepEqual(bad, [], "use `import { z } from \"zod\"`; to use Zod 4, upgrade zod to >= 4.6.6 first");
  });

  test('the "zod" we load is the Zod 3 implementation', () => {
    const schema = z.array(z.string());
    assert.ok(schema._def, "a Zod 3 schema has _def");
    assert.equal(schema._zod, undefined, "a Zod 4 schema has _zod; upgrade zod to >= 4.6.6 before moving to it");
  });

  test("array schemas still validate and report errors the way the API's fieldErrors expect", () => {
    const r = z.object({ ids: z.array(z.string()).max(2) }).safeParse({ ids: ["a", "b", "c"] });
    assert.equal(r.success, false);
    assert.deepEqual(r.error.issues[0].path, ["ids"]);
  });
});
