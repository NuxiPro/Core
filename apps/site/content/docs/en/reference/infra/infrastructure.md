---
title: "Infrastructure"
description: "Every technical piece NuxiPro is built with, in one file. How it is deployed and operated lives in deployment.md."
---

Every technical piece NuxiPro is built with, in one file. How it is deployed and
operated lives in [`deployment.md`](./deployment.md).

## Runtimes

| Tool | Version | Used for |
| --- | --- | --- |
| Bun | 1.4.x | package manager, backend runtime, backend tests |
| Node.js | `^22.18`, `^24.11` or `>=26` | Vite+ (frontend dev server and build), the URL builder in the launcher |
| TypeScript | 7 | both sides |
| Docker + Compose v2 | plugin bundled with the CLI | database, backend, Caddy, oauth2-proxy |

No `docker-compose` v1, no buildx, no podman: the build goes through
`docker compose up --build`.

## Workspace

Declared in the root `package.json`:

| Path | Package | Contents |
| --- | --- | --- |
| `app/backend` | — | the API |
| `app/web-frontend` | — | the web app |
| `packages/shared` | `@nuxipro/shared` | `config/`, `types/`, `utils/` |

Quality tooling: **Biome** (lint and format), **Knip** (dead code), **Vitest**
(frontend), `bun test` (backend).

## Backend — `app/backend/`

| Layer | Choice |
| --- | --- |
| HTTP | Hono 5, base path `/api/v1` |
| API schema | `@hono/zod-openapi` + Zod 4 (OpenAPI document generated) |
| Database access | Drizzle ORM 0.45 over `pg` (node-postgres) |
| Migrations | drizzle-kit locally, `deploy/migrate-db.ts` in production |
| Auth | Better Auth 1.7 + `@better-auth/drizzle-adapter` |
| Logging | tslog — level `ERROR` in production, deliberate |
| Errors | `@sentry/bun` (`captureException`) |
| Ordering | `fractional-indexing` for board and card positions |

## Frontend — `app/web-frontend/`

| Layer | Choice |
| --- | --- |
| UI | React 19, built by Vite+ (`vp dev`, `vp build`) |
| Routing and data | TanStack Router, TanStack Query, TanStack Virtual |
| Styling | Tailwind CSS 4 + shadcn/ui on Radix, `lucide-react` |
| Editing | TipTap 3 (markdown, lists, typography) |
| Drag and drop | `@dnd-kit` |
| Forms | `react-hook-form` + `@hookform/resolvers` |
| Internationalisation | `i18next` / `react-i18next` |
| Motion | `framer-motion` |
| API client | Hono RPC typed against the backend |

## Database

PostgreSQL **17**, in two completely separate databases that are never mixed:

| | Local | Production |
| --- | --- | --- |
| Where | `nuxipro-postgres` container on `127.0.0.1:5432` | whatever `app/backend/.env` points at |
| Compose file | `docker-compose.dev.yml` | `docker-compose.yml` |
| Volume | `nuxipro_pg_data` | provider-side |
| TLS | off (loopback) | mandatory — CA at `app/backend/cert/ca.pem` |
| Migrations | `bun db:migrate` → drizzle-kit → `drizzle.journal` | `bun db:deploy` → `deploy/migrate-db.ts` → `drizzle.journal` |

Both tools record their work in the same table shape (`drizzle.journal`, columns
`id`, `hash`, `created_at`) — the separation is the **database**, not the table:
each database carries its own journal, so a migration applied locally is not
seen by the deployment database and is applied there in turn.

Also available: `bun db:generate`, `bun db:push`, `bun db:studio`.

## Containers — `docker-compose.yml`

| Service | Image | Publishes | Role |
| --- | --- | --- | --- |
| `backend` | built from `app/backend/Dockerfile` | nothing | the API |
| `caddy` | `caddy@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0` | 80, 443/tcp, 443/udp | reverse proxy and static frontend |
| `oauth2-proxy` | `quay.io/oauth2-proxy/oauth2-proxy@sha256:c3415e8660af553f5e18f5d90db050614c02493c0ac6260ac59442f6d9b12048` | nothing | Google sign-in gate — **temporary** |

Development only: `db` (`postgres:17-alpine`) in `docker-compose.dev.yml`, with
`container_name: nuxipro-postgres` forced.

**Only Caddy exposes a port.** The backend container has no published port and
is reached through the proxy on an internal network.

## Reverse proxy — Caddy

Read from `app/caddy/conf/Caddyfile`:

- The two sites come from `{$APP_DOMAINE}` and `{$API_DOMAINE}`
  (`app/caddy/.env`), e.g. `app.example.com` and `api.example.com`. Caddy fetches
  the TLS certificates itself once 80 and 443 are reachable.
- `APP_DOMAINE` serves `/srv/dist` — the published bundle, with `try_files` for
  the SPA fallback — behind `forward_auth` to `oauth2-proxy:4180`. A `401`
  redirects to `/oauth2/sign_in`.
- `API_DOMAINE` proxies to `backend:8080`, `OPTIONS` preflight included.
- The shared `(secure)` snippet adds `zstd gzip`, HSTS, `X-Content-Type-Options`,
  `X-Frame-Options DENY`, `Referrer-Policy`, COOP/CORP and removes `Server`.

## Sign-in gate — oauth2-proxy (temporary)

Provider `google`, listening on `4180` inside `auth_net`, `COOKIE_SECURE=true`,
email allowlist read from `allowed-emails.txt` (mounted read-only). Its
credentials come from `app/caddy/.env`, the service's `env_file`.

This container is **temporary**: it is expected to leave the infrastructure.

## Container hardening

Applied to `backend` and `caddy` in full; `oauth2-proxy` gets everything except
`tmpfs` and `cap_drop`:

- `read_only: true` plus `tmpfs: /tmp`
- `cap_drop: ALL` — Caddy adds back only `NET_BIND_SERVICE`
- `security_opt: no-new-privileges:true`
- `mem_limit` 512 / 256 / 256 MB, `pids_limit: 200`
- `logging` json-file, 10 MB × 3 files
- Backend image: multi-stage build on `debian:trixie-slim`, runs as
  `USER 10001:10001`, `bun install --production` in the builder stage
- Every pulled image is pinned by **digest** (`@sha256:…`), so a rebuild never
  silently changes what runs

## Networks

| Network | Members |
| --- | --- |
| `internal-net` | `backend`, `caddy` |
| `auth_net` | `caddy`, `oauth2-proxy` |

Local mode creates no network of its own: backend and frontend run on the host
over HTTP (`:8080` and `:8787`) and the Docker stack is stopped.

## Launcher

[`NuxiPro_CLI.md`](./NuxiPro_CLI.md) documents `NuxiPro_CLI.sh`: its menu, the
`--setup`, `--local`, `--prod` and `--help` flags, and the prerequisite gate
(which runs after the menu). The system setup installer itself is documented
in [`setup.md`](./setup.md).

## CI — Forgejo Actions

`.forgejo/workflows/`:

| Workflow | Trigger | Does |
| --- | --- | --- |
| `cla-check.yaml` | pull requests and their comments | verifies the CLA signature |
| `deploy-to-prod.yaml` (workflow "deploy") | push to `main` | installs Bun (via `curl \| bash`, CI only), typecheck and tests on both sides, then `bun run deploy:frontend` → Cloudflare Pages |

Server-side deployment (backend and Caddy) is **not** CI: it runs
`./NuxiPro_CLI.sh --prod` on the host. See [`deployment.md`](./deployment.md).

## Observability

- Backend: tslog plus Sentry (`@sentry/bun`).
- Containers: json-file logs rotated at 10 MB × 3.
- Launcher errors print a line number only, never the failing command — that
  command can contain `POSTGRES_PASSWORD`.

## Not part of the build

`local/` is a personal reference workspace (external code copies, notes, a
Trivy report). It is excluded by `.dockerignore` and is not a Bun workspace.

## See also

- [`deployment.md`](./deployment.md) — deploying and operating the production stack.
- [`env-files.md`](./env-files.md) — the five `.env` files and who reads them.
- [`NuxiPro_CLI.md`](./NuxiPro_CLI.md) — the launcher itself.
- [`setup.md`](./setup.md) — the system setup installer behind `--setup`.
