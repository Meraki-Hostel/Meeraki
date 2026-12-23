import { env } from "../config/env.js";
import { dbStats } from "../config/prisma.js";

// With LOG_DB_STATS=true (development only), prints one line per request:
//   [db] GET /api/v1/students/me 200 - 6 queries, 41 ms in DB, 55 ms total
// "ms in DB" adds up every query, so queries run in parallel can make it larger
// than the total. Use it to compare a route before and after a change.
export function dbStatsLogger(req, res, next) {
  if (!env.logDbStats) return next();
  const stats = { queries: 0, ms: 0 };
  const started = performance.now();
  res.on("finish", () => {
    const total = performance.now() - started;
    console.log(`[db] ${req.method} ${req.originalUrl} ${res.statusCode} - ${stats.queries} queries, ${stats.ms.toFixed(0)} ms in DB, ${total.toFixed(0)} ms total`);
  });
  dbStats.run(stats, next);
}
