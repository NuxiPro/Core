---
title: "Flux de données"
---

## Client → serveur (vue d'ensemble)

```
Navigateur (React)
   │  Hook TanStack Query  (ex. useTasks)
   │  → fonction API  (ex. getBoard)
   │  → client Hono hc<AppType>  (typé, cookies inclus)
   ▼  HTTP JSON
Serveur (Bun/Hono /api/v1)
   │  chaîne de middlewares → authGuard (401/403) → apiRateLimit (429)
   │  → contrôleur → Drizzle
   ▼  PostgreSQL
   │  réponse JSON (chemin inverse)
```

## Points de contrôle des requêtes

Chaque requête passe par ces points de contrôle, dans l'ordre :

1. **Minuteur + audit** — `httpLogger` note la méthode + le chemin ; `securityAlert` compte les refus pour l'alerte opérateur.
2. **Gardes réseau** — CORS (origine autorisée ?) → `secureHeaders` → CSRF → `compress`.
3. **Gestionnaire d'erreurs** — les échecs Zod deviennent `400 {"error":"Invalid data"}` ; les 5xx vont vers Sentry en production, dans le log local en développement.
4. **Garde d'authentification** — `/setting/*`, `/kanban/*`, `/projects/*`, `/workspaces/*`, `/archive/*` : pas de session → 401, e-mail non vérifié → 403. Définit `user` + `session` pour le gestionnaire. (`/auth/*` ignore cette étape.)
5. **Limitation de débit** — mêmes chemins : fenêtre par utilisateur, hors limite → 429 avec en-têtes `X-RateLimit-*` (voir `rate-limiting.md`).
6. **Gestionnaire** — gestionnaire better-auth ou contrôleur de module → Drizzle → PostgreSQL → réponse JSON. Les corps de requête sont validés par `@hono/zod-openapi` (manquant → 400, mauvais `Content-Type` → 415) — il n'y a pas de middleware de corps de requête (voir `maintenance.md`).

Lorsque la réponse est prête, `httpLogger` écrit exactement une ligne :

```
PATCH /api/v1/kanban/updateTask/abc → 200 (12ms)
```

- 2xx/3xx → `info` (dev uniquement)
- 4xx → `warn` (dev uniquement — le niveau minimum en production est `ERROR`)
- 5xx → `error` (toujours affiché)

Ainsi, en production, seuls les erreurs et les alertes sont affichées ; les succès et les 4xx restent réservés au développement.

## 1. Point d'entrée (`server.ts` + `src/index.ts`)

- `Bun.serve` sur `PORT` (par défaut 8080), HTTP simple — le backend ne termine jamais TLS lui-même (Caddy le fait). Ordre d'arrêt : serveur HTTP → `CronCenter.stop()` → `pool.end()`.
- `FRONTEND_URL_ALLOWED` est requis au démarrage (lève une erreur s'il est manquant). Aucune valeur `.env` n'est documentée ici.
- `AppType` est déduit de l'application et exporté. Le frontend l'importe pour des appels à typage sûr. Ne le modifiez jamais à la main.

## 2. Routes (un seul modèle partout)

Chaque module suit : `controler/*.ts` (logique) + `*.router.ts` (définitions de routes OpenAPI) + `*.schemas.ts` (entrées/sorties Zod).

- `kanban`: `POST /{projectId}/newTask`, `GET /getTask?projectId&limit&offset`, `GET /getTask/{id}`, `PATCH /updateTask/{id}`, `PATCH /updateTaskPosition/{id}`, `DELETE /deletedTask/{id}`
- `projects`: `GET /`, `POST /newProjects`, `GET /{projectId}`, `PATCH /{projectId}`, `GET /{projectId}/board` (projet + tâches en un seul appel), `DELETE /deletedProject/{id}`
- `workspaces`: `GET /`, `POST /NewWorkspace`, `GET /{id}`
- `setting`: `GET /getSettings`, `PATCH /patchSettings`
- `archive`: `POST /{projectId}/newArchive`, `GET /getArchives`, `GET /getArchive/{id}`, `PATCH /updateArchive/{id}`, `PATCH /restoreArchive/{id}`, `DELETE /deletedArchive/{id}`

## 3. Base de données

- Un seul Pool `pg` (max depuis `DATABASE_POOL_MAX`, par défaut 10) + une seule instance Drizzle `db` dans `drizzle/connection/index.ts`. Ne créez jamais d'autre pool. Détails dans `db.md`.
- Tables : `user`, `session`, `account`, `verification` (auth) + `workspace`, `projects`, `cards`, `archived_cards` + `user_setting`, `user_consent` (acceptation des conditions — réservé pour le RGPD).
- `quadrant` stocke un entier ; la conversion passe toujours par `src/config/index.ts`.
- L'ordre des tâches utilise des positions par indexation fractionnaire (fractional-index) restreintes par utilisateur/projet/colonne ; le serveur calcule les positions, le client indique seulement où il a déposé la tâche.