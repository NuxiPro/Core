---
title: "Features"
---

## Auth (`src/auth.ts`, tables `user`/`session`/`account`/`verification`)

- Email + password, magic-link (email in production, URL printed in the terminal locally), Google and GitHub OAuth (each enabled only when its env credentials are present).
- Email verification expires after 1 hour, auto sign-in after verification, redirects to `/onboarding`. Magic-link tokens expire after 15 minutes; sessions last 7 days.
- Roles `admin` / `user` / `restricted` are defined in `src/permissions.ts` and checked per route with `requirePermission` (`src/lib/auth-middleware.ts`).
- Rate limit on `/auth/*` (better-auth, 20 requests / 2 min). Deleting a user cascades to sessions + accounts. Details in `auth.md`.
- Rate limit on business routes: per-user, see `rate-limiting.md`.

## Tasks (`routes/kanban/`)

- Scoped per project: creation takes `{projectId}`, list requires `projectId` in query.
- Detail loads one task by ID. Update edits title, description, priority and due date; moving is a separate endpoint.
- Move (`updateTaskPosition`) takes `{ colId, overTaskId, insertBefore }`. The server validates ownership, resolves neighbors and computes the new position. Never let the client send positions. Details in `task-position-security.md`.
- Instant archive mode: when the target column is `Done` and `user_setting.archive_mode = "instant"`, the move endpoint archives the task instead of storing it — response `{ success, archived: true }`, no position. Shared helper: `logique/archive/archive-card.ts` (`archiveCard`, `getArchiveMode`), also used by `POST /newArchive` and reserved for the future time-based sweep. The client never decides this (zero trust).

## Projects (`routes/projects/`)

- List, create, delete, plus `GET /{projectId}/board` which returns the project and all its tasks in one call (used by the kanban page).
- Projects belong to a workspace (`workspaceId`) and have a unique slug per user.

## Workspaces (`routes/workspace/`)

- List, create, get by ID.
- Every account gets one default workspace at creation (`"My Workspace"`, seeded — see `seeding.md`). The frontend uses it as the `workspaceId` for the first project.

## Archive (`routes/archive/`)

- Full CRUD: `POST /{projectId}/newArchive`, `GET /getArchives`, `GET /getArchive/{id}`, `PATCH /updateArchive/{id}`, `PATCH /restoreArchive/{id}`, `DELETE /deletedArchive/{id}` — all scoped by `userId`, transactional move between `cards` and `archived_cards`.
- `logique/archive/archive-card.ts` holds the one archiving transaction every path reuses (explicit archive route, instant-mode drop, later the lazy sweep).
- Restore puts the task back at the end of "To Do". Frontend: `features/archive/` (cache key `["archived", projectId]`).

## Settings (`routes/setting/`)

- `GET /getSettings` / `PATCH /patchSettings` on the `user_setting` row: **theme and language only** — `archiveMode` / `archiveDelayDays` are commented out (see `../disabled-features.md`). The frontend settings dialog goes through these two endpoints.

## Seeding (`logique/InitUserAccount/`)

- Default rows are created once per account, right after user creation. Details in `seeding.md`.

## Cron (`lib/cron/`)

- `Bun.cron` via the `CRONS` registry: unverified accounts (>2 days) every 2 days, sessions older than 30 days monthly. Details in `cron.md`.

## Logging

- All backend modules, including `server.ts`, use `src/logique/logging/logger.ts` (tslog). Details in `logging.md`.
