---
title: "Auth"
description: "Config: src/auth.ts (better-auth + Drizzle adapter, PostgreSQL). Tables: user, session, account, verification (FK cascade delete — deleting a user deletes sessions + accounts)"
---

## Sign-in methods

- Email + password (min 8 chars).
- Magic-link (email in production; in local dev the URL is printed in the terminal — see below). Token expires after 15 minutes.
- Google OAuth and GitHub OAuth — each one is enabled only when its `*_CLIENT_ID` / `*_CLIENT_SECRET` env values are present.

## Verification

- Links expire after 1 hour, auto sign-in after verification, redirects to `/onboarding`.
- Unverified users older than 2 days are purged by the cron (see `cron.md`).
- Sessions last 7 days.

## Local dev

- `NODE_ENV === "development"` → the magic-link URL is printed in the backend terminal (`[Magic Link] <url>`) and **no email is sent** (`auth.ts` returns early). Copy the URL from the terminal and open it — no email account or API key needed. Any other `NODE_ENV` sends the email instead.

## Guards and limits

- `/auth/*` goes straight to the better-auth handler. Business routes go through `authGuard`: 401 unauthenticated, 403 email not verified (see `data-flow.md`).
- better-auth rate limit: 20 requests / 2 min (brute-force protection); `/sign-in/magic-link` is stricter — 5 requests / 60 s. Business routes have their own per-user limiter (`rate-limiting.md`).
- Client IP from `x-forwarded-for` (proxy-aware), used by rate limiting.

## Roles

`src/permissions.ts` defines three roles over the access-control statements (workspace, project, task, archive, billing, setting, user):

- `admin` — everything, plus `user: manage`.
- `user` — full CRUD on their own workspace/project/task/archive/billing/setting; no user management.
- `restricted` — frozen account (e.g. unpaid balance): `workspace` read-only; `project`, `task`, `archive` keep `read` + `delete`; `billing` keeps `read` + `update`; `setting` keeps `read`/`update`/`delete`.

Routes opt in with `requirePermission(...)` (`src/lib/auth-middleware.ts`); the role comes from the DB session and is treated as untrusted input (unknown value = denied).

## Ownership rule

Every task/project query is scoped `WHERE id + userId` (+ same-project check on moves). A user can never read or change another user's data, even with a valid id.
