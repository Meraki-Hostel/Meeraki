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

- [ ] **Hosting accounts and domain** — the API is on Render and the web app at `app.staypookie.com` (per `mobile/eas.json`), but access sharing and DNS ownership are not written down anywhere. Needs an issue · Owner: Pawan · Target: TBD
- [ ] **Production DB is launch-ready** — no leftover test rows, and D-0003 decided (separate Neon branch for testing). Demo and test logins blocked in production: PR #112 · #75 · Owner: Neeraj-NP · Target: TBD
- [ ] **First owner** — confirm the real organization and owner, set a strong password, remove the seed owner env vars. Needs an issue · Owner: Pawan · Target: TBD
- [ ] **Production env and migrations** — prod env vars set (see "Boot-time guards" below), `npm run prisma:deploy` and the production seed run. Needs an issue to confirm · Owner: Pawan · Target: TBD
- [ ] **Review the docs** — the `[review]` lines in [01-vision.md](01-vision.md). Needs an issue · Owner: Pawan · Target: TBD

## Reliability

- [ ] **Backups and a tested restore** — PR #107 · #78 · Owner: Bhagwati23 · Target: TBD
- [ ] **API kept awake, and emails really arrive** (Resend domain verified) — #79 · Owner: Bhagwati23 · Target: TBD
- [ ] **Error tracking** for the API, website and mobile app — #74 · Owner: Neeraj-NP · Target: TBD
- [x] Backend tests and frontend checks run on every PR — PR #6
- [ ] **Full test pass of every page for all three roles**, on production — #88 · Owner: Bhagwati23 · Target: TBD

## Sign-in and invitations

- [x] Password reset and invitations are built (`forgot-password` in the API and `RecoveryPages.tsx`; the invitations module). Delivery of the emails is checked in #79.

## Privacy, terms and support

- [ ] **Privacy policy and terms pages** — PR #81 · #71 · Owner: Rakshita-0206 · Target: TBD
- [ ] **Privacy and terms read by the mentor** before launch (not legal advice) — #71 · Owner: Rakshita-0206 · Target: TBD
- [ ] **Account and data deletion** — request API and page PR #82 · #72; owner closes the account PR #93 · #83; in the mobile app PR #92 · #84 · Owner: Rakshita-0206 · Target: TBD
- [ ] **Support email** created and shown in the app and website — #85 · Owner: Pawan · Target: TBD
- [ ] **SMS alerts switch** hidden or built — PR #80 · #73 · Owner: Rakshita-0206 · Target: TBD

## Security fixes (audit findings)

- [ ] body-parser — PR #109 · #96 · Owner: Neeraj-NP
- [ ] react-router-dom — #94 · Owner: Bhagwati23
- [ ] mobile build tools (cross-spawn) — PR #100 · #97 · Owner: Rakshita-0206
- [ ] zod — PR #102 · #98 · Owner: Rakshita-0206

All Target: TBD.

## Android app on Google Play

- [ ] **Web links in the release build** and no dead store button — PR #108 · #43 · Owner: Pawan · Target: TBD
- [ ] **Release prep merged** (`feature/mobile-release-prep`) — it has no PR yet · #77 · Owner: Pawan · Target: TBD
- [ ] **Play Console listing**, data-safety form and an internal test track build — #77 · Owner: Pawan · Target: TBD
- [ ] Depends on the privacy, deletion and support-email items above (Play needs all three).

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

_Last reviewed: 2026-12-22_
