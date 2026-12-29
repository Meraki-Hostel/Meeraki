# StayPookie — Project Documentation

The planning brain of the project: code tells you *how* things work now; these
docs tell you *what*, *why*, and *what's left*.

> Keep these honest — fix a doc in the same change as the code it describes.

## What's in here

| File | For |
| --- | --- |
| [01-vision.md](01-vision.md) | The target: what StayPookie is, who it's for, what "done" means. |
| [02-architecture.md](02-architecture.md) | The three apps and the rules that keep them separate. |
| [03-roadmap.md](03-roadmap.md) | What's live and what's still ahead. |
| [04-conventions.md](04-conventions.md) | Working rules — read before changing code. |
| [05-todo.md](05-todo.md) | The running task board. |
| [06-decisions.md](06-decisions.md) | Why we chose things. |
| [07-getting-started.md](07-getting-started.md) | How to run the app locally. |
| [08-data-model.md](08-data-model.md) | Entities, glossary, API surface. |
| [09-launch-checklist.md](09-launch-checklist.md) | Go-live checklist and dates. |
| [10-mobile-app.md](10-mobile-app.md) | Mobile app (Expo, all roles): scope, API use, backend work, milestones. |
| [11-backups-and-restore.md](11-backups-and-restore.md) | Database backups, what a restore covers and doesn't, and how to rehearse one safely. |
| [12-accounts-and-access.md](12-accounts-and-access.md) | Outside services, DNS, who owns each account and who else has access. |
| [13-deletion-requests.md](13-deletion-requests.md) | Account and data deletion requests: how they arrive and what the hostel does. |
| [14-play-store-release.md](14-play-store-release.md) | Publishing the app on Google Play: setup, builds, store text, declaration answers. |
| [15-review-rules.md](15-review-rules.md) | Public reviews: the rules, how the team decides a report, and what to settle before turning them on. |

Companion docs at the **repo root** (read outside this planning context too):
[`../spec.md`](../spec.md) (full product spec) and
[`../BACKEND_HANDOFF.md`](../BACKEND_HANDOFF.md) (API contract).

## Using it

- **Starting work?** Check [05-todo.md](05-todo.md) + [03-roadmap.md](03-roadmap.md), then [04-conventions.md](04-conventions.md).
- **Finished something?** Tick it off in the same PR.
- **Made a non-obvious call?** One line in [06-decisions.md](06-decisions.md).
- **Target changed?** Update [01-vision.md](01-vision.md).

_Last reviewed: 2026-12-21_
