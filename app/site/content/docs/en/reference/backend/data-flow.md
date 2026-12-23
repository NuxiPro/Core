---
title: "Data flow"
---

## Client → server (overview)

```
Browser (React)
   │  TanStack Query hook  (e.g. useTasks)
   │  → api function  (e.g. getBoard)
   │  → Hono client hc<AppType>  (typed, cookies included)
   ▼  HTTP JSON
Server (Bun/Hono /api/v1)
   │  middleware chain → authGuard (401/403) → apiRateLimit (429)
   │  → controller → Drizzle
   ▼  PostgreSQL
   │  JSON response (reverse path)
```

## Request checkpoints

Every request passes these checkpoints, in order:

1. **Timer + audit** — `httpLogger` notes method + path; `securityAlert` counts refusals for the operator alerting.
2. **Network guards** — CORS (origin allowed?) → `secureHeaders` → CSRF → `compress`.
3. **Error handler** — Zod failures become `400 {"error":"Invalid data"}`; 5xx goes to Sentry in production, to the local log in development.
4. **Auth guard** — `/setting/*`, `/kanban/*`, `/projects/*`, `/workspaces/*`, `/archive/*`: no session → 401, email not verified → 403. Sets `user` + `session` for the handler. (`/auth/*` skips this step.)
5. **Rate limit** — same paths: per-user window, over-limit → 429 with `X-RateLimit-*` headers (see `rate-limiting.md`).
6. **Handler** — better-auth handler or module controller → Drizzle → PostgreSQL → JSON response. Bodies are validated by `@hono/zod-openapi` (missing → 400, wrong `Content-Type` → 415) — there is no body middleware (see `maintenance.md`).

When the response is ready, `httpLogger` writes exactly one line:

```
PATCH /api/v1/kanban/updateTask/abc → 200 (12ms)
```

- 2xx/3xx → `info` (dev only)
- 4xx → `warn` (dev only — the production minimum level is `ERROR`)
- 5xx → `error` (always shown)

So in production only errors and alerts are printed; successes and 4xx stay development-only.

## 1. Entry (`server.ts` + `src/index.ts`)

- `Bun.serve` on `PORT` (default 8080), plain HTTP — the backend never terminates TLS itself (Caddy does). Shutdown order: HTTP server → `CronCenter.stop()` → `pool.end()`.
- `FRONTEND_URL_ALLOWED` is required at boot (throws if missing). No `.env` values are documented here.
- `AppType` is inferred from the app and exported. The frontend imports it for type-safe calls. Never hand-edit it.

## 2. Routes (one pattern everywhere)

Each module follows: `controler/*.ts` (logic) + `*.router.ts` (OpenAPI route definitions) + `*.schemas.ts` (Zod input/output).

- `kanban`: `POST /{projectId}/newTask`, `GET /getTask?projectId&limit&offset`, `GET /getTask/{id}`, `PATCH /updateTask/{id}`, `PATCH /updateTaskPosition/{id}`, `DELETE /deletedTask/{id}`
- `projects`: `GET /`, `POST /newProjects`, `GET /{projectId}`, `PATCH /{projectId}`, `GET /{projectId}/board` (project + tasks in one call), `DELETE /deletedProject/{id}`
- `workspaces`: `GET /`, `POST /NewWorkspace`, `GET /{id}`
- `setting`: `GET /getSettings`, `PATCH /patchSettings`
- `archive`: `POST /{projectId}/newArchive`, `GET /getArchives`, `GET /getArchive/{id}`, `PATCH /updateArchive/{id}`, `PATCH /restoreArchive/{id}`, `DELETE /deletedArchive/{id}`

## 3. Database

- Single `pg` Pool (max from `DATABASE_POOL_MAX`, default 10) + one Drizzle `db` instance in `drizzle/connection/index.ts`. Never create another pool. Details in `db.md`.
- Tables: `user`, `session`, `account`, `verification` (auth) + `workspace`, `projects`, `cards`, `archived_cards` + `user_setting`, `user_consent` (terms acceptance — reserved for GDPR).
- `quadrant` stores an integer; conversion always goes through `src/config/index.ts`.
- Task order uses fractional-index positions scoped per user/project/column; the server computes positions, the client only says where it dropped.
