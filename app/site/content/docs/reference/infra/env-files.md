---
title: "Fichiers d'environnement"
description: "NuxiPro conserve ses paramètres dans cinq fichiers .env. Le script les crée tous à partir d'un modèle, vous les lisez donc principalement et modifiez uniquement les valeurs qui…"
---

NuxiPro conserve ses paramètres dans cinq fichiers `.env`. Le script les crée tous à partir d'un modèle (template), vous les **lisez** donc principalement et ne modifiez que les valeurs spécifiques à votre machine ou à votre domaine.

- Deux fichiers servent au **développement local**.
- Trois fichiers servent à la **production**.
- Les modèles (`.env.example`, `.env.exemple`) sont suivis par git et ne sont jamais chargés directement — ils existent pour que vous (et un clone récent) sachiez toujours ce qu'un fichier doit contenir.
- Les fichiers `.env` eux-mêmes sont ignorés par git : ils contiennent le mot de passe de votre base de données et votre secret d'authentification, et ils ne quittent jamais votre machine.

| Fichier | Lu par | Utilisé en |
| --- | --- | --- |
| `app/backend/.env.development` | `bun run dev`, `bun db:migrate`, `bun run db:studio` | local |
| `app/web-frontend/.env.development` | le serveur de développement Vite | local |
| `app/backend/.env` | le conteneur backend, `bun run start`, `bun db:deploy` | production |
| `app/web-frontend/.env` | `bun run build` — les valeurs sont intégrées dans le bundle | production |
| `app/caddy/.env` | le conteneur Caddy | production |

Ne lancez jamais les deux modes en même temps : chaque paire pointe vers une base de données différente, une origine différente et un ensemble d'utilisateurs différent.

## Développement local

Rien à configurer. `./NuxiPro_CLI.sh` → **Local development** remplit ces fichiers pour vous.

### `app/backend/.env.development`

Créé à partir de `app/backend/.env.example`. Le script écrit `POSTGRES_*`, `PORT`, `DATABASE_URL`, `BETTER_AUTH_URL` (`http://localhost:8080/api/v1/auth`) et `FRONTEND_URL_ALLOWED` (`http://localhost:8787`), et génère `BETTER_AUTH_SECRET` la première fois.

**Votre responsabilité :** aucune, sauf si vous voulez que la base de données locale soit ailleurs que dans le conteneur Docker.

### `app/web-frontend/.env.development`

Créé à partir de `app/web-frontend/.env.exemple`. Le script écrit `BACKEND_API_URL` et `BACKEND_AUTH_URL` en pointant vers l'API locale.

Vite charge ce fichier **par-dessus** `app/web-frontend/.env`, ce qui explique exactement pourquoi le serveur de développement communique avec `localhost` tandis que le bundle compilé communique avec le proxy.

### Fichiers de production en mode local

`app/backend/.env`, `app/web-frontend/.env` et `app/caddy/.env` appartiennent à la production — mais l'exécution locale y touche : elle les crée lorsqu'ils sont manquants et aligne leurs clés d'URL avec les domaines dans `app/caddy/.env` (qu'elle lit). Les valeurs que vous avez déjà définies ne sont jamais écrasées, et le développement local lui-même fonctionne toujours sur `.env.development`.

## Production

Déployé par `./NuxiPro_CLI.sh` → **Production deployment** (ou `--prod`). Ce sont les fichiers à vérifier avant le premier déploiement — le script affiche cette liste, et uniquement cette liste, avant de démarrer.

### `app/caddy/.env`

Créé à partir de `app/caddy/.env.exemple`.

- `APP_DOMAINE` — site qui sert le frontend, par ex. `app.example.com`
- `API_DOMAINE` — site qui sert de proxy pour l'API, par ex. `api.example.com`

Les deux ont besoin d'un enregistrement DNS `A` pointant vers le serveur ; Caddy obtient ensuite les certificats TLS de lui-même.

### `app/backend/.env`

Créé à partir de `app/backend/.env.example`.

- `POSTGRES_*` **ou** `DATABASE_URL` — où se trouve la base de données. `DATABASE_URL` l'emporte dès qu'elle est définie, sinon la connexion est construite à partir de `POSTGRES_*`.
- `BETTER_AUTH_URL` — `https://<API_DOMAINE>/api/v1/auth`
- `FRONTEND_URL_ALLOWED` — `https://<APP_DOMAINE>`, exactement, sans slash final. Une incohérence ici est rejetée silencieusement à chaque requête.
- `PLUNK_*` — sans eux, aucun lien magique (magic link) n'est jamais envoyé en production.
- `BETTER_AUTH_SECRET` — généré pour vous, ne le partagez jamais et ne le committez jamais.

### `app/web-frontend/.env`

Créé à partir de `app/web-frontend/.env.exemple`, puis rempli avec `BACKEND_API_URL=https://<API_DOMAINE>/` et `BACKEND_AUTH_URL=https://<API_DOMAINE>/api/v1/auth`.

Ces deux valeurs sont **intégrées en dur dans le bundle JavaScript** au moment de la compilation. C'est pourquoi le script de déploiement s'arrête et refuse de publier un bundle qui ne les contient pas.

### `app/backend/cert/ca.pem`

Ce n'est pas un fichier `.env`, mais il fait partie de la même liste de vérification. Requis par les migrations chaque fois que la base de données n'est pas sur loopback — et **toujours en production** : le backend lève une erreur au démarrage si `DATABASE_CA_PATH` ne pointe nulle part. Docker Compose le monte en lecture seule sur `/run/secrets/db_ca.pem`. Si le fichier est manquant, Compose crée silencieusement un **répertoire** à sa place.

## Une règle à retenir

`bun db:migrate` (local) lit `app/backend/.env.development` ; `bun db:deploy` (production) lit `app/backend/.env`. Les deux ne se croisent jamais : une base de données n'est jamais migrée qu'avec le fichier de son propre mode.
