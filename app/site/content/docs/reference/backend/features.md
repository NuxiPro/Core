---
title: "Fonctionnalités"
---

## Authentification (`src/auth.ts`, tables `user`/`session`/`account`/`verification`)

- E-mail + mot de passe, lien magique / magic-link (e-mail en production, URL affichée dans le terminal en local), Google et GitHub OAuth (chacun activé uniquement lorsque ses identifiants d'environnement sont présents).
- La vérification d'e-mail expire après 1 heure, connexion automatique après vérification, redirection vers `/onboarding`. Les jetons magic-link expirent après 15 minutes ; les sessions durent 7 jours.
- Les rôles `admin` / `user` / `restricted` sont définis dans `src/permissions.ts` et vérifiés par route avec `requirePermission` (`src/lib/auth-middleware.ts`).
- Limitation de débit sur `/auth/*` (better-auth, 20 requêtes / 2 min). La suppression d'un utilisateur s'applique en cascade aux sessions + comptes. Détails dans `auth.md`.
- Limitation de débit sur les routes métier : par utilisateur, voir `rate-limiting.md`.

## Tâches (`routes/kanban/`)

- Restreintes par projet : la création prend `{projectId}`, la liste exige `projectId` en paramètre de requête.
- Le détail charge une tâche par ID. La mise à jour modifie le titre, la description, la priorité et la date d'échéance ; le déplacement est un point de terminaison (endpoint) séparé.
- Le déplacement (`updateTaskPosition`) prend `{ colId, overTaskId, insertBefore }`. Le serveur valide la propriété, résout les voisins et calcule la nouvelle position. Ne laissez jamais le client envoyer des positions. Détails dans `task-position-security.md`.
- Mode d'archivage instantané : lorsque la colonne cible est `Done` et `user_setting.archive_mode = "instant"`, l'endpoint de déplacement archive la tâche au lieu de la stocker — réponse `{ success, archived: true }`, aucune position. Utilitaire partagé : `logique/archive/archive-card.ts` (`archiveCard`, `getArchiveMode`), également utilisé par `POST /newArchive` et réservé pour le futur balayage basé sur le temps. Le client ne décide jamais de cela (zero trust).

## Projets (`routes/projects/`)

- Lister, créer, supprimer, plus `GET /{projectId}/board` qui retourne le projet et toutes ses tâches en un seul appel (utilisé par la page kanban).
- Les projets appartiennent à un espace de travail (`workspaceId`) et ont un slug unique par utilisateur.

## Espaces de travail (`routes/workspace/`)

- Lister, créer, obtenir par ID.
- Chaque compte reçoit un espace de travail par défaut à sa création (`"My Workspace"`, pré-rempli / seeded — voir `seeding.md`). Le frontend l'utilise comme `workspaceId` pour le premier projet.

## Archive (`routes/archive/`)

- CRUD complet : `POST /{projectId}/newArchive`, `GET /getArchives`, `GET /getArchive/{id}`, `PATCH /updateArchive/{id}`, `PATCH /restoreArchive/{id}`, `DELETE /deletedArchive/{id}` — tous restreints par `userId`, déplacement transactionnel entre `cards` et `archived_cards`.
- `logique/archive/archive-card.ts` contient la transaction d'archivage unique que chaque chemin réutilise (route d'archivage explicite, dépôt en mode instantané, plus tard le balayage paresseux).
- La restauration replace la tâche à la fin de « To Do ». Frontend : `features/archive/` (clé de cache `["archived", projectId]`).

## Paramètres (`routes/setting/`)

- `GET /getSettings` / `PATCH /patchSettings` sur la ligne `user_setting` : **thème et langue uniquement** — `archiveMode` / `archiveDelayDays` sont commentés (voir `../disabled-features.md`). Le dialogue des paramètres du frontend passe par ces deux endpoints.

## Initialisation / Seeding (`logique/InitUserAccount/`)

- Les lignes par défaut sont créées une fois par compte, juste après la création de l'utilisateur. Détails dans `seeding.md`.

## Cron (`lib/cron/`)

- `Bun.cron` via le registre `CRONS` : comptes non vérifiés (>2 jours) tous les 2 jours, sessions de plus de 30 jours mensuellement. Détails dans `cron.md`.

## Journalisation (Logging)

- Tous les modules backend, y compris `server.ts`, utilisent `src/logique/logging/logger.ts` (tslog). Détails dans `logging.md`.