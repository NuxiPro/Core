<h1 align="center">NuxiPro</h1>

<p align="center">
  <b>The tool never becomes the project, while respecting your privacy minimally on a daily basis.</b>
</p>

<p align="center">
  <a href="https://nuxipro.com">Site</a> ·
  <a href="https://center.nuxipro.com">Docs/Blog</a> ·
  <a href="https://demo.nuxipro.com">Demo</a> ·
  <a href="https://app.nuxipro.com">Cloud (dev)</a>
</p>

<p align="center">
  <img src="./first-view.png" alt="design cloud NuxiPro" width="880" />
</p>

<p align="center">
  <b>This repo holds both:</b> the NuxiPro <b>app</b> (backend + web frontend) and the project <b>landing page</b> (<code>apps/site</code>).
</p>

- **The app** — the NuxiPro tool itself: `apps/backend` (API) and `apps/web-frontend` (UI) — [app.nuxipro.com](https://app.nuxipro.com).
- **The landing page** — the project's website: `apps/site` (presentation, docs, blog) — [nuxipro.com](https://nuxipro.com).

---

## Why I Built NuxiPro

NuxiPro is built to last over time without becoming complicated and visually overloaded.

Today's tools help you add tasks every day, which is simple and effective, but none help you remove those completed tasks from your workspace. As a result, your dashboard turns into a graveyard of completed tasks.

I built NuxiPro to help me daily and to no longer depend on closed solutions like Trello (which is American). I'm creating a sovereign, secure, and simple tool to help me build my projects, while clearing my workspace of completed tasks that pile up and slow down the tool needlessly.

For example, tools like Todoist don't really move tasks: they only hide them. So the task stays there in the background, which ends up making the app heavier and slower when you open the board.

I simply chose to do exactly the opposite of other tools by creating a simple solution, effective daily, that doesn't waste your time.

## Quick start

### Requirements

- **Docker** — running daemon
- **Node.js** — `^22.18`, `^24.11` or `>=26`
- **curl** and **openssl**
- **Bun** — installed for you by the script if it is missing

Then clone and launch:

```bash
git clone https://codeberg.org/NuxiPro/Core.git
cd Core
chmod +x NuxiPro_CLI.sh   # once
./NuxiPro_CLI.sh
```

### The menu

The script first asks what to run — **choose with the keyboard only** (`↑`/`↓` or `1`/`2`/`3`, then `Enter`; `Ctrl+C` quits without doing anything):

- **Local development** — to test the tool: installs Bun if missing, runs `bun install`, creates the `.env` files (existing ones are never overwritten), starts PostgreSQL in Docker, applies the migrations, and opens the backend and frontend in separate terminal windows.
- **Production deployment** — to deploy the project: lists the steps, waits for `Enter`, then builds the frontend and starts the backend + Caddy containers.
- **System setup** — to install the missing system tools: same as `./NuxiPro_CLI.sh --setup`.

Open **http://localhost:8787** and create an account. **No email is sent locally:** copy the magic-link URL from the backend terminal (`[Magic Link] <url>`) and open it.

Stuck? Terminals are detected from the installed `.desktop` files (category `TerminalEmulator`); if no window can be opened, both services run in the current terminal.

### System setup — `--setup`

Installs anything missing from the requirements above, shows the plan and waits for your confirmation before asking for sudo:

```bash
./NuxiPro_CLI.sh --setup               # plan, confirm, then install
./NuxiPro_CLI.sh --setup --dry-run     # print the plan, change nothing
./NuxiPro_CLI.sh --setup --yes         # skip the confirmation (sudo still asked)
./NuxiPro_CLI.sh --setup --help        # usage of this mode
```

> **For now, this automatic installation is only for Debian.** On any other
> system (including Arch — pacman comes later), the launcher reports exactly
> which tools are missing so you can install them by hand, then run it again.

Everything it touches system-wide, its security model and how to extend it are documented in [`setup.md`](./apps/site/content/docs/en/reference/infra/setup.md).

## Manual setup

```bash
bun install

# env files (from templates)
cp apps/backend/.env.example apps/backend/.env.development
cp apps/web-frontend/.env.exemple apps/web-frontend/.env.development

# local PostgreSQL 17 (localhost only)
docker compose --env-file apps/backend/.env.development -f docker-compose.dev.yml up -d
docker compose --env-file apps/backend/.env.development -f docker-compose.dev.yml stop # for stop the container
```

Minimum in `app/backend/.env.development`:

```bash
DATABASE_URL=postgresql://dev:dev@localhost:5432/nuxipro
BETTER_AUTH_SECRET= # openssl rand -hex 32
```

Then apply the migrations and run both servers:

```bash
(cd apps/backend && bun db:migrate)     # tables in the local database

cd apps/backend && bun run dev          # terminal 1 — API on :8080
cd apps/web-frontend && bun run dev     # terminal 2 — app on :8787
```

Local dev runs backend and frontend directly on the host over HTTP; Docker only runs PostgreSQL. Production runs the backend container behind Caddy with its port unpublished — **keep `localhost` URLs out of production frontend builds.**

## Architecture

```
Core/
├── apps/
│   ├── backend/          # Bun + Hono API (/api/v1)
│   ├── web-frontend/     # React + Vite app
│   └── site/             # Landing page (content site: presentation, docs, blog)
├── packages/shared/      # shared types, config, logger
├── NuxiPro_CLI.sh        # interactive dev/deploy launcher (only entry point)
├── scripts/              # auxiliary scripts run by the launcher (setup.sh)
├── LICENSE               # AGPL v3
├── CLA.md                # Contributor License Agreement
└── CONTRIBUTING.md       # contribution guidelines
```

`NuxiPro_CLI.sh` is the only entry point: it forwards its arguments to `scripts/`, which are never run directly.

## Documentation

Everything lives in [`app/global-doc/`](./app/global-doc/README.md):

- [`infra/NuxiPro_CLI.md`](./apps/site/content/docs/en/reference/infra/NuxiPro_CLI.md) — the launcher: menu, flags, prerequisite gate, security checks, exit codes.
- [`infra/setup.md`](./apps/site/content/docs/en/reference/infra/setup.md) — `scripts/setup.sh` behind `--setup`: flow, the apt path (pacman comes later), what it writes system-wide, how to extend it.
- [`infra/deployment.md`](./apps/site/content/docs/en/reference/infra/deployment.md) — production topology: Docker containers, Caddy reverse proxy, only Caddy exposes ports.
- [`infra/env-files.md`](./apps/site/content/docs/en/reference/infra/env-files.md) — the five `.env` files: which program reads which, local vs production.
- [`frontend/`](./apps/site/content/docs/en/reference/frontend/README.md) and [`backend/`](./apps/site/content/docs/en/reference/backend/README.md) — both sides of the app.

## Tests

```bash
cd apps/backend && bun test               # backend
cd apps/web-frontend && bun run test:run  # frontend (vitest, single pass)
```

## Security & Privacy

* **Frontend:** While UI design and visual integration were delegated to AI, security is taken just as seriously as the global infrastructure — strict attention was paid to prevent any immediate vulnerabilities.
* **Backend and Infrastructure:** Security is built in from the ground up (*Security by Design*) to protect future users.
* **Sovereign Hosting:** As the primary daily user of NuxiPro myself, privacy is a top priority. All data is hosted in Finland in a sovereign, privacy-respecting environment.

> **Reporting a Security Vulnerability**  
> **Please do not open a public issue for security-related matters.**  
> If you discover a vulnerability or have any sensitive inquiries, please contact me directly via email at: **security@nuxipro.com**

## Contributing

Open an [issue](https://codeberg.org/NuxiPro/Core/issues) for feature ideas, feedback, or non-security bugs — every submission gets a reply. See [CONTRIBUTING.md](CONTRIBUTING.md) and [CLA.md](CLA.md).

## License

AGPL-3.0 — see [LICENSE](./LICENSE).
