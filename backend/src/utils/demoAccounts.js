// No config import here: scripts/list-demo-data.mjs uses this without loading the
// server's env checks. Callers pass env.blockDemoAccounts in.

// Accounts whose passwords are public: the demo seed's three logins (password in
// the README) and anything on a `.test` domain (reserved, so never a real inbox;
// the test suite and manual testing use it). None of them may be used on the
// live site.
export const DEMO_EMAILS = ["owner@demo.com", "manager@demo.com", "student@demo.com"];

export function isDemoEmail(email) {
  const e = String(email ?? "").trim().toLowerCase();
  return DEMO_EMAILS.includes(e) || /@[^@]+\.test$/.test(e);
}

/** True when this account must be refused: pass env.blockDemoAccounts (on in production). */
export const demoAccountBlocked = (email, block) => Boolean(block) && isDemoEmail(email);

/** Prisma filter for demo/test users, matching isDemoEmail. */
export const demoUserWhere = {
  OR: [
    { email: { in: DEMO_EMAILS, mode: "insensitive" } },
    { email: { endsWith: ".test", mode: "insensitive" } },
  ],
};

/** Demo/test users that are still active (not deactivated). Read-only. */
export function findActiveDemoUsers(prisma) {
  return prisma.user.findMany({
    where: { ...demoUserWhere, disabledAt: null },
    select: { id: true, email: true, role: true, orgId: true },
    orderBy: { email: "asc" },
  });
}

/**
 * Called once at startup on production. Logs a warning listing any active
 * demo/test accounts so they get cleaned up; sign-in is already refused for them.
 */
export async function warnAboutDemoUsers(prisma, log = console.warn) {
  const users = await findActiveDemoUsers(prisma);
  if (users.length) {
    log(
      `WARNING: ${users.length} demo/test account(s) exist in this database: ${users.map((u) => u.email).join(", ")}. ` +
      "Sign-in is refused for them on production. List them with `node scripts/list-demo-data.mjs` and remove them after the team agrees.",
    );
  }
  return users;
}
