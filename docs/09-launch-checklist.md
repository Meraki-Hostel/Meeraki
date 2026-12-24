# 09 — Launch Checklist

**Public go-live: to be agreed by the team.** The 11 Nov 2026 date in D-0005 has passed; write the new date here once it is agreed.

All 22 modules are built (PR #35). What is left is **deploying, verifying and the store/compliance work**, not building.

> "Users can use the platform completely" means the **whole product** — see D-0005.

**How to read this:** `[x]` means merged to `main`. `PR #n` means the work is written but still open for review, so it is not done. `Owner` is who is assigned to the issue; `Target` is `TBD` until the team agrees a date. Update this file in the same PR that closes an item.

## Payments

- [ ] **Live Razorpay payments** and one real payment — #76 · Owner: Pawan · Target: TBD
- [ ] **Online rent and push tested on a real Android phone** — #44 · Owner: Pawan · Target: TBD
- [x] Online pay-now, refunds and owner payout accounts are built — PR #35, `8b57e2e` (Razorpay Route split payments)

## Accounts, hosting, database

- [ ] **Hosting accounts and domain** — the API is on Render and the web app at `app.staypookie.com` (DNS checked from outside on 2026-12-23, PR #123). Services, DNS and owners are listed in [12-accounts-and-access.md](12-accounts-and-access.md); still to do: give a second person access to each service. #119 · Owner: Pawan · Target: TBD
- [ ] **Local dev and tests kept off the live database** ([D-0003](06-decisions.md)) — PR #131 · #75 · Owner: Neeraj-NP · Target: TBD
- [x] Demo accounts and demo hostels stay active on production until about Dec 2027 (D-0003); a read-only script lists them — PR #112
- [ ] **First owner** — confirm the real organization and owner, set a strong password, remove the seed owner env vars. #120 · Owner: Pawan · Target: TBD
- [ ] **Production env and migrations** — API hosted **in Singapore, the database's region** (see "Deploying" in `backend/README.md`); prod env vars set: `NODE_ENV`, `DATABASE_URL`, `DIRECT_URL`, two distinct JWT secrets, `APP_TIMEZONE`, `PAYMENT_MODE`, Razorpay keys, `CORS_ORIGINS` = the web app URL (see "Boot-time guards" below); `VITE_API_BASE_URL` set on the web host; `npm run prisma:deploy` run, and the production seed if needed. #121 · Owner: Pawan · Target: TBD
- [x] `[review]` lines in [01-vision.md](01-vision.md) resolved — PR #123 · #122

## Reliability

- [x] Backup and restore procedure written — PR #107 · #78
- [ ] **Backups — confirm the plan** — the authorized Neon project administrator confirms the Neon plan, the configured history window and the snapshot setup (manual snapshots, scheduled snapshots, retention, latest snapshot) in the console and records them in [11-backups-and-restore.md](11-backups-and-restore.md). Decide `pg_dump` ([D-0007](06-decisions.md)) after that.
- [ ] **Backups — confirm the procedure and owner** — the restore procedure is reviewed, and the responsible administrator and the backend maintainer are named (people to be confirmed).
- [ ] **Backups — restore rehearsal** — an approved rehearsal on a separate inspection branch created from past data (read-only checks, no app run against it).
- [ ] **Backups — record the outcome** — the rehearsal result is written in the log in [11-backups-and-restore.md](11-backups-and-restore.md).
- [x] How to keep the API awake and set up email delivery is written down, and the API refuses a placeholder `MAIL_FROM` — PR #125 · #79
- [ ] **Confirm both on production** — an uptime monitor pings `/health`, and a password reset and an invitation reach a Gmail inbox (steps in `backend/README.md`) · Owner: TBD · Target: TBD
- [ ] **Error tracking** for the API, website and mobile app — #74 · Owner: Neeraj-NP · Target: TBD
- [x] Backend tests and frontend checks run on every PR — PR #6
- [ ] **Full test pass of every page for all three roles**, on production: log in as each role, add a property, room and bed, assign a student, record a payment, open a receipt, then every other page — #88 · Owner: Bhagwati23 · Target: TBD

## Sign-in and invitations

- [x] Password reset and invitations are built (`forgot-password` in the API and `RecoveryPages.tsx`; the invitations module). Email delivery is checked under Reliability.
- [x] Change password from My account on the web — PR #124

## Privacy, terms and support

- [x] Privacy policy and terms pages — PR #81 · #71
- [ ] **Privacy and terms read by the mentor** before launch (not legal advice) — #71 · Owner: Rakshita-0206 · Target: TBD
- [x] Account and data deletion — request API and page PR #82 · #72; owner closes the account PR #93 · #83; in the mobile app PR #92 · #84
- [ ] **Support email** created and shown in the app and website — #85 · Owner: Pawan · Target: TBD
- [x] SMS alerts switch hidden — PR #80 · #73

## Security fixes (audit findings)

- [x] body-parser — PR #109 · #96
- [x] react-router-dom — PR #127 · #94
- [x] mobile build tools (cross-spawn) — PR #100 · #97
- [x] zod: finding accepted, with a guard test — PR #102 · #98

## Android app on Google Play

- [x] Web links in the release build and no dead store button — PR #108 · #43
- [ ] **Check the four web links on a real preview build** · Owner: Pawan · Target: TBD
- [x] Release prep and Play release guide — PR #126 · #77
- [ ] **Play Console listing**, data-safety form and an internal test track build — #77 · Owner: Pawan · Target: TBD
- [ ] Depends on the support email above; the privacy and deletion pages Play also needs are merged.

## Go-live day

1. Final deploy of both apps with production env.
2. Confirm the owner can log in on the production URL.
3. Confirm CORS — no console errors.
4. If online payments are on: one real test transaction and webhook confirmation (#76).
5. Hand the URL and owner credentials to the first hostel.

## Boot-time guards (backend refuses to start misconfigured)

`PAYMENT_MODE=simulated` rejected in prod · `razorpay` mode requires all
three keys · live keys require live mode explicitly enabled · JWT secrets
≥32 chars, not placeholders, distinct · `CORS_ORIGINS` set and not `*`.

_Last reviewed: 2026-12-25_
