import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { demoUserWhere } from "../src/utils/demoAccounts.js";

// READ-ONLY. Lists demo/test accounts (the demo seed's @demo.com logins and any
// @*.test address) in the database DATABASE_URL points at, with what each of
// their organizations holds, so the team can decide what to remove. It never
// writes or deletes anything.
//
// Pointing it at the live database still needs the team's approval first (see
// the repo rules), so it only connects when run with --yes:
//
//   node scripts/list-demo-data.mjs          # shows which database it would read
//   node scripts/list-demo-data.mjs --yes    # lists the accounts
//
// Removing the demo seed afterwards: scripts/wipe-demo-seed.mjs (separate approval).

let target = "(DATABASE_URL not set)";
try {
  const u = new URL(process.env.DATABASE_URL ?? "");
  target = `${u.hostname}${u.port ? `:${u.port}` : ""}/${u.pathname.replace(/^\//, "")}`;
} catch { /* keep the placeholder */ }

console.log(`Database: ${target} (NODE_ENV=${process.env.NODE_ENV ?? "unset"})`);
if (!process.argv.includes("--yes")) {
  console.log("Nothing read. Run again with --yes once you're sure this is the database to check.");
  process.exit(0);
}

const prisma = new PrismaClient();
try {
  const users = await prisma.user.findMany({
    where: demoUserWhere,
    select: { email: true, role: true, orgId: true, disabledAt: true, createdAt: true },
    orderBy: [{ orgId: "asc" }, { email: "asc" }],
  });
  if (!users.length) {
    console.log("No demo or test accounts found.");
  } else {
    console.log(`\n${users.length} demo/test account(s):`);
    const orgIds = [...new Set(users.map((u) => u.orgId))];
    for (const orgId of orgIds) {
      const inOrg = users.filter((u) => u.orgId === orgId);
      const org = await prisma.organization.findUnique({ where: { id: orgId }, select: { name: true } });
      const byProperty = { property: { orgId } };
      const [allUsers, properties, students, charges, payments, complaints] = await Promise.all([
        prisma.user.count({ where: { orgId } }),
        prisma.property.count({ where: { orgId } }),
        prisma.studentProfile.count({ where: byProperty }),
        prisma.rentCharge.count({ where: byProperty }),
        prisma.payment.count({ where: byProperty }),
        prisma.complaint.count({ where: byProperty }),
      ]);
      const mixed = allUsers > inOrg.length;
      console.log(`\nOrganization "${org?.name ?? "?"}" (${orgId})`);
      console.log(`  ${mixed ? `MIXED: also has ${allUsers - inOrg.length} real-looking user(s). Do not delete the organization.` : "Only demo/test users."}`);
      console.log(`  Holds: ${properties} properties, ${students} residents, ${charges} rent charges, ${payments} payments, ${complaints} complaints`);
      for (const u of inOrg) {
        console.log(`  - ${u.email} (${u.role}, created ${u.createdAt.toISOString().slice(0, 10)}${u.disabledAt ? ", deactivated" : ""})`);
      }
    }
  }
} finally {
  await prisma.$disconnect();
}
