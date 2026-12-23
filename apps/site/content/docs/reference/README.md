---
title: "Documentation globale"
description: "Documentation des deux parties de NuxiPro ainsi que de l'infrastructure sur laquelle elles s'exécutent. Chaque fichier répond à une question de maintenance — commencez par la partie sur laquelle vous travaillez."
---

Documentation des deux parties de NuxiPro ainsi que de l'infrastructure sur laquelle elles s'exécutent. Chaque fichier répond à une question de maintenance — commencez par la partie sur laquelle vous travaillez.

**Le projet en trois lignes :** le frontend (`app/web-frontend/`) communique avec l'API backend (`app/backend/`) via un client Hono RPC typé ; en production, les deux tournent derrière Caddy ; `NuxiPro_CLI.sh` est l'unique point d'entrée pour tout lancer et déployer.

## Par où commencer ?

| Je veux… | Lire |
| --- | --- |
| Lancer le projet en local | [`README.md`](https://codeberg.org/NuxiPro/Core) racine → [`infra/NuxiPro_CLI.md`](./infra/NuxiPro_CLI.md) |
| Déployer ou redéployer en production | [`infra/deployment.md`](./infra/deployment.md) |
| Comprendre les fichiers `.env` | [`infra/env-files.md`](./infra/env-files.md) |
| Modifier une route backend | [`backend/maintenance.md`](./backend/maintenance.md) + [`backend/structure.md`](./backend/structure.md) |
| Modifier l'interface utilisateur (UI) | [`frontend/structure.md`](./frontend/structure.md) |
| Réactiver une fonctionnalité commentée | [`disabled-features.md`](./disabled-features.md) |
| Voir l'ensemble de la stack technique | [`infra/infrastructure.md`](./infra/infrastructure.md) |

## Fonctionnalités commentées volontairement — [`disabled-features.md`](./disabled-features.md)

Notifications par e-mail et paramètres d'archivage : où se trouve chaque bloc des deux côtés, et comment les réactiver.

## Infrastructure — `infra/`

Comment le projet s'exécute, se déploie et se configure : le lanceur, les fichiers `.env`, la topologie de production et la stack technique.

- [`NuxiPro_CLI.md`](./infra/NuxiPro_CLI.md) — ce que fait `NuxiPro_CLI.sh` dans chaque mode (menu, `--setup`, `--local`, `--prod`), ses vérifications de sécurité, ce qu'il lit et écrit, ainsi que les codes de sortie.
- [`setup.md`](./infra/setup.md) — `scripts/setup.sh` derrière `--setup` : le flux en cinq étapes (vérifier, planifier, confirmer, installer, vérifier), le chemin apt (pacman viendra plus tard), le modèle de sécurité, ce qu'il écrit à l'échelle du système et comment l'étendre.
- [`deployment.md`](./infra/deployment.md) — topologie de production : conteneurs Docker, reverse proxy Caddy et la règle selon laquelle seul Caddy expose des ports.
- [`env-files.md`](./infra/env-files.md) — les cinq fichiers `.env` : lequel est lu par chaque programme, local vs production, et ce dont vous êtes réellement responsable.
- [`infrastructure.md`](./infra/infrastructure.md) — l'ensemble de la stack technique dans un seul fichier : runtimes, workspace, frameworks backend et frontend, les deux bases de données et leurs outils de migration, les conteneurs (y compris le `oauth2-proxy` temporaire), Caddy, les réseaux, le durcissement des conteneurs, la CI et l'observabilité.

## Frontend — `frontend/`

Application web dans `app/web-frontend/` : React + Vite + TanStack Router + TanStack Query + client Hono RPC.

- [`README.md`](./frontend/README.md) — stack, comment lancer le projet, point d'entrée.
- [`structure.md`](./frontend/structure.md) — dossiers et où placer le code.
- [`data-flow.md`](./frontend/data-flow.md) — client API → hooks → UI.
- [`features.md`](./frontend/features.md) — authentification, tableau, archive, onboarding, paramètres, paramètres du projet, i18n.

## Backend — `backend/`

API dans `app/backend/` : Bun + Hono (OpenAPI) + Drizzle ORM (PostgreSQL) + better-auth.

- [`README.md`](./backend/README.md) — comment lancer l'API et la liste complète de la documentation.
- [`structure.md`](./backend/structure.md) — dossiers et où placer le code.
- [`data-flow.md`](./backend/data-flow.md) — requête → guards → route → Drizzle.
- [`features.md`](./backend/features.md) — authentification, tâches, projets, espaces de travail, archive, paramètres, cron.
- [`auth.md`](./backend/auth.md) — méthodes de connexion, vérification, rôles.
- [`db.md`](./backend/db.md) — configuration et règles du pool de connexions.
- [`seeding.md`](./backend/seeding.md) — données par défaut créées à la création d'un compte.
- [`rate-limiting.md`](./backend/rate-limiting.md) — les trois couches de limitation de débit.
- [`cron.md`](./backend/cron.md) — registre des tâches planifiées.
- [`logging.md`](./backend/logging.md) — utilisation et niveaux du logger.
- [`task-position-security.md`](./backend/task-position-security.md) — pourquoi le serveur calcule les positions.
- [`maintenance.md`](./backend/maintenance.md) — règles à suivre lors de la modification de l'API.
