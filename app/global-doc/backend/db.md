# Database connection

Files: `src/drizzle/connection/index.ts` (pool + instance) and `src/drizzle/database/pool-config.ts` (max resolver). Single `pg` Pool + one Drizzle `db` instance used by all routes. Never create another pool.

## Pool

| Option | Value | Why |
|---|---|---|
| `connectionString` | `DATABASE_URL` (env, never hardcoded) | format `postgres://user:pass@host:port/db` |
| `max` | `resolveDatabasePoolMax()` | `DATABASE_POOL_MAX` env, default 10, minimum 2 (session-lock holders pin one client while queries run through the pool) |
| `idleTimeoutMillis` | `60000` | unused 60s connections are closed |
| `connectionTimeoutMillis` | `5000` | fail after 5s instead of waiting forever |

- `DATABASE_POOL_MAX` is validated: must be an integer ≥ 2, otherwise the process throws at boot (fail fast, never start with a broken pool).
- `pool.on("error")` logs idle errors (dropped connections) without crashing.
- Boot self-test: `pool.connect()` logs OK/FAIL and releases the client.

## Exports

- `pool` — raw `pg` pool (shutdown calls `pool.end()`).
- `db` — Drizzle instance: `import { db } from "@backend/src/drizzle/connection/index"`.

## Rules

- All queries go through `db`. No direct connections elsewhere.
- Never hardcode `DATABASE_URL`.
- Raising `max` requires checking PostgreSQL capacity first (managed instances have their own ceiling).
