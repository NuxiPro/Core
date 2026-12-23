# Web Frontend

React + Vite+ + TanStack Router + TanStack Query + Hono RPC client. Details in `../site/content/docs/en/reference/frontend/`.

## Run

```bash
bun install          # from repo root (workspaces)
bun run dev          # https://localhost:8787, /api proxied to the backend
bun run build
bun run typecheck
bun run lint
bun run test:run     # Vitest through Vite+, single pass
```

Local dev URLs come from `apps/web-frontend/.env.development`; production builds must
receive their public `BACKEND_API_URL` and `BACKEND_AUTH_URL` separately.

Entry: `main.tsx` → `src/routes/` (file-based routing).
