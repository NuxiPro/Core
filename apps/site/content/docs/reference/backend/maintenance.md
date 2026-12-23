---
title: "Règles de maintenance"
description: "Suivez ces règles lorsque vous modifiez l'API."
---

Suivez ces règles lorsque vous modifiez l'API.

## Point d'entrée et chemin de base

- `server.ts` démarre Bun sur `PORT` (par défaut 8080), en HTTP simple — le backend ne termine jamais TLS lui-même (Caddy s'en charge) ; ordre d'arrêt : serveur HTTP → `CronCenter.stop()` → `pool.end()`.
- L'application réside dans `src/index.ts`, le chemin de base est `/api/v1` (pas `/api`).
- Quatre routes sont enregistrées **avant** `basePath` et ignorent toute la chaîne ci-dessous : `GET /health` (sonde de vivacité Docker), `GET /login`, `GET /onboarding`, `GET /` (redirection vers l'application).
- Ordre des middlewares (exact) : `httpLogger` → `securityAlert` → `magicLinkVerifyLogger` → CORS (`FRONTEND_URL_ALLOWED`, lève une erreur s'il est manquant) → `secureHeaders` → CSRF → `compress` → gestionnaire d'erreurs → `authGuard` sur `/setting/*`, `/kanban/*`, `/projects/*`, `/workspaces/*`, `/archive/*` → `apiRateLimit()` sur les mêmes chemins → gestionnaire `/auth/*` → modules.

## Authentification, limites, corps de requête

- `authGuard` retourne 401 si non authentifié, 403 si l'e-mail n'est pas vérifié ; il définit `user` + `session` pour le gestionnaire.
- `apiRateLimit()` doit rester **après** le garde (il utilise l'ID utilisateur comme clé) — voir `rate-limiting.md`.
- Les corps POST/PATCH sont imposés par `@hono/zod-openapi`, pas par un middleware : chaque déclaration `body:` **doit** définir `required: true`, sinon une requête sans corps atteint le gestionnaire avec `c.req.valid("json") === {}` sans que Zod ne soit jamais exécuté. Corps manquant → 400, mauvais `Content-Type` → 415, JSON mal formé → 400. Un PATCH d'action pure sans charge utile (`/restoreArchive/{id}`) ne déclare aucun `body:` et n'a besoin d'aucune exemption.
- Ne faites jamais confiance aux entrées client pour la propriété : restreignez les requêtes par l'utilisateur de la session.

## Types et IDs

- `AppType` est déduit de l'application (`src/index.ts`). Ne le modifiez jamais à la main ; le frontend le consomme directement.
- Nouveau module = dossier sous `routes/` + `.route()` dans `src/index.ts` + lignes `authGuard` / `apiRateLimit` s'il sert des données utilisateur + `required: true` sur chaque `body:` qu'il déclare.
- La conversion `colId` (chaîne) ↔ `quadrant` (entier) passe toujours par `getColumnId()` / `getColIdFromSqlId()` dans `src/config/index.ts`.
- Les IDs sont des UUID v7 provenant de `utils/uuid.ts` (natif Bun). Ne générez jamais d'IDs côté client.
- Les positions des tâches utilisent `fractional-indexing` (`buildTask` dans `src/logique/column/task.ts`).

## Base de données et initialisation (seeding)

- Un seul pool, une seule instance `db` (`src/drizzle/connection/index.ts`) — ne créez jamais d'autre pool (`db.md`).
- Modifications du schéma : `bun run db:generate` → `bun run db:deploy`.
- Nouvelle ligne par défaut pour chaque compte → `seeding.md`.
- Nouvelle tâche cron → `cron.md`.

## Contrat frontend

- Le frontend consomme `AppType` via le client Hono RPC — un changement cassant de route/schéma casse le build de l'autre côté, ce qui est voulu : corrigez les deux côtés dans la même modification.