# Deployment

Production runs as two Docker containers on one host. Only the reverse proxy exposes ports; the backend is reachable through it and nothing else.

## Topology

```
Internet / browser
   │  :80 / :443 — the ONLY published ports
   ▼
caddy container  (image: caddy:latest)
   │  Caddyfile: reverse_proxy backend:8080
   │  joined via internal-net (bridge)
   ▼
backend container  (app/backend/Dockerfile — Bun, non-root uid 10001)
   │  :8080 NOT published — no "ports:" for this service
   ▼
PostgreSQL  (DATABASE_URL — remote managed instance)
```

Rules that keep this safe:

- **The backend has no published port.** In `docker-compose.yml`, only the `caddy` service carries `ports:`. The `EXPOSE 8080` in the Dockerfile is Docker documentation, not a publication — the backend is only reachable as `backend:8080` from containers on `internal-net`.
- **All traffic enters through Caddy.** The backend only ever receives requests proxied by Caddy: CORS allows only the configured frontend origin, and rate limiting reads the client IP from forwarded headers (`x-forwarded-for`).
- **One shared bridge network** (`internal-net`) links the two containers. Nothing else joins it.

## Files

| File | Role |
|---|---|
| `docker-compose.yml` | production: `backend` (build, `env_file`, **no ports**) + `caddy` (80/443/443-udp, config + volumes) |
| `app/backend/Dockerfile` | multi-stage: Bun builder → Debian runtime, `NODE_ENV=production`, user `10001`, `bun run start` |
| `app/caddy/conf/Caddyfile` | site block → `reverse_proxy backend:8080` (edit here to change routing) |
| `docker-compose.dev.yml` | local dev only: PostgreSQL 17 on `127.0.0.1:5432` |

Caddy also mounts `./site` at `/srv` for static content, plus named volumes `caddy_data` / `caddy_config` for certificates and config.

## Run

```bash
docker compose up -d --build     # backend + caddy
docker compose logs -f backend   # backend logs
docker compose down              # stop (volumes are kept)
```

Local development does not use these containers for the API: `bun run dev` in `app/backend/` serves `:8080` directly, and the Vite dev server on `:8787` proxies `/api` to it. See each side's README.

## Changing the proxy

- Edit `app/caddy/conf/Caddyfile`, then `docker compose restart caddy`.
- **Never add a `ports:` entry to the `backend` service** — it must stay internal.
- New hostname or TLS: add a site block in the Caddyfile; Caddy manages certificates in the `caddy_data` volume.
