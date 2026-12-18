# Global Docs

Documentation for the two sides of NuxiPro plus the infrastructure they run on. Each file answers one maintenance question — start with the side you work on.

## [`disabled-features.md`](./disabled-features.md)

Features commented out on purpose (email notifications, archive settings): where each block lives on both sides, and how to re-enable them.

## Infrastructure — `infra/`

How the project runs, deploys and is configured: the launcher, the `.env` files, the production topology and the technical stack.

- [`NuxiPro_CLI.md`](./infra/NuxiPro_CLI.md) — what `NuxiPro_CLI.sh` does in each mode (menu, `--setup`, `--local`, `--prod`), its security checks, what it reads and writes, and the exit codes.
- [`setup.md`](./infra/setup.md) — `scripts/setup.sh` behind `--setup`: the five-step flow (check, plan, confirm, install, verify), the apt path (pacman comes later), the security model, what it writes system-wide, and how to extend it without breaking the ~130-line budget.
- [`deployment.md`](./infra/deployment.md) — production topology: Docker containers, Caddy reverse proxy, and the rule that only Caddy exposes ports.
- [`env-files.md`](./infra/env-files.md) — the five `.env` files: which one each program reads, which belong to local development and which to production, and what you are actually responsible for.
- [`infrastructure.md`](./infra/infrastructure.md) — the whole technical stack in one file: runtimes, workspace, backend and frontend frameworks, the two databases and their migration tools, the containers (including the temporary `oauth2-proxy`), Caddy, networks, container hardening, CI and observability.

## Frontend — `frontend/`

Web app in `app/web-frontend/`: React + Vite + TanStack Router + TanStack Query + Hono RPC client.

How to run, folder structure, data flow (API client → hooks → UI), and features (auth, board, archive, onboarding, settings, project settings, i18n).

## Backend — `backend/`

API in `app/backend/`: Bun + Hono (OpenAPI) + Drizzle ORM (PostgreSQL) + better-auth.

How to run, folder structure, request data flow, features, auth, database, seeding, rate limiting, cron, logging, task-position security, and maintenance rules.
