# 01 — Vision & Target

> Matches how the app works today. Business calls still open (the launch
> date) live in [09-launch-checklist.md](09-launch-checklist.md).

## What StayPookie is

A **hostel / PG management system** — one backend API, three user roles.

| Role | Does |
| --- | --- |
| **Owner** | Runs one or more properties; sees occupancy and money across all of them. |
| **Manager / Warden** | Runs one property day-to-day: beds, payments, student requests. |
| **Student** | Pays rent, sees dues, raises complaints/leave. |

Built for the **Indian hostel/PG market**: ₹ rent, **Razorpay** online
payments, `Asia/Kolkata` business day.

## The target

A hostel owner runs their property end-to-end in StayPookie — no
spreadsheets, no paper. Students are onboarded to beds, rent is collected
online and reconciled automatically, and daily requests (complaints, leave,
visitors) are handled in one place that works on a phone.

- **Market:** small-to-mid Indian hostels/PGs (one owner, one or a few buildings).
- **First customers:** several real hostels already use StayPookie in production, each with its own owner account. ("CV Raman" in the production data is a test hostel, not a customer.)
- **Why pay for it:** one dashboard replacing rent-register + WhatsApp + cash-book, with online rent collection as the headline feature.
- **Launch:** the 11 Nov 2026 date has passed; the new public go-live date is to be agreed. Every module is built; what's left is deploy + verify — see [09-launch-checklist.md](09-launch-checklist.md).

## Status

Every module is live (see [03-roadmap.md](03-roadmap.md)) — the build-out
finished ahead of plan. What's left is proving it in the pilot:

1. **Core occupancy & money — done.**
2. **Daily operations — done** (complaints, leave, visitors, maintenance, inventory, staff, announcements, events, feedback, documents, settings, search, emergency).
3. **Mobile — built, not yet released.** One Expo app for students, managers and owners on the existing API — see [10-mobile-app.md](10-mobile-app.md).

Four **planned features** come after: postpaid rent, printable biodata,
Google-Drive backup, and a landing-page builder (last). Details in
[03-roadmap.md](03-roadmap.md).

## Success = the pilot works

- [ ] Every current resident onboarded to a bed.
- [ ] A month's rent collected and reconciled inside the app, not a spreadsheet.
- [ ] A student pays online; the owner sees it marked paid with no manual entry.
- [ ] Complaints/leave raised and resolved in-app.
- [ ] The owner wouldn't want to go back to their old workflow.

## Explicitly not the target (for now)

No accounting/GST/payroll · no multi-language (English
first) · not a marketplace — we manage existing hostels, not help students
find them.

_Last reviewed: 2026-12-23_
