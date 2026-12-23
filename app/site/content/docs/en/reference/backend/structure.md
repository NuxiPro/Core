---
title: "Structure"
description: "Real code lives in app/backend/src/."
---

Real code lives in `app/backend/src/`.

```
src/
  index.ts                  # Hono app: basePath /api/v1, middleware, guards, mounts
  openapi.ts                # createOpenAPIHono() factory used by every route module
  auth.ts                   # better-auth config (magic-link, OAuth, verification, rate limit)
  permissions.ts            # access-control statements + roles: admin, user, restricted
  config/index.ts           # getColumnId / getColIdFromSqlId (colId string <-> quadrant int)
  drizzle/
    connection/index.ts     # pg Pool + Drizzle db instance
    database/pool-config.ts # resolveDatabasePoolMax (DATABASE_POOL_MAX env)
    schemas/
      auth-schema.ts        # user, session, account, verification
      workspace.ts          # workspace, projects, cards, archived_cards
      user-center.ts        # user_setting
  logique/
    archive/archive-card.ts # the one archiving transaction every path reuses
    column/                 # buildTask (UUID v7 + fractional index), MoveTask (reorder)
    InitUserAccount/        # account seeding: seed.ts + steps + user-language.ts
    logging/logger.ts       # createLogger (tslog)
  lib/
    CronCenter.ts           # registers every job in cron/index.ts, .stop() on shutdown
    magic-link-verify-logger.ts  # logs magic-link verification attempts (mounted in the chain)
    cron/index.ts           # CRONS registry — the only file to edit to add a job
    cron/purge-users.ts     # deletes unverified users older than 2 days
    cron/deleted-useless-session.ts  # deletes sessions older than 30 days
    rate-limiting/          # per-user API limiter + config + headers
    security-alert.ts       # logs stacked 403/429 refusals
    auth-middleware.ts      # requirePermission (role check per route)
  routes/
    kanban/                 # tasks: controler/ + task.router.ts + task.shemas.ts
    projects/               # controler/ (list, create, board, get/update, delete) + router + schemas
    workspace/              # controler/ (list, create, get) + router + schemas
    setting/                # getSettings / patchSettings
    archive/                # archive CRUD: controler/ + router + schemas
server.ts                   # Bun.serve, TLS in dev, graceful shutdown
utils/uuid.ts               # UUID v7 (Bun native)
utils/dateHelpers.ts        # ISO date helpers
utils/PlunkEmail/           # magic link + Plunk email sending
```

Rule: new resource = new folder under `routes/` with `controler/` + `*.router.ts` + `*.schemas.ts`, assembled in its `index.ts`, mounted with `.route()` in `src/index.ts`. Never put route logic elsewhere. A module serving user data also needs the `authGuard` + `apiRateLimit()` lines in `src/index.ts`.
