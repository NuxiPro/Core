---
title: "NuxiPro_CLI.sh"
description: "Un seul script qui configure, lance et déploie NuxiPro. Lancer un projet que l'on ne connaît pas à la main est lent et source d'erreurs — ce fichier le fait pour vous, sur votre propre…"
---

Un seul script qui configure, lance et déploie NuxiPro. Lancer un projet que l'on ne connaît pas à la main est lent et source d'erreurs — ce fichier le fait pour vous, sur votre propre machine ou sur votre propre serveur.

C'est le **seul point d'entrée** : les scripts auxiliaires se trouvent dans `scripts/` (`../../../scripts/` depuis ce fichier) et ne sont jamais exécutés directement — ce fichier leur transmet ses arguments.

## Utilisation

| Commande | Mode | Ce qui se passe |
| --- | --- | --- |
| `./NuxiPro_CLI.sh` | interactif | menu, au clavier uniquement, demande ce qu'il faut exécuter |
| `./NuxiPro_CLI.sh --setup` | invite non interactive | installe les outils système manquants (plan, puis sudo) |
| `./NuxiPro_CLI.sh --local` | non interactif | développement local, sans invite |
| `./NuxiPro_CLI.sh --prod` | non interactif | déploiement en production, sans invite |
| `./NuxiPro_CLI.sh --help` | — | aide d'utilisation, quitte avec le code 0 |

Dans le menu : `↑`/`↓` ou `1`/`2`/`3` pour naviguer, `Entrée` pour sélectionner. Le choix par défaut est **Local development**, de sorte qu'une pression accidentelle sur `Entrée` ne puisse jamais lancer un déploiement. `Ctrl+C`, `q` ou `Échap` quittent avec le message `Nothing was done.` — aucun conteneur, aucun fichier `.env` et aucune base de données n'est touché avant qu'un choix ne soit fait.

| Entrée | Exécute |
| --- | --- |
| `1` Local development | le mode local ci-dessous |
| `2` Production deployment | le mode production ci-dessous |
| `3` System setup | `scripts/setup.sh` — identique à `--setup`, sans vérification des prérequis au préalable |

`--setup` et `--local`/`--prod` sont mutuellement exclusifs. Les modes local et production affichent d'abord la même directive, listant les fichiers `.env` lus par **ce mode**. Notez que le mode local crée également les fichiers de production lorsqu'ils sont manquants et aligne leurs clés d'URL sur `app/caddy/.env` — il n'écrase jamais les valeurs déjà définies, et fonctionne toujours sur `.env.development`. Expliqué dans [`env-files.md`](./env-files.md). Le mode interactif attend ensuite une pression sur `Entrée` ; les drapeaux n'attendent jamais.

## Configuration système — `--setup`

Délègue à `scripts/setup.sh`, documenté dans [`setup.md`](./setup.md). Il sonde le gestionnaire de paquets, affiche un tableau de ce qui manque, présente le plan exact, attend une confirmation, puis demande sudo et installe :

```bash
./NuxiPro_CLI.sh --setup               planifier, confirmer, installer
./NuxiPro_CLI.sh --setup --dry-run     afficher le plan, ne rien modifier
./NuxiPro_CLI.sh --setup --yes         ignorer la confirmation (sudo toujours demandé)
./NuxiPro_CLI.sh --setup --help        aide d'utilisation de ce mode
```

apt (Debian) est automatisé de bout en bout ; pacman (Arch) viendra plus tard. Sur tout autre système, le script quitte avec le code 1 et le message *"only Debian (apt-get) is supported"* — les instructions manuelles proviennent à la place de la vérification des prérequis du lanceur. Chaque argument après `--setup` est transmis dans n'importe quel ordre, afin que ce fichier reste le seul point d'entrée.

## Prérequis, après le menu

Les modes local et production passent la même vérification en lecture seule **après le menu et avant que quoi que ce soit ne s'exécute** : `docker` (plus un démon en cours d'exécution), `node` (`^22.18`, `^24.11` ou `>=26`) et `openssl` doivent être présents, et `curl` **uniquement lorsque Bun doit être téléchargé** — il n'existe que pour cela. Un outil manquant quitte avec son lien de téléchargement, puis indique ce qui est **présent** (`Present: docker node curl`) et propose les deux solutions : `./NuxiPro_CLI.sh --setup` (automatisé) ou manuellement à partir des liens. L'ensemble de la vérification prend environ 0,16 s et n'écrit rien sur le disque.

La vérification s'exécute **après** le menu, pas avant : l'entrée **System setup** doit être accessible précisément lorsqu'un outil manque. Chaque message d'erreur pointe vers cette entrée (ou vers `--setup`).

Si Docker est installé et que vous faites partie du groupe `docker` mais que `docker info` échoue toujours (appartenance au groupe non active dans cette session), le lanceur se ré-exécute lui-même via `sg docker -c …` et continue dans cette session — aucune reconnexion nécessaire.

## Ce qu'il fait — local

1. Installe Bun s'il est manquant — téléchargé dans un fichier temporaire, son sha256 est affiché, puis exécuté (jamais `curl | bash`, même règle que `scripts/setup.sh`) — puis `bun install` à la racine du dépôt.
2. Crée les fichiers `.env` manquants à partir de leurs modèles et les fait pointer vers `localhost`.
3. Démarre PostgreSQL dans Docker, attend son **healthcheck** (une simple vérification TCP réussit avant que PostgreSQL ne soit prêt), puis applique les migrations avec `bun db:migrate` (drizzle-kit, sur `.env.development`).
4. Interrompt l'exécution si le port 8080 ou 8787 est déjà utilisé, arrête la stack Docker (les conteneurs et les données sont conservés — les deux modes ne doivent pas servir en même temps), puis ouvre le backend et le frontend dans des fenêtres de terminal avec rechargement à chaud (hot reload). Si aucune fenêtre ne peut être ouverte, les deux services s'exécutent dans le terminal actuel.

## Ce qu'il fait — production

Les étapes 1 et 2 sont identiques, puis l'étape 3 diffère sur deux points : il **ne démarre pas le conteneur PostgreSQL local** (`docker-compose.dev.yml` appartient uniquement au mode local) et migre avec `bun db:deploy`, qui lit `app/backend/.env` et cible la base de données de déploiement, tandis que le mode local exécute `bun db:migrate` sur `.env.development`. Les deux enregistrent leur travail dans `drizzle.journal`, mais chacun dans sa propre base de données — ainsi, une base de données n'est migrée qu'avec le fichier `.env` de son propre mode.

Ensuite :

4. `bun run build` pour le frontend, puis **vérifie que le bundle contient réellement** `https://<API_DOMAINE>/` et interrompt l'exécution si ce n'est pas le cas — un bundle localhost ne doit jamais être publié. Ensuite, purge `app/caddy/site/dist` **sur l'hôte** et y copie le build : `docker cp` créerait des fichiers appartenant à root que le conteneur (`cap_drop: ALL`) ne pourrait plus jamais supprimer.
5. `docker compose config --quiet`, puis `docker compose up -d --build`.

Relancez la même commande pour redéployer : chaque vérification s'interrompt **avant** que les conteneurs ne soient reconstruits, de sorte qu'une exécution échouée laisse la stack en cours d'exécution intacte.

## Comment les pièces s'emboîtent

```
NuxiPro_CLI.sh            le seul point d'entrée : analyse des arguments, menu, vérification
└── scripts/setup.sh      configuration système (propres traps, propres invites), exécuté via exec
```

- `--setup` et l'entrée de menu `3` font tous deux un `exec` vers `scripts/setup.sh` (`run_setup()` est le seul endroit qui le fait), de sorte que la vérification du lanceur est ignorée — un outil manquant est exactement ce que ce mode corrige — et rien de ce qui suit (fichiers `.env`, base de données, conteneurs) n'est jamais atteint depuis l'entrée setup.
- Si `scripts/setup.sh` est manquant, le lanceur le signale et suggère de le restaurer, au lieu d'échouer plus tard.

## Sécurité

- Les prérequis sont vérifiés en lecture seule, après le menu et avant que quoi que ce soit ne s'exécute : un outil manquant quitte immédiatement avec son lien de téléchargement et renvoie vers **System setup**, au lieu d'échouer à mi-parcours.
- Le menu nécessite un véritable terminal : une entrée redirigée (piped) ou CI sans drapeau quitte avec le code 2 au lieu de deviner un mode.
- Les options inconnues sont rejetées ; `--local` et `--prod` sont mutuellement exclusifs, et `--setup` entre en conflit avec les deux.
- `--setup` transmet chaque argument à un script isolé qui télécharge puis exécute les installateurs (Bun, la clé GPG de Docker) ; son seul `curl | bash` est l'installateur nvm ([`setup.md`](./setup.md)). Il demande une confirmation avant sudo et n'écrit que ce que le plan a annoncé.
- Les modèles sont vérifiés avant `cp`, afin qu'un fichier manquant génère une erreur claire au lieu d'un fichier `.env` à moitié écrit.
- `POSTGRES_PORT` et `PORT` doivent être des entiers ; `APP_DOMAINE` et `API_DOMAINE` doivent être des noms d'hôtes avant d'atteindre le Caddyfile.
- `rm -rf` n'est autorisé que sur un chemin à l'intérieur du dépôt cloné.
- Le fichier Compose est validé avant `up`.
- Les messages d'erreur affichent **uniquement un numéro de ligne**, jamais la commande en échec : cette commande peut contenir `POSTGRES_PASSWORD`.
- Le terminal est restauré et les processus d'arrière-plan sont tués à chaque sortie, y compris `Ctrl+C`.
- Les fichiers `.env` sont écrits avec le mode `600`.
- Il n'exécute jamais `--remove-orphans` et ne supprime jamais de volume : la base de données de développement (`nuxipro-postgres`) est définie dans un autre fichier Compose du même projet et serait supprimée par ce drapeau.

## Souveraineté

| Lit | Écrit | Ne touche jamais à |
| --- | --- | --- |
| Les fichiers `.env` dont il a besoin, `docker-compose*.yml` | Un `.env` uniquement lorsqu'il est manquant (depuis le modèle suivi) ; les clés d'URL qui doivent correspondre aux domaines Caddy ; `BETTER_AUTH_SECRET` une fois, si vide ; `app/caddy/site/dist` | Votre historique git — il ne commit rien ; les valeurs déjà présentes dans un `.env` qu'il n'a pas créé, sauf les clés d'URL ci-dessus ; les volumes de données ; le contenu de votre base de données (migrations uniquement) |

Le mode setup a son propre périmètre décrit dans [`setup.md`](./setup.md) : paquets, au plus un trousseau (keyring) + une liste dans `/etc/apt` (le dépôt officiel de Docker, uniquement si Docker est manquant), le service docker, une appartenance de groupe, `~/.nvm` et `~/.bun` — rien d'autre.

Il ne contacte aucun serveur tiers de télémétrie : `bun.sh` n'est contacté que pour installer Bun lorsqu'il est manquant, puis le registre de paquets pour `bun install` et Docker pour les images.

## Codes de sortie

| Code | Signification |
| --- | --- |
| 0 | succès, `--help`, `--dry-run`, ou `q`/`Échap` dans le menu |
| 1 | une vérification a échoué ; le script s'est arrêté (ou conflit d'options / option inconnue) |
| 2 | aucun terminal attaché et aucun drapeau fourni |
| 130 | `Ctrl+C` — rien n'a été fait |

Le mode setup utilise le même tableau, sauf pour « aucun terminal pour confirmer » (relancer avec `--yes`), qui quitte avec le code 1 ([`setup.md`](./setup.md)).

Voir aussi : [`setup.md`](./setup.md) pour le script de configuration système, [`env-files.md`](./env-files.md) pour les fichiers `.env`, [`deployment.md`](./deployment.md) pour la topologie de production.
