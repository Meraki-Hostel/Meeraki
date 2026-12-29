# 07 — Getting Started (Local Setup)

Verified steps for running the real app, including gotchas.

## Prerequisites

- **Node.js ≥ 20** and npm.
- **Docker**, for the local PostgreSQL database (`docker-compose.yml` in the repo root). Never use the live database locally; see below.
- Each app installs on its own — no root `npm install`.

> Node not on PATH? `export PATH="/opt/homebrew/bin:$PATH"`.

## Run it (two terminals)

### 1. Backend → http://localhost:4000

```bash
docker compose up -d db  # repo root: PostgreSQL 16 on 127.0.0.1:5433, data kept in a Docker volume
cd backend
npm install
cp .env.example .env     # already points at the local database; set two random JWT secrets
npm run prisma:generate
npm run prisma:deploy    # create the tables in the local database
npm run db:seed          # demo owner/manager/student, local database only
npm run dev              # --watch on :4000
```

### 2. Frontend → http://localhost:5173

```bash
cd staypookie-frontend
npm install
cp .env.example .env     # VITE_API_BASE_URL=http://localhost:4000/api/v1
npm run dev
```

### 3. Mobile app (optional)

```bash
cd mobile && npm install && cp .env.example .env
# .env: EXPO_PUBLIC_API_BASE_URL=http://<your LAN IP>:4000/api/v1  (not localhost)
npm start
```

Expo Go works for most screens; Razorpay and push need a dev build
(`npm run android`). Details in [`mobile/README.md`](../mobile/README.md).

## Demo logins (after `npm run db:seed`)

| Role | Email | Password |
| --- | --- | --- |
| Owner | `owner@demo.com` | `meraki@123` |
| Manager | `manager@demo.com` | `meraki@123` |
| Student | `student@demo.com` | `meraki@123` |

(Password kept as `meraki@123` on purpose — it's hashed into existing DBs; see D-0004.)

## ⚠️ Keep off the live database

Your `backend/.env` should point at the local database from
`docker-compose.yml` with `NODE_ENV=development`, as `.env.example` does.
Never put the live Neon URL in it: anything you run locally (the API, seeds,
scripts) would read and write real data. Tests use their own local `*_test`
database and refuse anything else. Only the production API host has the live
URL. See D-0003 in [06-decisions.md](06-decisions.md).

If your `.env` is older and still has a Neon URL, switch it to the local one.

## Before you push

```bash
# frontend
npm run typecheck && npm run lint && npm run build
# backend
npm test
# mobile
npm run verify
```

## Prototype (demo only)

`prototype/` is mock-data-only. `cd prototype && npm install && npm run dev` —
never point it at the real API.

_Last reviewed: 2026-12-24_
