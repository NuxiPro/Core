---
title: "Structure"
description: "Le code réel réside dans app/backend/src/."
---

Le code réel réside dans `app/backend/src/`.

```
src/
  index.ts                  # Application Hono : basePath /api/v1, middlewares, gardes, montages
  openapi.ts                # Fabrique createOpenAPIHono() utilisée par chaque module de route
  auth.ts                   # Config better-auth (magic-link, OAuth, vérification, limitation de débit)
  permissions.ts            # Déclarations de contrôle d'accès + rôles : admin, user, restricted
  config/index.ts           # getColumnId / getColIdFromSqlId (chaîne colId <-> entier quadrant)
  drizzle/
    connection/index.ts     # Pool pg + instance Drizzle db
    database/pool-config.ts # resolveDatabasePoolMax (env DATABASE_POOL_MAX)
    schemas/
      auth-schema.ts        # user, session, account, verification
      workspace.ts          # workspace, projects, cards, archived_cards
      user-center.ts        # user_setting
  logique/
    archive/archive-card.ts # Transaction d'archivage unique réutilisée par chaque chemin
    column/                 # buildTask (UUID v7 + index fractionnaire), MoveTask (réordonnancement)
    InitUserAccount/        # Initialisation du compte : seed.ts + étapes + user-language.ts
    logging/logger.ts       # createLogger (tslog)
  lib/
    CronCenter.ts           # Enregistre chaque tâche de cron/index.ts, .stop() à l'arrêt
    magic-link-verify-logger.ts  # Journalise les tentatives de vérification magic-link (monté dans la chaîne)
    cron/index.ts           # Registre CRONS — le seul fichier à modifier pour ajouter une tâche
    cron/purge-users.ts     # Supprime les utilisateurs non vérifiés de plus de 2 jours
    cron/deleted-useless-session.ts  # Supprime les sessions de plus de 30 jours
    rate-limiting/          # Limiteur API par utilisateur + config + en-têtes
    security-alert.ts       # Journalise les refus 403/429 accumulés
    auth-middleware.ts      # requirePermission (vérification de rôle par route)
  routes/
    kanban/                 # Tâches : controler/ + task.router.ts + task.shemas.ts
    projects/               # controler/ (list, create, board, get/update, delete) + router + schemas
    workspace/              # controler/ (list, create, get) + router + schemas
    setting/                # getSettings / patchSettings
    archive/                # CRUD archive : controler/ + router + schemas
server.ts                   # Bun.serve, TLS en dev, arrêt gracieux
utils/uuid.ts               # UUID v7 (natif Bun)
utils/dateHelpers.ts        # Utilitaires de dates ISO
utils/PlunkEmail/           # Lien magique + envoi d'e-mails Plunk
```

Règle : nouvelle ressource = nouveau dossier sous `routes/` avec `controler/` + `*.router.ts` + `*.schemas.ts`, assemblé dans son `index.ts`, monté avec `.route()` dans `src/index.ts`. Ne placez jamais la logique de route ailleurs. Un module servant des données utilisateur a également besoin des lignes `authGuard` + `apiRateLimit()` dans `src/index.ts`.