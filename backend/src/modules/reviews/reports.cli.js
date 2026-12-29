// The StayPookie team's tool for reported reviews (rules: docs/15-review-rules.md).
//   npm run reviews                                  lists open reports
//   npm run reviews keep   <reportId> "<reason>"
//   npm run reviews remove <reportId> "<reason>"
import { prisma } from "../../config/prisma.js";
import { decide, openReports } from "./review.reports.js";

const [action = "list", id, ...why] = process.argv.slice(2);
try {
  if (action === "list") {
    const rows = await openReports();
    for (const r of rows) {
      console.log(`\n${r.id}  ${r.createdAt.toISOString().slice(0, 10)}  ${r.reason}  ${r.review.property.name}\n  Report: ${r.details || "-"}\n  Review (${r.review.rating}/5): ${r.review.comment}`);
    }
    console.log(`\n${rows.length} open report${rows.length === 1 ? "" : "s"}`);
  } else if (["keep", "remove"].includes(action) && id) {
    console.log((await decide(id, { remove: action === "remove", why: why.join(" ") })).decision);
  } else {
    console.error('usage: npm run reviews [list | keep <reportId> "<reason>" | remove <reportId> "<reason>"]');
    process.exitCode = 2;
  }
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
