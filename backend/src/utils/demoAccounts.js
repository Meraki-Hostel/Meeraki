// Used by scripts/list-demo-data.mjs. No config import here, so the script can
// load it without the server's env checks.
//
// Demo and test accounts: the demo seed's three logins and anything on a `.test`
// domain (reserved, so never a real inbox; the test suite and manual testing use
// it). They stay active on production on purpose until about Dec 2027 (see
// D-0003 in docs/06-decisions.md); this only helps the team see which they are.
export const DEMO_EMAILS = ["owner@demo.com", "manager@demo.com", "student@demo.com"];

export function isDemoEmail(email) {
  const e = String(email ?? "").trim().toLowerCase();
  return DEMO_EMAILS.includes(e) || /@[^@]+\.test$/.test(e);
}

/** Prisma filter for demo/test users, matching isDemoEmail. */
export const demoUserWhere = {
  OR: [
    { email: { in: DEMO_EMAILS, mode: "insensitive" } },
    { email: { endsWith: ".test", mode: "insensitive" } },
  ],
};
