---
title: "Backend"
description: "API in app/backend/. Bun + Hono (OpenAPI) + Drizzle ORM (PostgreSQL) + better-auth. Types exported as AppType for the frontend Hono RPC client."
---

API in `app/backend/`. Bun + Hono (OpenAPI) + Drizzle ORM (PostgreSQL) + better-auth. Types exported as `AppType` for the frontend Hono RPC client.

## Run

```bash
bun install
bun run dev          # watch mode, port 8080
bun run start        # production
bun run typecheck
bun run lint
bun run test

# Database
bun run db:generate  # create a migration from schema changes
bun run db:migrate   # apply migrations locally (drizzle-kit, .env.development)
bun run db:deploy    # apply migrations on the deployment database
bun run db:push      # push schema directly (drizzle-kit)
bun run db:studio    # visual DB explorer
```

Entry: `server.ts` → `src/index.ts`. Base path is `/api/v1`.

## Docs

- [`structure.md`](./structure.md) — folders and where to put code
- [`data-flow.md`](./data-flow.md) — request → guards → route → Drizzle
- [`features.md`](./features.md) — auth, tasks, projects, workspaces, archive, settings, cron
- [`auth.md`](./auth.md) — sign-in methods, verification, roles
- [`db.md`](./db.md) — pool configuration and rules
- [`seeding.md`](./seeding.md) — default data created at account creation
- [`rate-limiting.md`](./rate-limiting.md) — the three limit layers
- [`cron.md`](./cron.md) — scheduled jobs registry
- [`logging.md`](./logging.md) — logger usage and levels
- [`task-position-security.md`](./task-position-security.md) — why the server computes positions
- [`maintenance.md`](./maintenance.md) — rules to follow when touching the API
