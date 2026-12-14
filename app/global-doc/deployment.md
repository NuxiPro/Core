# Deployment

How NuxiPro runs in production, and the exact commands to deploy it. Every command
below exists in this repository.

## Topology

| Container | Role | Ports |
| --- | --- | --- |
| `caddy` | Reverse proxy. Serves the built frontend on `APP_DOMAINE` and forwards `API_DOMAINE` to `backend:8080`. Obtains TLS certificates automatically. | 80, 443, 443/udp |
| `backend` | Bun + Hono API. Built from `app/backend/Dockerfile`. | none published — only Caddy reaches it |

Rules that follow from this:

- `docker-compose.yml` starts **only** these two containers. Nothing else.
- The database is **not** in `docker-compose.yml`. It is reached through
  `DATABASE_URL` / `POSTGRES_*` in `app/backend/.env` (managed outside this repo).
  `docker-compose.dev.yml` starts a local PostgreSQL for development only.
- Only Caddy publishes ports. Never add a `ports:` entry to `backend`.
- Run every command from the repository root: the Compose project name is taken
  from the folder name.

> Compose may print that `nuxipro-postgres` is an "orphan". That is expected — the
> dev database lives in `docker-compose.dev.yml`, a different file in the same
> project. **Never use `--remove-orphans`**: it deletes the development database.

## Deploy

### 1. Create the env files once (they are not tracked by git)

| File | Template | What to set |
| --- | --- | --- |
| `app/caddy/.env` | `app/caddy/.env.exemple` | `APP_DOMAINE=app.example.com`, `API_DOMAINE=api.example.com` |
| `app/backend/.env` | `app/backend/.env.example` | `POSTGRES_*` (or `DATABASE_URL`), `BETTER_AUTH_URL=https://api.example.com/api/v1/auth`, `FRONTEND_URL_ALLOWED=https://app.example.com`, plus `PLUNK_*` for email and `GOOGLE_*` / `GITHUB_*` for OAuth |
| `app/web-frontend/.env` | `app/web-frontend/.env.exemple` | `BACKEND_API_URL=https://api.example.com/`, `BACKEND_AUTH_URL=https://api.example.com/api/v1/auth` — inlined into the bundle at build time |
| `app/backend/cert/ca.pem` | — | CA certificate of the database (mounted read-only at `/run/secrets/db_ca.pem`). Mandatory when the database is not on loopback. |

`app/backend/cert/` and `app/caddy/site/` are gitignored, so both must exist
before the first `docker compose up` — Compose creates a **directory** if the
`ca.pem` file is missing.

Point a DNS `A` record at the host for both domains: Caddy requests the
certificates on its own once port 80 and 443 are reachable.

### 2. Run the deploy command

```bash
./open_NuxiPro_dev.sh --stack
```

That single command performs the whole deployment:

1. Checks Docker, `curl`, `openssl`, Bun (installs it if missing) and Node.js.
2. `bun install` at the repository root.
3. Creates the deployment env files listed above when they are missing (existing
   files are never overwritten) and aligns `BETTER_AUTH_URL`,
   `FRONTEND_URL_ALLOWED`, `BACKEND_API_URL` and `BACKEND_AUTH_URL` with the
   domains in `app/caddy/.env`.
4. Starts the development PostgreSQL, waits for its healthcheck, then applies
   migrations (`bun db:deploy`).
5. `bun run build` in `app/web-frontend`, asserts the bundle really contains
   `https://<API_DOMAINE>/`, then purges `app/caddy/site/dist` **on the host** and
   copies `app/web-frontend/dist` over it.
6. `docker compose up -d --build` — builds the backend image and (re)starts
   `backend` and `caddy`.

Rerun the same command for every update: it rebuilds the frontend, rebuilds the
backend image, applies pending migrations and restarts the containers. It exits
non-zero if a check fails, so a failed deploy never leaves a half-updated stack
serving traffic.

Local development uses the script **without** flags (`./open_NuxiPro_dev.sh`):
hot reload on the host, no containers. That mode stops a running stack first, so
the two modes never serve at the same time.

### 3. Migrations are never automatic

`server.ts` only starts the HTTP server and the cron scheduler — the backend does
not migrate the database at startup. The deploy script runs migrations for you;
to apply them by hand:

```bash
cd app/backend
bun run db:deploy    # apply pending migrations
```

Related scripts, all defined in `app/backend/package.json`:
`db:generate` (create a migration from schema changes), `db:push` (push the
schema directly), `db:studio` (visual explorer). See
[`backend/README.md`](./backend/README.md).

## Day-to-day commands

All from the repository root:

| Action | Command |
| --- | --- |
| Deploy or redeploy | `./open_NuxiPro_dev.sh --stack` |
| Stop the stack (keeps containers and data) | `docker compose stop` |
| Start it again | `docker compose start` |
| Status | `docker compose ps -a` |
| Backend logs | `docker compose logs -f backend` |
| Caddy logs | `docker compose logs -f caddy` |
| Restart the proxy after editing `app/caddy/conf/Caddyfile` | `docker compose restart caddy` |
| Validate the Compose file | `docker compose config --quiet` |
| Local development (stops the stack) | `./open_NuxiPro_dev.sh` |

Do **not** run `docker compose down --volumes --remove-orphans`: it removes the
development database container and its data.

Optional checks before a deploy (both sides define these scripts):

```bash
cd app/backend && bun run typecheck && bun run lint
cd app/web-frontend && bun run typecheck && bun run lint
```

## Verify a deployment

```bash
docker compose ps -a
# both backend and caddy are "Up"

curl -sI https://app.example.com/ | head -1
# HTTP/2 200

curl -s -o /dev/null -w '%{http_code}\n' https://api.example.com/api/v1/auth/get-session
# 200

curl -sD - -o /dev/null -H 'Origin: https://app.example.com' \
  https://api.example.com/api/v1/auth/get-session | grep -i access-control-allow-origin
# access-control-allow-origin: https://app.example.com
```

There is no `/health` endpoint: `docker compose ps -a` plus the two requests above
are the whole check. The frontend redirect (`GET /` on the API domain → the app)
is expected behaviour, defined in `app/backend/src/index.ts`.

## Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| `docker compose up` creates a `cert/` directory instead of mounting `ca.pem` | `app/backend/cert/ca.pem` does not exist — create the file (an empty one is not enough: `migrate-db.ts` refuses a non-loopback database without a valid CA). |
| Script stops with `the bundle does not contain https://…` | `app/web-frontend/.env` still has a localhost `BACKEND_API_URL`. Fix it and rerun. |
| Login works, API calls are rejected | `FRONTEND_URL_ALLOWED` in `app/backend/.env` must equal the app origin exactly (`https://app.example.com`, no trailing slash). |
| Magic links never arrive | Production always sends them through Plunk: set `PLUNK_API_URL`, `PLUNK_TOKEN` and both template IDs. In development the link is printed in the backend terminal instead. |
| Caddy serves the old frontend | The copy step was skipped. Rerun `./open_NuxiPro_dev.sh --stack`; the bundle is always purged and copied from the host, never with `docker cp` (which would create root-owned files the container cannot delete). |
| `Cannot connect to the database` on first deploy | The database is unreachable from the host running `bun db:deploy`. Check `POSTGRES_*` / `DATABASE_URL` in `app/backend/.env`. |

## What is not part of this deployment

- `docker-compose.dev.yml` — local PostgreSQL 17 for development, never for
  production.
- `bun run deploy:frontend` (root `package.json`) — a Cloudflare Pages script,
  unrelated to the Caddy stack.
- The Vite `/api` proxy in `app/web-frontend/vite.config.ts` — development only;
  the built bundle calls the absolute `BACKEND_API_URL`.
