---
title: "Infrastructure"
description: "Chaque élément technique avec lequel NuxiPro est construit, dans un seul fichier. La manière dont il est déployé et exploité se trouve dans deployment.md."
---

Chaque élément technique avec lequel NuxiPro est construit, dans un seul fichier. La manière dont il est déployé et exploité se trouve dans [`deployment.md`](./deployment.md).

## Environnements d'exécution (Runtimes)

| Outil | Version | Utilisé pour |
| --- | --- | --- |
| Bun | 1.4.x | gestionnaire de paquets, runtime backend, tests backend |
| Node.js | `^22.18`, `^24.11` ou `>=26` | Vite+ (serveur de dev et build frontend), le générateur d'URL dans le lanceur |
| TypeScript | 7 | des deux côtés |
| Docker + Compose v2 | plugin fourni avec la CLI | base de données, backend, Caddy, oauth2-proxy |

Pas de `docker-compose` v1, pas de buildx, pas de podman : le build passe par `docker compose up --build`.

## Espace de travail (Workspace)

Déclaré dans le `package.json` racine :

| Chemin | Paquet | Contenu |
| --- | --- | --- |
| `app/backend` | — | l'API |
| `app/web-frontend` | — | l'application web |
| `packages/shared` | `@nuxipro/shared` | `config/`, `types/`, `utils/` |

Outils de qualité : **Biome** (lint et formatage), **Knip** (code mort), **Vitest** (frontend), `bun test` (backend).

## Backend — `app/backend/`

| Couche | Choix |
| --- | --- |
| HTTP | Hono 5, chemin de base `/api/v1` |
| Schéma API | `@hono/zod-openapi` + Zod 4 (document OpenAPI généré) |
| Accès base de données | Drizzle ORM 0.45 sur `pg` (node-postgres) |
| Migrations | drizzle-kit en local, `deploy/migrate-db.ts` en production |
| Authentification | Better Auth 1.7 + `@better-auth/drizzle-adapter` |
| Journalisation (Logging) | tslog — niveau `ERROR` en production, volontaire |
| Erreurs | `@sentry/bun` (`captureException`) |
| Ordonnancement | `fractional-indexing` pour les positions des tableaux et des cartes |

## Frontend — `app/web-frontend/`

| Couche | Choix |
| --- | --- |
| UI | React 19, compilé par Vite+ (`vp dev`, `vp build`) |
| Routage et données | TanStack Router, TanStack Query, TanStack Virtual |
| Style | Tailwind CSS 4 + shadcn/ui sur Radix, `lucide-react` |
| Édition | TipTap 3 (markdown, listes, typographie) |
| Glisser-déposer | `@dnd-kit` |
| Formulaires | `react-hook-form` + `@hookform/resolvers` |
| Internationalisation | `i18next` / `react-i18next` |
| Animation | `framer-motion` |
| Client API | Hono RPC typé par rapport au backend |

## Base de données

PostgreSQL **17**, dans deux bases de données complètement séparées qui ne sont jamais mélangées :

| | Local | Production |
| --- | --- | --- |
| Où | conteneur `nuxipro-postgres` sur `127.0.0.1:5432` | ce vers quoi pointe `app/backend/.env` |
| Fichier Compose | `docker-compose.dev.yml` | `docker-compose.yml` |
| Volume | `nuxipro_pg_data` | côté fournisseur |
| TLS | désactivé (loopback) | obligatoire — CA dans `app/backend/cert/ca.pem` |
| Migrations | `bun db:migrate` → drizzle-kit → `drizzle.journal` | `bun db:deploy` → `deploy/migrate-db.ts` → `drizzle.journal` |

Les deux outils enregistrent leur travail dans la même structure de table (`drizzle.journal`, colonnes `id`, `hash`, `created_at`) — la séparation est la **base de données**, pas la table : chaque base de données possède son propre journal, donc une migration appliquée en local n'est pas vue par la base de données de déploiement et y est appliquée à son tour.

Également disponibles : `bun db:generate`, `bun db:push`, `bun db:studio`.

## Conteneurs — `docker-compose.yml`

| Service | Image | Publie | Rôle |
| --- | --- | --- | --- |
| `backend` | compilée depuis `app/backend/Dockerfile` | rien | l'API |
| `caddy` | `caddy@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0` | 80, 443/tcp, 443/udp | reverse proxy et frontend statique |
| `oauth2-proxy` | `quay.io/oauth2-proxy/oauth2-proxy@sha256:c3415e8660af553f5e18f5d90db050614c02493c0ac6260ac59442f6d9b12048` | rien | portail de connexion Google — **temporaire** |

Développement uniquement : `db` (`postgres:17-alpine`) dans `docker-compose.dev.yml`, avec `container_name: nuxipro-postgres` forcé.

**Seul Caddy expose un port.** Le conteneur backend n'a aucun port publié et est joint via le proxy sur un réseau interne.

## Reverse proxy — Caddy

Lu depuis `app/caddy/conf/Caddyfile` :

- Les deux sites proviennent de `{$APP_DOMAINE}` et `{$API_DOMAINE}` (`app/caddy/.env`), par ex. `app.example.com` et `api.example.com`. Caddy récupère les certificats TLS lui-même une fois que 80 et 443 sont joignables.
- `APP_DOMAINE` sert `/srv/dist` — le bundle publié, avec `try_files` pour le fallback SPA — derrière `forward_auth` vers `oauth2-proxy:4180`. Une erreur `401` redirige vers `/oauth2/sign_in`.
- `API_DOMAINE` redirige vers `backend:8080`, pré-vol `OPTIONS` inclus.
- L'extrait partagé `(secure)` ajoute `zstd gzip`, HSTS, `X-Content-Type-Options`, `X-Frame-Options DENY`, `Referrer-Policy`, COOP/CORP et supprime `Server`.

## Portail de connexion — oauth2-proxy (temporaire)

Fournisseur `google`, à l'écoute sur `4180` dans `auth_net`, `COOKIE_SECURE=true`, liste d'e-mails autorisés lue depuis `allowed-emails.txt` (monté en lecture seule). Ses identifiants proviennent de `app/caddy/.env`, le fichier `env_file` du service.

Ce conteneur est **temporaire** : il est prévu qu'il quitte l'infrastructure.

## Durcissement des conteneurs

Appliqué intégralement à `backend` et `caddy` ; `oauth2-proxy` reçoit tout sauf `tmpfs` et `cap_drop` :

- `read_only: true` plus `tmpfs: /tmp`
- `cap_drop: ALL` — Caddy réajoute uniquement `NET_BIND_SERVICE`
- `security_opt: no-new-privileges:true`
- `mem_limit` 512 / 256 / 256 Mo, `pids_limit: 200`
- `logging` json-file, 10 Mo × 3 fichiers
- Image backend : build multi-étapes sur `debian:trixie-slim`, s'exécute en tant que `USER 10001:10001`, `bun install --production` à l'étape builder
- Chaque image téléchargée est épinglée par son **digest** (`@sha256:…`), de sorte qu'une recompilation ne modifie jamais silencieusement ce qui s'exécute

## Réseaux

| Réseau | Membres |
| --- | --- |
| `internal-net` | `backend`, `caddy` |
| `auth_net` | `caddy`, `oauth2-proxy` |

Le mode local ne crée aucun réseau propre : le backend et le frontend s'exécutent sur l'hôte en HTTP (`:8080` et `:8787`) et la stack Docker est arrêtée.

## Lanceur (Launcher)

[`NuxiPro_CLI.md`](./NuxiPro_CLI.md) documente `NuxiPro_CLI.sh` : son menu, les drapeaux `--setup`, `--local`, `--prod` et `--help`, et la vérification des prérequis (qui s'exécute après le menu). L'installateur de configuration système lui-même est documenté dans [`setup.md`](./setup.md).

## CI — Forgejo Actions

`.forgejo/workflows/` :

| Workflow | Déclencheur | Action |
| --- | --- | --- |
| `cla-check.yaml` | pull requests et leurs commentaires | vérifie la signature du CLA |
| `deploy-to-prod.yaml` (workflow « deploy ») | push sur `main` | installe Bun (via `curl \| bash`, CI uniquement), typecheck et tests des deux côtés, puis `bun run deploy:frontend` → Cloudflare Pages |

Le déploiement côté serveur (backend et Caddy) ne se fait **pas** via CI : il exécute `./NuxiPro_CLI.sh --prod` sur l'hôte. Voir [`deployment.md`](./deployment.md).

## Observabilité

- Backend : tslog plus Sentry (`@sentry/bun`).
- Conteneurs : logs json-file avec rotation à 10 Mo × 3.
- Les erreurs du lanceur affichent uniquement un numéro de ligne, jamais la commande en échec — cette commande peut contenir `POSTGRES_PASSWORD`.

## Ne fait pas partie du build

`local/` est un espace de travail de référence personnel (copies de code externe, notes, un rapport Trivy). Il est exclu par `.dockerignore` et n'est pas un workspace Bun.

## Voir aussi

- [`deployment.md`](./deployment.md) — déployer et exploiter la stack de production.
- [`env-files.md`](./env-files.md) — les cinq fichiers `.env` et qui les lit.
- [`NuxiPro_CLI.md`](./NuxiPro_CLI.md) — le lanceur lui-même.
- [`setup.md`](./setup.md) — l'installateur de configuration système derrière `--setup`.
