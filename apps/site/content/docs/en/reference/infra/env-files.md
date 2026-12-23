---
title: "Environment files"
description: "NuxiPro keeps its settings in five .env files. The script creates all of them from a template, so you mostly read them and only change the values that are…"
---

NuxiPro keeps its settings in five `.env` files. The script creates all of them
from a template, so you mostly **read** them and only change the values that are
specific to your machine or your domain.

- Two files serve **local development**.
- Three files serve **production**.
- The templates (`.env.example`, `.env.exemple`) are tracked in git and are
  never loaded directly — they exist so you (and a fresh clone) always know what
  a file should contain.
- The `.env` files themselves are gitignored: they hold your database password
  and your auth secret, and they never leave your machine.

| File | Read by | Used in |
| --- | --- | --- |
| `app/backend/.env.development` | `bun run dev`, `bun db:migrate`, `bun run db:studio` | local |
| `app/web-frontend/.env.development` | the Vite dev server | local |
| `app/backend/.env` | the backend container, `bun run start`, `bun db:deploy` | production |
| `app/web-frontend/.env` | `bun run build` — values are inlined into the bundle | production |
| `app/caddy/.env` | the Caddy container | production |

Never run the two modes at the same time: each pair points at a different
database, a different origin and a different set of users.

## Local development

Nothing to configure. `./NuxiPro_CLI.sh` → **Local development** fills these
files in for you.

### `app/backend/.env.development`

Created from `app/backend/.env.example`. The script writes `POSTGRES_*`, `PORT`,
`DATABASE_URL`, `BETTER_AUTH_URL` (`http://localhost:8080/api/v1/auth`) and
`FRONTEND_URL_ALLOWED` (`http://localhost:8787`), and generates
`BETTER_AUTH_SECRET` the first time.

**Your responsibility:** none, unless you want the local database somewhere
other than the Docker container.

### `app/web-frontend/.env.development`

Created from `app/web-frontend/.env.exemple`. The script writes
`BACKEND_API_URL` and `BACKEND_AUTH_URL` pointing at the local API.

Vite loads this file **on top of** `app/web-frontend/.env`, which is exactly why
the dev server talks to `localhost` while the built bundle talks to the proxy.

### Production files in local mode

`app/backend/.env`, `app/web-frontend/.env` and `app/caddy/.env` belong to
production — but the local run does touch them: it creates them when they are
missing and aligns their URL keys with the domains in `app/caddy/.env` (which
it reads). Values you already set are never overwritten, and local development
itself always runs on `.env.development`.

## Production

Deployed by `./NuxiPro_CLI.sh` → **Production deployment** (or `--prod`). These
are the files to check before the first deployment — the script prints this
list, and only this list, before it starts.

### `app/caddy/.env`

Created from `app/caddy/.env.exemple`.

- `APP_DOMAINE` — site that serves the frontend, e.g. `app.example.com`
- `API_DOMAINE` — site that proxies the API, e.g. `api.example.com`

Both need a DNS `A` record pointing at the server; Caddy then obtains the TLS
certificates by itself.

### `app/backend/.env`

Created from `app/backend/.env.example`.

- `POSTGRES_*` **or** `DATABASE_URL` — where the database is. `DATABASE_URL`
  wins as soon as it is set, otherwise the connection is built from `POSTGRES_*`.
- `BETTER_AUTH_URL` — `https://<API_DOMAINE>/api/v1/auth`
- `FRONTEND_URL_ALLOWED` — `https://<APP_DOMAINE>`, exactly, no trailing slash.
  A mismatch here is rejected silently on every request.
- `PLUNK_*` — without them no magic link is ever delivered in production.
- `BETTER_AUTH_SECRET` — generated for you, never share it and never commit it.

### `app/web-frontend/.env`

Created from `app/web-frontend/.env.exemple`, then filled with
`BACKEND_API_URL=https://<API_DOMAINE>/` and
`BACKEND_AUTH_URL=https://<API_DOMAINE>/api/v1/auth`.

These two values are **baked into the JavaScript bundle** at build time. This is
why the deployment script stops and refuses to publish a bundle that does not
carry them.

### `app/backend/cert/ca.pem`

Not an `.env` file, but the same checklist. Required by the migrations whenever
the database is not on loopback — and **always in production**: the backend
throws at boot if `DATABASE_CA_PATH` points nowhere. Docker Compose mounts it
read-only at `/run/secrets/db_ca.pem`. If the file is missing, Compose
silently creates a **directory** in its place.

## One rule worth remembering

`bun db:migrate` (local) reads `app/backend/.env.development`; `bun db:deploy`
(production) reads `app/backend/.env`. The two never cross: a database is only
ever migrated with the file of its own mode.
