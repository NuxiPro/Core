---
title: "Backend"
description: "API dans app/backend/. Bun + Hono (OpenAPI) + Drizzle ORM (PostgreSQL) + better-auth. Types exportés en tant que AppType pour le client Hono RPC du frontend."
---

API dans `app/backend/`. Bun + Hono (OpenAPI) + Drizzle ORM (PostgreSQL) + better-auth. Types exportés en tant que `AppType` pour le client Hono RPC du frontend.

## Exécution

```bash
bun install
bun run dev          # mode watch, port 8080
bun run start        # production
bun run typecheck
bun run lint
bun run test

# Base de données
bun run db:generate  # créer une migration à partir des modifications du schéma
bun run db:migrate   # appliquer les migrations en local (drizzle-kit, .env.development)
bun run db:deploy    # appliquer les migrations sur la base de données de déploiement
bun run db:push      # pousser le schéma directement (drizzle-kit)
bun run db:studio    # explorateur visuel de BDD
```

Entrée : `server.ts` → `src/index.ts`. Le chemin de base est `/api/v1`.

## Documentation

- [`structure.md`](./structure.md) — dossiers et où placer le code
- [`data-flow.md`](./data-flow.md) — requête → gardes → route → Drizzle
- [`features.md`](./features.md) — authentification, tâches, projets, espaces de travail, archive, paramètres, cron
- [`auth.md`](./auth.md) — méthodes de connexion, vérification, rôles
- [`db.md`](./db.md) — configuration et règles du pool
- [`seeding.md`](./seeding.md) — données par défaut créées à la création du compte
- [`rate-limiting.md`](./rate-limiting.md) — les trois couches de limitation de débit
- [`cron.md`](./cron.md) — registre des tâches planifiées
- [`logging.md`](./logging.md) — utilisation et niveaux du logger
- [`task-position-security.md`](./task-position-security.md) — pourquoi le serveur calcule les positions
- [`maintenance.md`](./maintenance.md) — règles à suivre lors de la modification de l'API