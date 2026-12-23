---
title: "Déploiement"
description: "Comment NuxiPro fonctionne en production, et les commandes exactes pour le déployer. Chaque commande ci-dessous existe dans ce dépôt."
---

Comment NuxiPro fonctionne en production, et les commandes exactes pour le déployer. Chaque commande ci-dessous existe dans ce dépôt.

## Topologie

| Conteneur | Rôle | Ports |
| --- | --- | --- |
| `caddy` | Reverse proxy. Sert le frontend compilé sur `APP_DOMAINE` et redirige `API_DOMAINE` vers `backend:8080`. Obtient automatiquement les certificats TLS. | 80, 443, 443/udp |
| `backend` | API Bun + Hono. Compilé à partir de `app/backend/Dockerfile`. | aucun port publié — seul Caddy y accède |
| `oauth2-proxy` | **Temporaire.** Portail de connexion Google devant `APP_DOMAINE` : Caddy exécute `forward_auth` vers celui-ci et redirige une erreur `401` vers `/oauth2/sign_in`. | aucun port publié |

Règles qui en découlent :

- `docker-compose.yml` démarre ces trois conteneurs et rien d'autre. `oauth2-proxy` est **temporaire** et quittera l'infrastructure.
- La base de données n'est **pas** dans `docker-compose.yml`. Elle est accessible via `DATABASE_URL` / `POSTGRES_*` dans `app/backend/.env` (gérée en dehors de ce dépôt). `docker-compose.dev.yml` démarre un PostgreSQL local pour le développement uniquement.
- Seul Caddy publie des ports. N'ajoutez jamais d'entrée `ports:` au `backend`.
- `oauth2-proxy` lit `app/caddy/.env` comme `env_file` : il y a besoin de l'ID client et du secret Google OAuth, et sa liste d'e-mails autorisés est `allowed-emails.txt` — **ignoré par git** : un clone récent n'en a pas, créez-le donc avant le premier déploiement (sinon le montage Compose échoue ou génère une liste d'autorisation vide).
- Exécutez chaque commande depuis la racine du dépôt : le nom du projet Compose est repris du nom du dossier.

> Compose peut afficher que `nuxipro-postgres` est un « orphelin ». C'est normal — la base de données de développement se trouve dans `docker-compose.dev.yml`, un fichier différent dans le même projet. **N'utilisez jamais `--remove-orphans`** : cela supprime la base de données de développement.

## Déployer

### 1. Créer les fichiers env une seule fois (ils ne sont pas suivis par git)

Pour savoir à quoi sert chaque fichier et lequel appartient à quel mode : [`env-files.md`](./env-files.md).

| Fichier | Modèle (Template) | Ce qu'il faut configurer |
| --- | --- | --- |
| `app/caddy/.env` | `app/caddy/.env.exemple` (le script l'écrit s'il est manquant) | `APP_DOMAINE=app.example.com`, `API_DOMAINE=api.example.com` |
| `app/backend/.env` | `app/backend/.env.example` | `POSTGRES_*` (ou `DATABASE_URL`), `BETTER_AUTH_URL=https://api.example.com/api/v1/auth`, `FRONTEND_URL_ALLOWED=https://app.example.com`, plus `PLUNK_*` pour les e-mails et `GOOGLE_*` / `GITHUB_*` pour OAuth |
| `app/web-frontend/.env` | `app/web-frontend/.env.exemple` | `BACKEND_API_URL=https://api.example.com/`, `BACKEND_AUTH_URL=https://api.example.com/api/v1/auth` — intégrés dans le bundle au moment de la compilation |
| `app/backend/cert/ca.pem` | — | Certificat CA de la base de données (monté en lecture seule sur `/run/secrets/db_ca.pem`). Requis par les migrations lorsque la base de données n'est pas en local (loopback) — et **toujours en production** : le backend refuse de démarrer sans lui. |

`app/backend/cert/` est ignoré par git, `ca.pem` doit donc exister avant le premier `docker compose up` : lorsque le fichier est manquant, Compose crée un **répertoire** à sa place et le backend ne peut plus démarrer. `app/caddy/site/` est également ignoré par git, mais le script de déploiement le crée avec `mkdir -p`.

Faites pointer un enregistrement DNS `A` vers l'hôte pour les deux domaines : Caddy demande les certificats de lui-même une fois que les ports 80 et 443 sont joignables.

### 2. Lancer le lanceur (launcher)

```bash
./NuxiPro_CLI.sh
```

Le lanceur lui-même est documenté dans [`NuxiPro_CLI.md`](./NuxiPro_CLI.md). Le menu s'utilise uniquement au clavier (`↑`/`↓` ou `1`/`2`/`3`, puis `Entrée`). Dans les deux modes, le script affiche d'abord les fichiers `.env` à vérifier — voir [`env-files.md`](./env-files.md) — puis le mode interactif attend une pression sur `Entrée` ; `Ctrl+C`, `q` ou `Échap` quittent sans toucher à un conteneur, un fichier `.env` ou la base de données. `./NuxiPro_CLI.sh --prod` ignore le menu (CI, automatisation) et exécute exactement le même déploiement.

Quelle que soit la méthode d'entrée, le déploiement effectue :

1. Vérifie les prérequis **après le menu, avant que quoi que ce soit ne s'exécute** — Docker et son démon, Node.js, openssl, ainsi que `curl` uniquement lorsque Bun doit être téléchargé — puis installe Bun s'il est manquant. Un outil manquant renvoie vers l'entrée **System setup** du menu (`./NuxiPro_CLI.sh --setup`), qui affiche un plan avant de toucher au système ([`setup.md`](./setup.md)).
2. `bun install` à la racine du dépôt.
3. Crée les trois fichiers `.env` listés ci-dessus lorsqu'ils sont manquants (les fichiers existants ne sont jamais écrasés) et aligne `BETTER_AUTH_URL`, `FRONTEND_URL_ALLOWED`, `BACKEND_API_URL` et `BACKEND_AUTH_URL` avec les domaines dans `app/caddy/.env`.
4. Applique les migrations (`bun db:deploy`) sur la base de données de déploiement (`app/backend/.env` : `DATABASE_URL`, sinon `POSTGRES_*`). Le PostgreSQL local (`docker-compose.dev.yml`) n'est **pas** démarré ici — ce conteneur appartient uniquement au mode local.
5. `bun run build` dans `app/web-frontend`, vérifie que le bundle contient bien `https://<API_DOMAINE>/`, puis purge `app/caddy/site/dist` **sur l'hôte** et y copie `app/web-frontend/dist`.
6. `docker compose up -d --build` — compile l'image du backend et (re)démarre `backend`, `caddy` et `oauth2-proxy`.

Relancez la même commande à chaque mise à jour : elle recompile le frontend, recompile l'image du backend, applique les migrations en attente et redémarre les conteneurs. Chaque vérification interrompt le script avant la recompilation des conteneurs, de sorte qu'un déploiement échoué laisse la stack en cours d'exécution intacte.

Le développement local est l'autre entrée du menu (`./NuxiPro_CLI.sh --local` ignore le menu) : rechargement à chaud (hot reload) sur l'hôte, plus le conteneur PostgreSQL de `docker-compose.dev.yml` (le seul conteneur qu'il démarre). Ce mode arrête d'abord une stack en cours d'exécution, afin que les deux modes ne servent jamais en même temps.

### 3. Les migrations ne sont jamais automatiques

`server.ts` démarre uniquement le serveur HTTP et le planificateur cron — le backend ne migre pas la base de données au démarrage. Le script de déploiement exécute les migrations pour vous ; pour les appliquer manuellement :

```bash
cd app/backend
bun run db:deploy    # appliquer les migrations en attente
```

Scripts associés, tous définis dans `app/backend/package.json` :
`db:generate` (créer une migration à partir des modifications du schéma), `db:push` (pousser le schéma directement), `db:studio` (explorateur visuel). Voir [`backend/README.md`](../backend/README.md).

## Commandes du quotidien

Toutes depuis la racine du dépôt :

| Action | Commande |
| --- | --- |
| Déployer ou redéployer | `./NuxiPro_CLI.sh` → **Production deployment** (`--prod` ignore le menu) |
| Arrêter la stack (conserve les conteneurs et les données) | `docker compose stop` |
| La redémarrer | `docker compose start` |
| Statut | `docker compose ps -a` |
| Logs du backend | `docker compose logs -f backend` |
| Logs de Caddy | `docker compose logs -f caddy` |
| Logs d'oauth2-proxy (conteneur temporaire) | `docker compose logs -f oauth2-proxy` |
| Redémarrer le proxy après avoir édité `app/caddy/conf/Caddyfile` | `docker compose restart caddy` |
| Appliquer une modification dans `app/caddy/.env` (un redémarrage ne recharge pas `env_file`) | `docker compose up -d caddy` |
| Valider le fichier Compose | `docker compose config --quiet` |
| Développement local (arrête la stack) | `./NuxiPro_CLI.sh` → **Local development** (`--local` ignore le menu) |

N'exécutez **pas** `docker compose down --volumes --remove-orphans` : cela supprime le conteneur de la base de données de développement et ses données.

Vérifications facultatives avant un déploiement (les deux côtés définissent ces scripts) :

```bash
cd app/backend && bun run typecheck && bun run lint
cd app/web-frontend && bun run typecheck && bun run lint
```

## Vérifier un déploiement

```bash
docker compose ps -a
# backend, caddy et oauth2-proxy sont "Up"

curl -sI https://app.example.com/ | head -1
# 200 — l'index.html de la SPA servi par Caddy

curl -s -o /dev/null -w '%{http_code}\n' https://api.example.com/api/v1/auth/get-session
# 200

curl -sD - -o /dev/null -H 'Origin: https://app.example.com' \
  https://api.example.com/api/v1/auth/get-session | grep -i access-control-allow-origin
# access-control-allow-origin: https://app.example.com
```

Le backend expose `GET /health` (utilisé comme sonde de vivacité de l'image Docker) ; il se situe en dehors de la chaîne d'API. `docker compose ps -a` ainsi que les deux requêtes ci-dessus constituent l'ensemble de la vérification. La redirection du frontend (`GET /` sur le domaine de l'API → l'application) est un comportement attendu, défini dans `app/backend/src/index.ts`.

## Dépannage

| Symptôme | Cause / solution |
| --- | --- |
| `docker compose up` crée un répertoire `cert/` au lieu de monter `ca.pem` | `app/backend/cert/ca.pem` n'existe pas — créez le fichier. Sur une base de données non-loopback, `migrate-db.ts` lève l'erreur `Database CA certificate not found` jusqu'à ce qu'il existe. |
| Le script s'arrête avec `the bundle does not contain https://…` | `app/web-frontend/.env` a toujours une URL `BACKEND_API_URL` en localhost. Corrigez-la et relancez. |
| La connexion fonctionne, les appels API sont rejetés | `FRONTEND_URL_ALLOWED` dans `app/backend/.env` doit être exactement égal à l'origine de l'application (`https://app.example.com`, sans slash final). |
| Les liens magiques (magic links) n'arrivent jamais | La production les envoie toujours via Plunk : configurez `PLUNK_API_URL`, `PLUNK_SECRET_KEY`, `PLUNK_MAGIC_LINK_TEMPLATE_ID_FR` et `PLUNK_MAGIC_LINK_TEMPLATE_ID_EN`. En développement, le lien est affiché dans le terminal du backend à la place. |
| Caddy sert l'ancien frontend | L'étape de copie a été ignorée. Relancez `./NuxiPro_CLI.sh --prod` ; le bundle est toujours purgé et copié depuis l'hôte, jamais avec `docker cp` (ce qui créerait des fichiers appartenant à root que le conteneur ne pourrait pas supprimer). |
| `Cannot connect to the database` au premier déploiement | La base de données est inaccessible depuis l'hôte exécutant `bun db:deploy`. Vérifiez `POSTGRES_*` / `DATABASE_URL` dans `app/backend/.env`. |

## Ce qui ne fait pas partie de ce déploiement

- `docker-compose.dev.yml` — PostgreSQL 17 local pour le développement, jamais pour la production.
- `bun run deploy:frontend` (`package.json` racine) — un script Cloudflare Pages, sans rapport avec la stack Caddy.
- Le proxy `/api` de Vite dans `app/web-frontend/vite.config.ts` — développement uniquement ; le bundle compilé appelle l'URL absolue `BACKEND_API_URL`.
