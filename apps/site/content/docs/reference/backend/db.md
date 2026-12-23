---
title: "Connexion à la base de données"
---

Fichiers : `src/drizzle/connection/index.ts` (pool + instance) et `src/drizzle/database/pool-config.ts` (résolveur du max). Un seul Pool `pg` + une seule instance Drizzle `db` utilisés par toutes les routes. Ne créez jamais d'autre pool.

## Pool

| Option | Valeur | Pourquoi |
|---|---|---|
| `connectionString` | résolu par `src/drizzle/database/resolve-database-url.ts` : `DATABASE_URL` si défini, sinon construit à partir de `POSTGRES_*` + le secret de fichier `POSTGRES_PASSWORD`, sinon un repli localhost (dev) | jamais codé en dur dans le code |
| `max` | `resolveDatabasePoolMax()` | env `DATABASE_POOL_MAX`, par défaut 10, minimum 2 (les détenteurs de verrous de session épinglent un client pendant que les requêtes passent par le pool) |
| `idleTimeoutMillis` | `60000` | les connexions inutilisées pendant 60s sont fermées |
| `connectionTimeoutMillis` | `5000` | échoue après 5s au lieu d'attendre indéfiniment |

- `DATABASE_POOL_MAX` est validé : doit être un entier ≥ 2, sinon le processus lève une erreur au démarrage (fail fast, ne jamais démarrer avec un pool cassé).
- `pool.on("error")` journalise les erreurs d'inactivité (connexions interrompues) sans planter.
- Auto-test au démarrage : `pool.connect()` journalise OK/FAIL ; sur FAIL le processus **quitte avec le code 1** — un backend sans base de données ne continue jamais à tourner.
- En production, `DATABASE_CA_PATH` doit pointer vers un fichier CA existant sinon le processus lève une erreur au démarrage (voir `../infra/deployment.md`).

## Exports

- `pool` — pool `pg` brut (l'arrêt appelle `pool.end()`).
- `db` — instance Drizzle : `import { db } from "@backend/src/drizzle/connection/index"`.

## Règles

- Toutes les requêtes passent par `db`. Aucune connexion directe ailleurs.
- Ne codez jamais `DATABASE_URL` en dur.
- Augmenter `max` nécessite de vérifier d'abord la capacité de PostgreSQL (les instances managées ont leur propre plafond).