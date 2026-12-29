# 06 — Decision Log

One entry per decision, newest first, a few lines each — so we don't
re-argue settled questions.

---

### D-0007 — Database backups: is Neon's history enough, or do we also keep `pg_dump` copies? _(OPEN)_

- **Status:** Open. Nothing is implemented; no scheduled export exists. Page: [11-backups-and-restore.md](11-backups-and-restore.md).
- **Context:** rent, payments, receipts and complaints live in one Neon database. How far back it can be restored depends on the project's history window and on any Neon snapshots (manual or scheduled), none of which the authorized Neon administrator has yet confirmed in the console. Uploaded files in R2 are not covered by Neon at all.
- **Options:** (a) rely on Neon's history window and snapshots if they meet our recovery needs, and record why (both keep data inside Neon); (b) also run scheduled `pg_dump` exports to storage in a separate account; (c) separately, decide how R2 files are backed up (needed under either option).
- **Decision:** pending. First confirm the history window and the snapshot configuration, then decide; owner of the decision: production decision owner (to be confirmed).
- **Consequence:** No separate database backup or recovery path is currently documented. Neon's history window and snapshot configuration both remain unconfirmed, and a restore rehearsal has not yet been done.

---

### D-0006 — Mobile app: Expo, one app for all roles

- **Status:** Decided (13 Nov). Plan in [10-mobile-app.md](10-mobile-app.md).
- **Context:** the API was built mobile-ready; users want a phone app, not just the web.
- **Decision:** React Native + Expo in a new `mobile/` folder; one app, role picked at login; students first, then managers, then owners. Setup-heavy screens (admission wizard, payouts KYC, plans, settings) stay on the web for v1. *Changed 28 Dec 2026:* the app now covers everything the web does, so a hostel can run on phones alone.
- **Why:** same language as the web app, so the contract types carry over by copy; one codebase for both stores; Flutter would mean re-modelling the contract in Dart.
- **Consequence:** contract files are copied into `mobile/src/contract/` with a drift check; push notifications need a new `Device` table (migration needs approval).

---

### D-0005 — Launch date and scope

- **Status:** Decided. Public go-live **11 Nov 2026, 1 PM IST**; team cutoff **10 Nov, 11:59 PM IST**.
- **Update (8 Nov, PR #35):** the scope question is moot — all 22 modules landed in one PR. Nothing is cut for launch; remaining work is deploy + verify ([09-launch-checklist.md](09-launch-checklist.md)), not building.
- **Still to confirm [Pawan]:** real Razorpay (needs KYC + public webhook) or offline-recording only.

---

### D-0004 — Renamed Meraki → StayPookie

- **Status:** Decided (PR #39).
- **Consequence:** case-preserving rename everywhere; frontend folder is `staypookie-frontend/`. Kept on purpose: demo password `meraki@123` (hashed in the existing DB — renaming breaks logins) and one comment in an already-applied Prisma migration (checksum integrity).

---

### D-0003 — Local dev doesn't use the live database

- **Status:** Decided (Dec 2026, #75).
- **Context:** early on, `backend/.env` had `NODE_ENV=production` and pointed at the live Neon database, so running the API locally read and wrote real data. Testing against it left demo/test accounts on the live site (#75).
- **Options:** (a) a separate Neon dev branch, (b) a local Postgres, (c) accept it and be careful.
- **Decision:** (b). Nobody runs anything against the live database from a laptop:

  | Where | `DATABASE_URL` points at | `NODE_ENV` |
  | --- | --- | --- |
  | Production API (Render) | the live Neon database, set only in Render's environment settings | `production` |
  | Local dev (`npm run dev`, seeds, scripts) | the local Postgres from the repo-root `docker-compose.yml` (`docker compose up -d db`); this is what `backend/.env.example` now points at | `development` |
  | Automated tests | a local `*_test` database (`npm run test:db:up`); the test harness refuses anything else | `test` |

  If someone needs to try something against Neon itself (for example a slow cold start), they use their own Neon branch, never the production one.

  Only Pawan (or whoever holds the Neon admin login) keeps the production URL. Anything run against it (migrations, `db:seed:prod`, clean-up scripts) needs the team's OK first, as the repo rules already say.
- **Why local Postgres and not a Neon dev branch:** it was already set up (`docker-compose.yml`, root README), it works offline, it costs nothing, and a mistake there can't reach production.
- **Demo accounts on production (#75):** decided by Pawan on 2026-12-23. The demo/test accounts (`@demo.com` seed logins, any `@*.test` address) and the demo hostels stay active on production until about Dec 2027, and the API does not block them. The repo is public and the seed password `meraki@123` is written in it (CLAUDE.md, the READMEs, `backend/prisma/seed.js`), so keeping these accounts is only safe if their production passwords are different. A check on 2026-12-21 found a demo login still using the seed password on the live API. Until someone with production access changes them and notes the date here, treat these accounts as open to anyone who reads the repo. `node backend/scripts/list-demo-data.mjs --yes` lists them read-only (and flags organizations that also have real users) whenever the team wants to check or clean up. Removing leftover test rows from production is not needed until then.

---

### D-0002 — Real frontend is API-only, no mock fallback

- **Status:** Decided (`services/index.ts`).
- **Why:** a silent mock fallback hides broken integrations and lies to users. Unbuilt modules show "unavailable" instead.

---

### D-0001 — Three separate apps, one repo

- **Status:** Decided.
- **Why:** the clickable prototype must never be confused with the real product. Separate folders, separate deploys, no shared install. See [02-architecture.md](02-architecture.md).

---

_New entry template:_

```
### D-00XX — <title>
- **Status:** Decided / Open
- **Context:** why this came up
- **Decision:** what we chose
- **Consequence:** what it means going forward
```

_Last reviewed: 2026-12-23_
