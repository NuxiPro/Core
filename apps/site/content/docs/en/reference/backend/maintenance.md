---
title: "Maintenance rules"
description: "Follow these when touching the API."
---

Follow these when touching the API.

## Entry and base path

- `server.ts` starts Bun on `PORT` (default 8080), plain HTTP — the backend never terminates TLS itself (Caddy does); shutdown order: HTTP server → `CronCenter.stop()` → `pool.end()`.
- App lives in `src/index.ts`, base path is `/api/v1` (not `/api`).
- Four routes are registered **before** `basePath` and skip the whole chain below: `GET /health` (Docker liveness probe), `GET /login`, `GET /onboarding`, `GET /` (redirect to the app).
- Middleware order (exact): `httpLogger` → `securityAlert` → `magicLinkVerifyLogger` → CORS (`FRONTEND_URL_ALLOWED`, throws if missing) → `secureHeaders` → CSRF → `compress` → error handler → `authGuard` on `/setting/*`, `/kanban/*`, `/projects/*`, `/workspaces/*`, `/archive/*` → `apiRateLimit()` on the same paths → `/auth/*` handler → modules.

## Auth, limits, body

- `authGuard` returns 401 when unauthenticated, 403 when email is not verified; it sets `user` + `session` for the handler.
- `apiRateLimit()` must stay **after** the guard (it keys on the user id) — see `rate-limiting.md`.
- POST/PATCH bodies are enforced by `@hono/zod-openapi`, not by a middleware: every `body:` declaration **must** set `required: true`, otherwise a bodyless request reaches the handler as `c.req.valid("json") === {}` with Zod never run. Missing body → 400, wrong `Content-Type` → 415, malformed JSON → 400. A pure-action PATCH with no payload (`/restoreArchive/{id}`) declares no `body:` at all and needs no exemption.
- Never trust client input for ownership: scope queries by the session user.

## Types and IDs

- `AppType` is inferred from the app (`src/index.ts`). Never hand-edit it; the frontend consumes it directly.
- New module = folder under `routes/` + `.route()` in `src/index.ts` + `authGuard` / `apiRateLimit` lines if it serves user data + `required: true` on every `body:` it declares.
- `colId` (string) ↔ `quadrant` (integer) always goes through `getColumnId()` / `getColIdFromSqlId()` in `src/config/index.ts`.
- IDs are UUID v7 from `utils/uuid.ts` (Bun native). Never generate IDs on the client.
- Task positions use `fractional-indexing` (`buildTask` in `src/logique/column/task.ts`).

## Database and seeding

- One pool, one `db` instance (`src/drizzle/connection/index.ts`) — never create another pool (`db.md`).
- Schema changes: `bun run db:generate` → `bun run db:deploy`.
- New default row for every account → `seeding.md`.
- New cron job → `cron.md`.

## Frontend contract

- The frontend consumes `AppType` through the Hono RPC client — a breaking route/schema change breaks the build over there, which is intended: fix both sides in the same change.
