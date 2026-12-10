# Global Docs

Documentation for the two sides of NuxiPro plus the infrastructure they run on. Each file answers one maintenance question — start with the side you work on.

## [`disabled-features.md`](./disabled-features.md)

Features commented out on purpose (email notifications, archive settings): where each block lives on both sides, and how to re-enable them.

## [`deployment.md`](./deployment.md)

Production topology: Docker containers, Caddy reverse proxy, and the rule that only Caddy exposes ports.

## Frontend — `frontend/`

Web app in `app/web-frontend/`: React + Vite + TanStack Router + TanStack Query + Hono RPC client.

How to run, folder structure, data flow (API client → hooks → UI), and features (auth, board, archive, onboarding, settings, project settings, i18n).

## Backend — `backend/`

API in `app/backend/`: Bun + Hono (OpenAPI) + Drizzle ORM (PostgreSQL) + better-auth.

How to run, folder structure, request data flow, features, auth, database, seeding, rate limiting, cron, logging, task-position security, and maintenance rules.
