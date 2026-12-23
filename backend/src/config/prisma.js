import { AsyncLocalStorage } from "node:async_hooks";
import { PrismaClient } from "@prisma/client";
import { env, isProd } from "./env.js";
const g = globalThis;
const base = g.prisma || new PrismaClient({ log: isProd ? ["error"] : ["warn", "error"] });
if (!isProd) g.prisma = base;

// Per-request query counter, filled only while a request runs inside
// dbStats.run(...) (see middleware/dbStats.js). Off unless LOG_DB_STATS=true.
export const dbStats = new AsyncLocalStorage();

const withStats = (client) => client.$extends({
  query: {
    async $allOperations({ args, query }) {
      const stats = dbStats.getStore();
      if (!stats) return query(args);
      const started = performance.now();
      try {
        return await query(args);
      } finally {
        stats.queries += 1;
        stats.ms += performance.now() - started;
      }
    },
  },
});

export const prisma = env.logDbStats ? withStats(base) : base;
