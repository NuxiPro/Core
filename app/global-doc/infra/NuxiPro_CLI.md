# NuxiPro_CLI.sh

One script that sets up, runs and deploys NuxiPro. Launching a project you do
not know by hand is slow and error-prone — this file does it for you, on your
own machine or on your own server.

## Usage

| Command | Mode | What happens |
| --- | --- | --- |
| `./NuxiPro_CLI.sh` | interactive | menu, keyboard only, asks what to run |
| `./NuxiPro_CLI.sh --local` | non-interactive | local development, no prompt |
| `./NuxiPro_CLI.sh --prod` | non-interactive | production deployment, no prompt |
| `./NuxiPro_CLI.sh --help` | — | usage, exits 0 |

In the menu: `↑`/`↓` or `1`/`2` to move, `Enter` to select. The
default is **Local development**, so a stray `Enter` can never start a
deployment. `Ctrl+C`, `q` or `Esc` quit with `Nothing was done.` — no container,
no `.env` file and no database is touched before a choice is made.

Both modes print the same directive first, listing only the `.env` files **that
mode** reads — you are never sent to look at a file your mode does not use.
Explained in [`env-files.md`](./env-files.md). Interactive mode then waits for
one `Enter`; the flags never wait.

## Prerequisites, before the menu

A read-only gate runs **before anything is chosen**: `docker` (plus a running
daemon), `node` (`^22.18`, `^24.11` or `>=26`) and `openssl` must be present,
and `curl` **only when Bun has to be downloaded** — it exists solely for that.
A missing tool exits with its download link, before the menu, naming only what
is absent. The whole gate costs about 0.16 s and writes nothing to disk.

## What it does — local

1. Installs Bun if it is missing, then `bun install` at the repository root.
2. Creates the missing `.env` files from their templates and points them at
   `localhost`.
3. Starts PostgreSQL in Docker, waits for its **healthcheck** (a bare TCP check
   succeeds before PostgreSQL is ready), then applies migrations with
   `bun db:migrate` (drizzle-kit, on `.env.development`).
4. Aborts if port 8080 or 8787 is already in use, stops the Docker stack
   (containers and data are kept — the two modes must not serve at once), then
   opens the backend and frontend in terminal windows with hot reload. If no
   window can be opened, both services run in the current terminal.

## What it does — production

Steps 1-3 as above, **except that step 3 migrates with `bun db:deploy`**: it
reads `app/backend/.env` and targets the deployment database, while local mode
runs `bun db:migrate` on `.env.development`. Both record their work in
`drizzle.journal`, but each in its own database — so a database is only ever
migrated with the `.env` file of its own mode.

Then:

4. `bun run build` for the frontend, then **verifies the bundle really contains**
   `https://<API_DOMAINE>/` and aborts if it does not — a localhost bundle must
   never be published. Then purges `app/caddy/site/dist` **on the host** and
   copies the build over it: `docker cp` would create root-owned files that the
   container (`cap_drop: ALL`) could never delete again.
5. `docker compose config --quiet`, then `docker compose up -d --build`.

Rerun the same command to redeploy: every check aborts **before** the containers
are rebuilt, so a failed run leaves the running stack untouched.

## Security

- Prerequisites are checked before the menu, read-only: a missing tool exits at
  once with its download link instead of failing half-way through a run.
- The menu requires a real terminal: piped or CI input without a flag exits 2
  instead of guessing a mode.
- Unknown options are rejected; `--local` and `--prod` are mutually exclusive.
- Templates are checked before `cp`, so a missing file is a clear error instead
  of a half-written `.env`.
- `POSTGRES_PORT` and `PORT` must be integers; `APP_DOMAINE` and `API_DOMAINE`
  must be hostnames before they reach the Caddyfile.
- `rm -rf` is only allowed on a path inside the checkout.
- The Compose file is validated before `up`.
- Error messages print a **line number only**, never the failed command: that
  command can contain `POSTGRES_PASSWORD`.
- The terminal is restored and background processes are killed on every exit
  path, including `Ctrl+C`.
- `.env` files are written with mode `600`.
- It never runs `--remove-orphans` and never deletes a volume: the development
  database (`nuxipro-postgres`) is defined in another Compose file of the same
  project and would be removed by that flag.

## Sovereignty

| Reads | Writes | Never touches |
| --- | --- | --- |
| The `.env` files it needs, `docker-compose*.yml`, `app/caddy/conf/Caddyfile` | An `.env` only when it is missing (from the tracked template); the URL keys that must match the Caddy domains; `BETTER_AUTH_SECRET` once, if empty; `app/caddy/site/dist` | Your git history — it commits nothing; values already in an `.env` it did not create, except the URL keys above; data volumes; your database content (migrations only) |

It phones nobody home: `bun.sh` is contacted only to install Bun when it is
missing, then the package registry for `bun install` and Docker for images.

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | success, `--help`, or `q`/`Esc` in the menu |
| 1 | a check failed; the script stopped |
| 2 | no terminal attached and no flag given |
| 130 | `Ctrl+C` — nothing was done |

See also: [`env-files.md`](./env-files.md) for the `.env` files,
[`deployment.md`](./deployment.md) for the production topology.
