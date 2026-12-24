# 11 — Backups and Restore

How the production database can be recovered after a mistake, what that
recovery does **not** cover, and how to practise it safely.

> **Status (2026-12-21)**
>
> - Neon plan and history window confirmed by an administrator: **no**
> - Neon snapshots (manual or scheduled) confirmed, created or enabled: **unconfirmed**
> - Restore rehearsal done: **no** (the log in section 11 is empty)
> - Scheduled `pg_dump` exports: **not implemented**, decision pending ([D-0007](06-decisions.md))
> - Backup strategy for uploaded files (R2): **none yet**

Nothing in this page has been run against the real database. Every task below
is a procedure to follow, not a record of work done.

## 1. Purpose and scope

Rent records, receipts, payments and complaints live in one Neon (PostgreSQL)
database, shared by the API (`backend/`) and the `admin/` app. This page says
how to get data back after a bad deploy, a bad migration, or a mistaken
delete or update, and how to confirm the procedure works before we need it.

It is the written answer to "what happens if someone breaks the data". It is
not a promise of any particular recovery window — that depends on the Neon
plan and settings, which an administrator must confirm (section 4).

## 2. What a Neon restore covers

These are three distinct recovery mechanisms:

| Mechanism | What it is | Depends on the history window? | Where the copy lives |
| --- | --- | --- | --- |
| **Instant restore / point-in-time recovery** | Rewind a branch, or branch off, to a chosen time | **Yes** — only times inside the project's configured history window | Inside Neon |
| **Snapshots** | Separate restore points of a branch | **No** — Neon describes them as restore points that don't depend on the history window | Inside Neon |
| **External logical backups** | `pg_dump` / `pg_restore` files you keep yourself | No | Wherever we store them (outside Neon) |

Which of these exist for our project is **not confirmed** (section 4).

### Instant restore and branching from past data

Neon keeps a rolling history of each project's database changes (the
**history window**). Within that window you can:

- **Create a branch from past data** — a new branch holding the database as it
  was at a chosen date and time. It has its own compute and its own connection
  string, and it does not change the branch it was made from. This is how we
  inspect old data and how we rehearse.
- **Restore a branch from its history** (Neon calls this *Instant restore*) —
  rewinds an existing branch to an earlier point. This **overwrites that
  branch's current data and schema** and applies to every database on the
  branch. It is not a merge. Neon creates a backup branch automatically so the
  restore can be reversed.

### Snapshots

A snapshot captures the state of a branch at a point in time. Snapshots are
**another possible Neon recovery option**, in addition to the history window.
Because they don't depend on the history window, a snapshot can still exist
for a time that is older than the window.

- **Manual snapshots** can be created by hand (Neon says the feature is
  available to all users; the number allowed depends on the plan). Neon
  documents them as being taken on root branches only. Whether a manual
  snapshot ever expires depends on whether an expiry was set when it was made.
- **Scheduled snapshots** are created automatically on a schedule. Whether
  they are available depends on the Neon plan, and a schedule must be turned
  on to produce any.
- **Restoring a snapshot** has two forms in Neon. A *one-step restore* replaces
  the current branch in place, so it overwrites that branch's data and schema
  and needs the same approval as an in-place restore (section 5). A
  *multi-step restore* creates a new branch and leaves the current branch
  unchanged, which makes it a way to inspect old data without touching
  production. Neon documents some limits after a snapshot restore (for
  example, point-in-time restore is not supported on a branch created from
  one); read their page before relying on it (section 12). Connection details
  can also change after a snapshot restore, so re-check them (section 9).
- Snapshots are stored **inside Neon**. They are not an off-platform copy.

**Whether any snapshot exists, or any schedule is enabled, for our project is
not confirmed.** Do not assume one does.

What is recoverable is the data inside the Neon database: organizations,
users, properties, rooms, residents, charges, payments, refunds, receipts'
data, complaints, notices, and the rest of the schema.

## 3. What it does not cover

| Not covered | Why it matters |
| --- | --- |
| **Uploaded files in Cloudflare R2** (complaint photos and videos, resident documents) | Stored outside Neon. A database restore brings back the *rows* that point at files, not the files. **No backup strategy exists for R2 yet** — this is an open gap, to be decided separately. |
| **Environment variables and secrets** (JWT secrets, API keys, `DATABASE_URL`) | Kept in the hosting providers' settings, not in the database. Keep them recoverable somewhere safe, outside this repo. |
| **Razorpay and other payment-provider records** | The provider's own data. After a restore, the database can disagree with Razorpay (a payment captured after the restore point, for example). Reconcile by hand with the provider's dashboard. |
| **Email, push notifications and other external services** | Messages already sent cannot be unsent, and a restore can re-expose rows that were notified. |
| **Anything older than the history window** | Instant restore cannot rewind further than the configured window. A snapshot may still hold an older state, but only if one was created and kept (section 4). |
| **A copy outside Neon** | The history window and snapshots both keep data inside Neon. Neither is an off-platform copy; only an external logical backup (section 10) is. |
| **A copy that Neon itself keeps for its own recovery** | Not available to us for restores; do not count on it. |

Neon's documentation also lists features its database restore does not revert.
Read it before relying on a restore for anything beyond table data (links in
section 12).

## 4. History window and snapshots: how to confirm ours

How far back Instant restore can go is the project's **history window**. It is
set per project (not per branch) and its allowed maximum depends on the Neon
plan. Snapshots are separate restore points and are confirmed separately.

**This page deliberately does not state our plan, our window, our snapshot
retention, or Neon's plan limits.** They change, and only the console shows
what is configured today.

**To confirm** (the authorized Neon project administrator does this, after the
production decision owner approves):

1. Open the Neon console and select the StayPookie project.
2. Read the current plan.
3. Go to **Settings** > **Postgres** and read the **History window** setting.
4. On the project's **Backup & restore** page, check the **manual snapshots**:
   whether the feature is available to us, and whether any snapshot has
   actually been created.
5. On the same page, check the **scheduled snapshots**: whether the current
   plan allows them, whether a schedule is enabled (a schedule can be set to
   "No schedule"), and the configured frequency and retention.
6. Note the **latest available snapshot** (manual or scheduled) and its date.
7. Record everything below, with the date checked, and compare what exists with
   what the team needs (section 10).
8. If the history window and snapshots together do not give the team enough
   recovery, consider raising the window or the snapshot retention (if the
   plan allows) or using the `pg_dump` option in section 10.

| Item | Value | Checked by | Date |
| --- | --- | --- | --- |
| Neon plan | to be confirmed | to be confirmed | — |
| History window | to be confirmed | to be confirmed | — |
| Manual snapshots available / any created | to be confirmed | to be confirmed | — |
| Scheduled snapshots available on our plan | to be confirmed | to be confirmed | — |
| Scheduled snapshots enabled (frequency) | to be confirmed | to be confirmed | — |
| Snapshot retention | to be confirmed | to be confirmed | — |
| Latest available snapshot (date) | to be confirmed | to be confirmed | — |

## 5. Rules that always apply

- **Never use the live production branch for a rehearsal.** Practise on a
  separate inspection branch created from past data.
- **An in-place restore of the production branch needs the production decision
  owner's explicit approval first**, every time. It overwrites live data.
- Anything that touches the real database needs the team's approval before it
  runs (repo rule, [04-conventions.md](04-conventions.md)).
- Prefer the smallest recovery that works: inspect first, then copy back only
  the rows you need, and rewind a whole branch last.
- Never put a connection string, password or token in this repo, an issue or a
  chat. Use placeholders in documents.

## 6. Restore rehearsal (inspection branch)

Purpose: prove, once, that we can reach old data and that it is correct —
without touching production and without running our apps against it. The
rehearsal is **read-only**.

Before starting: the production decision owner has approved it in writing, the
Neon administrator is available, and today's entry is ready for the log in
section 11.

**Do not**, during a rehearsal: run the API, the `admin/` app, the web app or
the mobile app against the inspection branch; run migrations or seeds against
it; run any scheduled job; or point any hosting provider's settings at it.
Those could send real emails, push notifications and payment-related traffic,
or write to the copy.

**Treat the inspection branch as production data.** A branch created from past
production data contains real resident and payment information, however
temporary it is. While it exists:

- Restrict access to authorized people only. Do the rehearsal only when
  everyone who has access to the Neon project is someone who is allowed to see
  production data.
- Protect the branch's connection string and credentials. Do not paste them
  into chats, issues, documents, shell history you share, or screenshots.
- Do not export, download or share sensitive resident or payment data
  unnecessarily. Prefer counts, dates and a handful of identifiers over
  listing personal details, and keep any output on the administrator's own
  machine.
- Do not connect ordinary applications or background jobs to it (the API, the
  `admin/` app, the web and mobile apps, scheduled jobs).
- Delete the branch promptly once the rehearsal is complete (step 7 below).

Steps (Neon administrator):

1. In the Neon console open **Branches** > **New branch**.
2. Choose the production branch as the parent, then **Past data**, and pick a
   date and time that falls inside the history window (section 4), when the
   data is known to be good.
3. Name it clearly, for example `restore-rehearsal-YYYY-MM-DD`. Check the
   automatic-deletion option on the form and set it deliberately: the console
   may default to deleting the branch soon, which would remove it mid-check.
   Create the branch.
4. Open **Connect**, choose the new branch, and copy its **direct** (unpooled)
   connection string for `psql`. Keep it to yourself; do not paste it
   anywhere. Make sure the string is the inspection branch's and not
   production's.
5. Connect with `psql` and make the session read-only first:

   ```sql
   SET default_transaction_read_only = on;
   ```

6. Run the verification checks in section 8, using only `SELECT` statements.
7. Delete the inspection branch promptly when finished (Neon console:
   **Branches** > the branch's menu > **Delete**). It holds a copy of
   production data, and extra branches use storage and may cost money.
8. Fill in the log in section 11, including anything that went wrong.

A rehearsal counts as successful only if every applicable check in section 8
passes and the log entry is complete. The check marked "After a real restore
only" does not apply to a rehearsal and is excluded.

## 7. Restoring for real

Use this only after a real data problem, with approval. Work down the list and
stop at the first option that fixes the problem.

1. **Stop the damage.** Pause whatever is writing bad data (a job, a deploy, a
   person). Note the time the problem began.
2. **Inspect.** Create a branch from past data just before that time, exactly
   as in section 6, and confirm the good data is there. (Neon also offers
   read-only queries against a past point before restoring; see their docs.)
   If a suitable snapshot exists (section 4), a *multi-step* snapshot restore
   also produces a new branch and leaves the current one unchanged. A branch
   made this way holds production data too, so the section 6 precautions
   apply to it.
3. **Copy back only what is needed.** If a few rows or tables were damaged,
   export them from the inspection branch and apply them to production in a
   reviewed, approved change. Prefer this to rewinding everything, because
   rewinding also discards legitimate changes made since.
4. **In-place restore (last resort).** Only with explicit approval from the
   production decision owner, and with everyone who uses the app told in
   advance:
   - In the console: select the production branch, open **Backup & Restore**,
     **Restore from history**, choose the time, and confirm.
   - The restore overwrites that branch's data and schema and interrupts
     connections for a short time. The branch keeps its name and connection
     string.
   - Neon creates a backup branch holding the state just before the restore.
     Keep it until the result is verified. To undo the restore, restore again
     using that backup branch as the source.
   - Restoring from a snapshot with the *one-step* option is also an in-place
     overwrite and needs the same approval. Neon's snapshot restore notes
     describe how the backup branch and connection details behave, which can
     differ from an Instant restore; read them first (section 12).
5. **Verify** with section 8, then reconcile with Razorpay (section 3).
6. **Write it up** — what happened, which option was used, and what to change.

## 8. Verification checklist

Run against an inspection branch (read-only), or against production after a
real restore. Keep real connection strings out of this document.

- [ ] The branch is the one you meant to use (check the host name in the
      connection string against the console before connecting).
- [ ] Row counts of the main tables look plausible for the chosen time and are
      not zero. Compare with production for the same moment where possible:

  ```sql
  SELECT 'Organization' AS t, count(*) FROM "Organization"
  UNION ALL SELECT 'User', count(*) FROM "User"
  UNION ALL SELECT 'StudentProfile', count(*) FROM "StudentProfile"
  UNION ALL SELECT 'RentCharge', count(*) FROM "RentCharge"
  UNION ALL SELECT 'Payment', count(*) FROM "Payment"
  UNION ALL SELECT 'Complaint', count(*) FROM "Complaint"
  UNION ALL SELECT 'Upload', count(*) FROM "Upload";
  ```

- [ ] The newest records match the chosen point in time (for example the latest
      `createdAt` on payments and complaints is just before it):

  ```sql
  SELECT max("createdAt") FROM "Payment";
  SELECT max("createdAt") FROM "Complaint";
  ```

- [ ] The applied migrations match what that point in time should have, and
      none failed:

  ```sql
  SELECT migration_name, finished_at FROM _prisma_migrations ORDER BY started_at DESC LIMIT 5;
  ```

- [ ] A few specific records known to exist at that time are present and
      correct (a named resident, a known receipt, a known complaint).
- [ ] After a real restore only: the apps reconnect (section 9), and the
      balances of a few residents agree with Razorpay's records.

## 9. Application connection checks

Several things use the same Neon database, so check each one that matters:

| Component | Where it is configured |
| --- | --- |
| API (`backend/`) | `DATABASE_URL` (pooled) and `DIRECT_URL` (direct) in the backend host's environment |
| Admin app (`admin/`) | its own `DATABASE_URL` and `DIRECT_URL`, the same Neon database |
| Local `.env` files | developers' machines; must never point at production by accident ([D-0003](06-decisions.md)) |

- **Inspection branch:** it has its own host name. Never copy its connection
  string into any of the settings above.
- **In-place restore (Instant restore):** the branch keeps its connection
  string, so settings should not need to change. Confirm the API's
  `GET /ready` endpoint answers and the apps reconnect after the short
  interruption. After a snapshot restore, check the connection details
  against Neon's notes instead of assuming they are unchanged.
- **Any other new branch you intend to use** needs both URLs changed together,
  in every component above, by the backend maintainer, with approval. Check
  each one afterwards so no application is left on the wrong branch.
- After a restore, do **not** run `prisma migrate dev` or a seed. A normal
  deploy runs only `prisma migrate deploy`.

## 10. Backup strategy: do we also need `pg_dump`? (decision pending)

Neon's history window, snapshots and branches all live inside Neon. Neon
documents `pg_dump` and `pg_restore` as an available way to keep a logical
backup in storage you control, outside Neon, for example for disaster
recovery or compliance.

**This is not decided and nothing is implemented.** It depends on what we find
when we confirm **both** the history window **and** the snapshot configuration
in section 4. Tracked as [D-0007](06-decisions.md).

- If the confirmed history window and snapshot setup meet the team's recovery
  needs: record that reasoning in D-0007 and keep relying on Neon. Note that
  this still means every copy is inside Neon.
- If they do not, or the team wants a copy outside Neon: consider scheduled
  `pg_dump` exports to storage in a **separate account** from Neon. Use a
  direct (unpooled) connection string, and test restoring a dump into a
  scratch database before trusting it.
- Either way, **uploaded files in R2 need their own strategy**. A database
  restore or a database dump does not protect them.

Questions to settle first: how much data loss is acceptable (how old can the
newest recoverable copy be), how long a recovery may take, and who pays for
extra storage.

## 11. Responsibilities and approvals

Roles, not names. The people holding each role must be confirmed by the team.

| Role | Responsible for | Person |
| --- | --- | --- |
| Production decision owner / approver | Approving any restore rehearsal or real restore; deciding the `pg_dump` question | Pawan (to be confirmed) |
| Authorized Neon project administrator | Confirming the plan, history window and snapshot configuration; creating and deleting branches and snapshots; performing restores | to be confirmed |
| Backend maintainer (connection configuration) | Checking the API's and admin app's connection settings after any restore or branch change; reconciling with Razorpay | to be confirmed |

Pawan is the production decision owner for approvals. Whether Pawan holds
access to the Neon account is not assumed here; if not, the administrator acts
after approval.

### Rehearsal and restore log

Add one row per rehearsal or real restore. Leave blank until one happens.

| Date | Kind (rehearsal / real) | Approved by | Done by | Branch name | Restore point (time or snapshot) | Checks passed (section 8) | Time taken | Problems and notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |  |  |  |

## 12. Reference

Neon's own documentation (read the current version; terms and limits change):

- Instant restore (branch restore): <https://neon.com/docs/postgres/backup-restore/branch-restore>
- History window: <https://neon.com/docs/postgres/backup-restore/history-window>
- Branches (creating from past data, deleting): <https://neon.com/docs/manage/branches>
- Backup strategies: <https://neon.com/docs/postgres/backup-restore/backups>
- Snapshots, backup schedules and snapshot restore: <https://neon.com/docs/guides/backup-restore>
- Logical backups with `pg_dump`: <https://neon.com/docs/manage/backup-pg-dump>

In this repo:

- [BACKEND_HANDOFF.md](../BACKEND_HANDOFF.md) — "Database safety"
- [backend/README.md](../backend/README.md) — deploying
- [09-launch-checklist.md](09-launch-checklist.md) — production database items
- [06-decisions.md](06-decisions.md) — D-0003, D-0007

_Last reviewed: 2026-12-21_
