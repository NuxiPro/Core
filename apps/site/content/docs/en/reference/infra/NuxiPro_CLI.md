---
title: "NuxiPro_CLI.sh"
description: "One script that sets up, runs and deploys NuxiPro. Launching a project you do not know by hand is slow and error-prone — this file does it for you, on your own…"
---

One script that sets up, runs and deploys NuxiPro. Launching a project you do
not know by hand is slow and error-prone — this file does it for you, on your
own machine or on your own server.

It is the **only entry point**: auxiliary scripts live in `scripts/`
(`../../../scripts/` from this file) and are never run directly — this file
forwards its arguments to them.

## Usage

| Command | Mode | What happens |
| --- | --- | --- |
| `./NuxiPro_CLI.sh` | interactive | menu, keyboard only, asks what to run |
| `./NuxiPro_CLI.sh --setup` | non-interactive prompt | install the missing system tools (plan, then sudo) |
| `./NuxiPro_CLI.sh --local` | non-interactive | local development, no prompt |
| `./NuxiPro_CLI.sh --prod` | non-interactive | production deployment, no prompt |
| `./NuxiPro_CLI.sh --help` | — | usage, exits 0 |

In the menu: `↑`/`↓` or `1`/`2`/`3` to move, `Enter` to select. The default is
**Local development**, so a stray `Enter` can never start a deployment.
`Ctrl+C`, `q` or `Esc` quit with `Nothing was done.` — no container, no `.env`
file and no database is touched before a choice is made.

| Entry | Runs |
| --- | --- |
| `1` Local development | the local mode below |
| `2` Production deployment | the production mode below |
| `3` System setup | `scripts/setup.sh` — same as `--setup`, no prerequisite gate in front of it |

`--setup` and `--local`/`--prod` are mutually exclusive. Local and production
print the same directive first, listing the `.env` files **that mode** reads.
Note that local mode also creates the production files when they are missing
and aligns their URL keys with `app/caddy/.env` — it never overwrites values
you already set, and it always runs on `.env.development`. Explained in
[`env-files.md`](./env-files.md). Interactive mode then waits for one
`Enter`; the flags never wait.

## System setup — `--setup`

Delegates to `scripts/setup.sh`, documented in
[`setup.md`](./setup.md). It probes the package manager, prints a table of
what is missing, shows the exact plan, waits for one confirmation, then
requests sudo and installs:

```bash
./NuxiPro_CLI.sh --setup               plan, confirm, install
./NuxiPro_CLI.sh --setup --dry-run     print the plan, change nothing
./NuxiPro_CLI.sh --setup --yes         skip the confirmation (sudo still asked)
./NuxiPro_CLI.sh --setup --help        usage of this mode
```

apt (Debian) is automated end to end; pacman (Arch) comes later. On any other
system the script exits 1 with *"only Debian (apt-get) is supported"* — the
manual instructions come from the launcher's prerequisite gate instead.
Every argument after `--setup` is forwarded in any order, so this file stays
the only entry point.

## Prerequisites, after the menu

Local and production pass the same read-only gate **after the menu and before
anything runs**: `docker` (plus a running daemon), `node` (`^22.18`, `^24.11`
or `>=26`) and `openssl` must be present, and `curl` **only when Bun has to be
downloaded** — it exists solely for that. A missing tool exits with its
download link, then says what is **present** (`Present: docker node curl`) and
gives both ways out on its own: `./NuxiPro_CLI.sh --setup` (automated) or by
hand from the links (manual). The whole gate costs about 0.16 s
and writes nothing to disk.

The gate runs **after** the menu, not before: the **System setup** entry must
be reachable exactly when a tool is missing. Every error message points at
that entry (or at `--setup`).

If Docker is installed and you are in the `docker` group but `docker info`
still fails (group membership not active in this session), the launcher
re-execs itself through `sg docker -c …` and continues in that session — no
relogin needed.

## What it does — local

1. Installs Bun if it is missing — downloaded to a temp file, its sha256
   printed, then executed (never `curl | bash`, same rule as `scripts/setup.sh`)
   — then `bun install` at the repository root.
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

Steps 1-2 as above, then step 3 differs twice: it **does not start the local
PostgreSQL container** (`docker-compose.dev.yml` belongs to local mode only)
and migrates with `bun db:deploy`, which reads `app/backend/.env` and targets
the deployment database, while local mode runs `bun db:migrate` on
`.env.development`. Both record their work in `drizzle.journal`, but each in
its own database — so a database is only ever migrated with the `.env` file of
its own mode.

Then:

4. `bun run build` for the frontend, then **verifies the bundle really contains**
   `https://<API_DOMAINE>/` and aborts if it does not — a localhost bundle must
   never be published. Then purges `app/caddy/site/dist` **on the host** and
   copies the build over it: `docker cp` would create root-owned files that the
   container (`cap_drop: ALL`) could never delete again.
5. `docker compose config --quiet`, then `docker compose up -d --build`.

Rerun the same command to redeploy: every check aborts **before** the containers
are rebuilt, so a failed run leaves the running stack untouched.

## How the pieces fit

```
NuxiPro_CLI.sh            the only entry point: argument parsing, menu, gate
└── scripts/setup.sh      system setup (own traps, own prompts), exec'd
```

- `--setup` and menu entry `3` both `exec` into `scripts/setup.sh`
  (`run_setup()` is the single place that does it), so the launcher's gate is
  skipped — a missing tool is exactly what that mode fixes — and nothing below
  (`.env` files, database, containers) is ever reached from the setup entry.
- If `scripts/setup.sh` is missing, the launcher says so and suggests restoring
  it, instead of failing later.

## Security

- Prerequisites are checked read-only, after the menu and before anything runs:
  a missing tool exits at once with its download link and points at
  **System setup**, instead of failing half-way through a run.
- The menu requires a real terminal: piped or CI input without a flag exits 2
  instead of guessing a mode.
- Unknown options are rejected; `--local` and `--prod` are mutually
  exclusive, and `--setup` conflicts with both.
- `--setup` forwards every argument to an isolated script that downloads-then-executes
  installers (Bun, the Docker GPG key); its one `curl | bash` is the nvm
  installer ([`setup.md`](./setup.md)). It asks for confirmation before sudo and
  writes only what the plan disclosed.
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
| The `.env` files it needs, `docker-compose*.yml` | An `.env` only when it is missing (from the tracked template); the URL keys that must match the Caddy domains; `BETTER_AUTH_SECRET` once, if empty; `app/caddy/site/dist` | Your git history — it commits nothing; values already in an `.env` it did not create, except the URL keys above; data volumes; your database content (migrations only) |

Setup mode is scoped separately in [`setup.md`](./setup.md): packages, at most
one keyring + one list in `/etc/apt` (Docker's official repository, only if
Docker is missing), the docker service, one group membership, `~/.nvm` and
`~/.bun` — nothing else.

It phones nobody home: `bun.sh` is contacted only to install Bun when it is
missing, then the package registry for `bun install` and Docker for images.

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | success, `--help`, `--dry-run`, or `q`/`Esc` in the menu |
| 1 | a check failed; the script stopped (or an option conflict / unknown option) |
| 2 | no terminal attached and no flag given |
| 130 | `Ctrl+C` — nothing was done |

Setup mode uses the same table, except "no terminal to confirm on" (rerun with
`--yes`), which exits 1 ([`setup.md`](./setup.md)).

See also: [`setup.md`](./setup.md) for the system setup script,
[`env-files.md`](./env-files.md) for the `.env` files,
[`deployment.md`](./deployment.md) for the production topology.
