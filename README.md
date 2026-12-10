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

---

## Why I Built NuxiPro

NuxiPro is built to last over time without becoming complicated and visually overloaded.

Today's tools help you add tasks every day, which is simple and effective, but none help you remove those completed tasks from your workspace. As a result, your dashboard turns into a graveyard of completed tasks.

I built NuxiPro to help me daily and to no longer depend on closed solutions like Trello (which is American). I'm creating a sovereign, secure, and simple tool to help me build my projects, while clearing my workspace of completed tasks that pile up and slow down the tool needlessly.

For example, tools like Todoist don't really move tasks: they only hide them. So the task stays there in the background, which ends up making the app heavier and slower when you open the board.

I simply chose to do exactly the opposite of other tools by creating a simple solution, effective daily, that doesn't waste your time.

## Quick start

Requirements: [Bun](https://bun.sh) + Docker (local database).

```bash
git clone https://codeberg.org/NuxiPro/Core.git
cd Core
chmod +x open_NuxiPro_dev.sh   # once
./open_NuxiPro_dev.sh
```

The script does everything: installs Bun if missing, runs `bun install`, creates the `.env` files (existing ones are never overwritten), starts PostgreSQL in Docker, and opens the backend and frontend in separate terminal windows.

Open **http://localhost:8787** and create an account. **No email is sent locally:** copy the magic-link URL from the backend terminal (`[dev] magic link for <email>: <url>`) and open it.

Stuck? `TERMINAL=kitty ./open_NuxiPro_dev.sh` picks a terminal, `NUXIPRO_DIR=/path/to/Core` points to the project.

## Manual setup

```bash
bun install

# env files (from templates)
cp app/backend/.env.example app/backend/.env.development
cp app/web-frontend/.env.exemple app/web-frontend/.env.development

# local PostgreSQL 17 (localhost only)
docker compose --env-file app/backend/.env.development -f docker-compose.dev.yml up -d
```

Minimum in `app/backend/.env.development`:

```bash
DATABASE_URL=postgresql://dev:dev@localhost:5432/nuxipro
BETTER_AUTH_SECRET= # openssl rand -base64 32
```

Then run both servers:

```bash
cd app/backend && bun run dev          # terminal 1 — API on :8080
cd app/web-frontend && bun run dev     # terminal 2 — app on :8787
```

Local dev runs backend and frontend directly on the host over HTTP; Docker only runs PostgreSQL. Production runs the backend container behind Caddy with its port unpublished — **keep `localhost` URLs out of production frontend builds.**

## Architecture

```
Core/
├── app/
│   ├── backend/          # Bun + Hono API (/api/v1)
│   ├── web-frontend/     # React + Vite app
│   └── global-doc/       # docs (frontend/ + backend/)
├── packages/shared/      # shared types, config, logger
├── open_NuxiPro_dev.sh   # one-command dev launcher
├── LICENSE               # AGPL v3
├── CLA.md                # Contributor License Agreement
└── CONTRIBUTING.md       # contribution guidelines
```

## Tests

```bash
cd app/backend && bun test               # backend
cd app/web-frontend && bun run test:run  # frontend (vitest, single pass)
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

---

**Author:** Sébastien Babas
