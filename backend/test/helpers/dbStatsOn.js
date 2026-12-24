// Import this before helpers/env.js to turn on the per-request query log
// (LOG_DB_STATS). It must be its own module: imports run before any other
// line of the importing file, so setting it there would be too late.
process.env.LOG_DB_STATS = "true";
