---
title: "Global Docs"
description: "Documentation for the two sides of NuxiPro plus the infrastructure they run on. Each file answers one maintenance question — start with the side you work on."
---

Documentation for the two sides of NuxiPro plus the infrastructure they run on. Each file answers one maintenance question — start with the side you work on.

**The project in three lines:** the frontend (`app/web-frontend/`) talks to the backend API (`app/backend/`) through a typed Hono RPC client; in production both run behind Caddy; `NuxiPro_CLI.sh` is the single entry point to run and deploy everything.

## Where do I start?

| I want to… | Read |
| --- | --- |
| Run the project locally | root [`README.md`](https://codeberg.org/NuxiPro/Core) → [`infra/NuxiPro_CLI.md`](./infra/NuxiPro_CLI.md) |
| Deploy or redeploy production | [`infra/deployment.md`](./infra/deployment.md) |
| Understand the `.env` files | [`infra/env-files.md`](./infra/env-files.md) |
| Change a backend route | [`backend/maintenance.md`](./backend/maintenance.md) + [`backend/structure.md`](./backend/structure.md) |
| Change the UI | [`frontend/structure.md`](./frontend/structure.md) |
| Re-enable a commented-out feature | [`disabled-features.md`](./disabled-features.md) |
| See the whole tech stack | [`infra/infrastructure.md`](./infra/infrastructure.md) |

## Features commented out on purpose — [`disabled-features.md`](./disabled-features.md)

Email notifications and archive settings: where each block lives on both sides, and how to re-enable them.

## Infrastructure — `infra/`

How the project runs, deploys and is configured: the launcher, the `.env` files, the production topology and the technical stack.

- [`NuxiPro_CLI.md`](./infra/NuxiPro_CLI.md) — what `NuxiPro_CLI.sh` does in each mode (menu, `--setup`, `--local`, `--prod`), its security checks, what it reads and writes, and the exit codes.
- [`setup.md`](./infra/setup.md) — `scripts/setup.sh` behind `--setup`: the five-step flow (check, plan, confirm, install, verify), the apt path (pacman comes later), the security model, what it writes system-wide, and how to extend it.
- [`deployment.md`](./infra/deployment.md) — production topology: Docker containers, Caddy reverse proxy, and the rule that only Caddy exposes ports.
- [`env-files.md`](./infra/env-files.md) — the five `.env` files: which one each program reads, local vs production, and what you are actually responsible for.
- [`infrastructure.md`](./infra/infrastructure.md) — the whole technical stack in one file: runtimes, workspace, backend and frontend frameworks, the two databases and their migration tools, the containers (including the temporary `oauth2-proxy`), Caddy, networks, container hardening, CI and observability.

## Frontend — `frontend/`

Web app in `app/web-frontend/`: React + Vite + TanStack Router + TanStack Query + Hono RPC client.

- [`README.md`](./frontend/README.md) — stack, how to run, entry point.
- [`structure.md`](./frontend/structure.md) — folders and where to put code.
- [`data-flow.md`](./frontend/data-flow.md) — API client → hooks → UI.
- [`features.md`](./frontend/features.md) — auth, board, archive, onboarding, settings, project settings, i18n.

## Backend — `backend/`

API in `app/backend/`: Bun + Hono (OpenAPI) + Drizzle ORM (PostgreSQL) + better-auth.

- [`README.md`](./backend/README.md) — how to run, and the full doc list.
- [`structure.md`](./backend/structure.md) — folders and where to put code.
- [`data-flow.md`](./backend/data-flow.md) — request → guards → route → Drizzle.
- [`features.md`](./backend/features.md) — auth, tasks, projects, workspaces, archive, settings, cron.
- [`auth.md`](./backend/auth.md) — sign-in methods, verification, roles.
- [`db.md`](./backend/db.md) — pool configuration and rules.
- [`seeding.md`](./backend/seeding.md) — default data created at account creation.
- [`rate-limiting.md`](./backend/rate-limiting.md) — the three limit layers.
- [`cron.md`](./backend/cron.md) — scheduled jobs registry.
- [`logging.md`](./backend/logging.md) — logger usage and levels.
- [`task-position-security.md`](./backend/task-position-security.md) — why the server computes positions.
- [`maintenance.md`](./backend/maintenance.md) — rules to follow when touching the API.
