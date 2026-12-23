---
title: "Configuration système — `scripts/setup.sh`"
description: "Installe les outils système dont NuxiPro a besoin. C'est le fichier derrière ./NuxiPro_CLI.sh --setup et derrière l'entrée System setup du menu du lanceur : NuxiPro_CLI.sh…"
---

Installe les outils système dont NuxiPro a besoin. C'est le fichier derrière `./NuxiPro_CLI.sh --setup` et derrière l'entrée **System setup** du menu du lanceur : `NuxiPro_CLI.sh` reste le seul point d'entrée, ce fichier n'est jamais exécuté directement par l'utilisateur, et tous les scripts auxiliaires se trouvent dans `scripts/`.

Le fichier est volontairement simple (KISS) : vérifier, planifier, confirmer, installer, vérifier — rien d'autre. Pour savoir comment le lanceur l'appelle (drapeaux, menu, vérification), voir [`NuxiPro_CLI.md`](./NuxiPro_CLI.md). Ce fichier est la référence de maintenance de l'installateur lui-même.

## Utilisation

```bash
./NuxiPro_CLI.sh --setup               planifier, confirmer, installer
./NuxiPro_CLI.sh --setup --dry-run     afficher le plan, ne rien modifier
./NuxiPro_CLI.sh --setup --yes         ignorer la confirmation (sudo toujours demandé)
./NuxiPro_CLI.sh --setup --help        aide d'utilisation de ce mode, quitte avec 0
```

Chaque argument après `--setup` est transmis, dans n'importe quel ordre (`--dry-run --setup` fonctionne aussi) ; `--setup` lui-même est accepté silencieusement, et `--setup` entre en conflit avec `--local`/`--prod` dans le lanceur. Toute autre option quitte avec le code 1.

## Ce qu'il installe, et pourquoi

Tout ce qui doit être installé est déclaré à **deux endroits adjacents** en haut de `scripts/setup.sh` : le tableau `TOOLS` (une ligne par outil) et `DOCKER_PKGS` (les paquets Docker). Rien d'autre ne nomme de paquet.

| Outil | Pourquoi l'instance de production en a besoin |
| --- | --- |
| `docker` + plugin Compose v2 | exécute les conteneurs backend et Caddy |
| démon `docker` en cours d'exécution | les conteneurs ci-dessus doivent fonctionner |
| `node` (doit satisfaire `engines.node`) | Vite+ compile le frontend |
| `bun` | dépendances, scripts, migrations de base de données |
| `openssl` | génère `BETTER_AUTH_SECRET` |
| `curl` | télécharge les installateurs Bun et nvm lorsqu'ils sont manquants |
| `unzip` | **indispensable pour Bun** : l'installateur officiel de Bun extrait le binaire Bun avec `unzip` — sans lui, `install_bun` échoue |

`git` n'est **pas** un outil de configuration : le clonage du dépôt est supposé déjà effectué.

### Docker

Docker provient uniquement du **dépôt apt officiel de Docker**, sur **Debian uniquement** ([docs.docker.com/engine/install](https://docs.docker.com/engine/install/)) : `docker-ce docker-ce-cli containerd.io docker-compose-plugin`, après suppression des paquets conflictuels de la distribution (`docker.io`, `docker-compose-v2`, …) s'il y en a, et en réutilisant un fichier `/etc/apt/sources.list.d/docker.sources` existant tel quel. La paire `docker.io`/`docker-compose-v2` de la distribution n'est jamais installée, et `docker-buildx-plugin` est volontairement ignoré — ce projet n'exécute jamais `docker buildx`. Un Docker qui fonctionne déjà n'est pas touché : les lignes Docker du plan n'apparaissent que lorsque `docker` ou `docker compose` échoue à sa vérification.

Le plan liste les étapes Docker dans cet ordre : ajouter le dépôt (clé GPG + `docker.sources`, uniquement s'il est manquant) → supprimer les paquets conflictuels qui sont réellement installés → `apt-get update` → installer `DOCKER_PKGS` → nettoyer le cache apt → démarrer le démon et ajouter l'utilisateur au groupe `docker`. L'exécution effectue le même travail mais supprime les paquets conflictuels **en premier**, et `add_docker_repo()` installe également `ca-certificates`/`curl` — si vous modifiez un côté, gardez l'autre synchronisé : le plan est le contrat présenté à l'utilisateur.

La vérification Node.js se trouve dans une seule fonction, `node_ok()` : une unique expression `node -e` acceptant les versions majeures `22` (mineure ≥ 18), `24` (mineure ≥ 11) et `≥ 26` — c'est-à-dire `^22.18.0 || ^24.11.0 || >=26.0.0`. Contrairement à l'ancienne version, la plage n'est **plus** lue depuis `app/web-frontend/package.json` : lorsque `engines.node` change, `node_ok()` **et** la vérification du lanceur dans `NuxiPro_CLI.sh` doivent être mises à jour manuellement (voir Notes de maintenance).

## Le déroulement

| Étape | Fonctions | Écrit quelque chose ? |
| --- | --- | --- |
| 1. Vérification | `parse_args`, la sonde `apt-get`, `check_tools` | non — lecture seule |
| 2. Plan | `build_plan` (actions numérotées) + `print_status` (tableau des outils) | non — lecture seule ; `--dry-run` s'arrête ici |
| 3. Consentement | `confirm`, puis `sudo -v` uniquement si `NEED_ROOT=1` | non — sudo intervient **après** l'acceptation du plan |
| 4. Installation + vérification | `install_apt_packages`, `install_docker_engine` (`require_debian`, `add_docker_repo`), `install_node_nvm`, `install_bun`, `ensure_docker`, puis à nouveau `check_tools` + `print_status` | oui — voir le tableau de souveraineté ci-dessous |

`NEED_ROOT` n'est défini que lorsqu'un outil **système** est manquant ou que le démon Docker n'est pas accessible : un Bun manquant seul ne demande jamais sudo (il s'installe dans `~/.bun`, espace utilisateur).

Tout à la fin, si l'utilisateur vient d'être ajouté au groupe `docker`, le script propose un shell interactif `newgrp docker` afin que l'appartenance s'applique sans reconnexion (refuser ne change rien).

## Gestionnaires de paquets

| GP | Comportement |
| --- | --- |
| `apt-get` (Debian) | **le seul chemin automatisé** : `apt-get update`, puis `apt-get install -y --no-install-recommends` avec `DEBIAN_FRONTEND=noninteractive` ; paquets de distribution `curl`, `openssl`, `unzip` — et, uniquement lorsque Docker est manquant, le dépôt officiel de Docker (clé + `docker.sources`) puis `docker-ce docker-ce-cli containerd.io docker-compose-plugin` |
| `pacman` (Arch) | **pas encore automatisé** — `NuxiPro_CLI.sh` le mentionne dans son message de vérification et quitte avec le code 1 ; `scripts/setup.sh` lui-même teste uniquement `command -v apt-get` et s'arrête avec *"only Debian (apt-get) is supported by this script"* |
| tout autre (`dnf`, `zypper`, `apk`, aucun) | **jamais touché** : il s'arrête juste après l'analyse des arguments avec *"only Debian (apt-get) is supported by this script"* — pas de tableau, pas de plan, pas d'installation |

La détection est une simple sonde `command -v apt-get` dans `main()`. Aucun fichier de distribution n'est lu pour choisir un gestionnaire de paquets ; `/etc/os-release` est lu uniquement par `require_debian()`/`add_docker_repo()`, et uniquement lorsqu'une installation Docker est réellement planifiée.

### Node.js via nvm (`install_node_nvm`)

1. `node_ok()` réussit déjà → rien à faire.
2. Sinon, télécharge l'installateur officiel nvm depuis un **tag épinglé** (`NVM_VERSION`, actuellement `v0.40.6`) et l'exécute ; nvm s'installe dans `~/.nvm`.
3. `nvm install ${NODE_MAJOR}`, `nvm alias default`, `nvm use`, puis revérifie avec `node_ok()` ; si cela échoue encore, quitte avec le code 1.

`NODE_MAJOR` vaut par défaut **24** (afin que les vérifications `engines.node` réussissent même lorsque le Node de la distribution est trop ancien) et peut être surchargé via l'environnement (`NODE_MAJOR=22 ./NuxiPro_CLI.sh --setup`).

## Modèle de sécurité

- Les installateurs ne sont jamais exécutés directement depuis le réseau, à une exception près :
  - l'installateur Bun est téléchargé dans un fichier temporaire, son sha256 est affiché, et ce n'est qu'ensuite qu'il est exécuté avec `bash` à partir de ce fichier ;
  - la clé GPG de Docker est téléchargée dans un fichier temporaire, doit commencer comme une clé publique PGP au format ASCII-armored, et n'atteint qu'ensuite `/etc/apt/keyrings` ;
  - **exception** : l'installateur nvm est redirigé (piped) vers `bash` depuis son tag épinglé (`curl -fsSL …/${NVM_VERSION}/install.sh | bash`) — le seul `curl | bash` restant dans le fichier.
- `sudo -v` ne s'exécute qu'après confirmation du plan (ou avec `--yes`) et uniquement lorsque `NEED_ROOT=1`.
- Les erreurs affichent uniquement un message, jamais une ligne de commande (elle pourrait contenir un mot de passe).
- `Ctrl+C` quitte avec le code 130 : `Nothing was done.` avant le début de l'installation, « relancez `--setup`, chaque étape est idempotente » après.
- Le trap `EXIT` ne supprime qu'un seul chemin : son propre répertoire `mktemp -d` (mode 700). Le seul autre `rm -rf` du fichier est le nettoyage du cache apt (`/var/lib/apt/lists/*`, exécuté en tant que root après une installation apt).

## Ce qu'il écrit — souveraineté

| Lit | Écrit | Ne touche jamais à |
| --- | --- | --- |
| sondes `command -v`, `/etc/os-release` (Debian uniquement), index de paquets, le réseau (dépôt officiel Docker, raw.githubusercontent.com pour nvm, bun.sh) | paquets ; lorsque Docker est manquant : un trousseau (keyring) + `/etc/apt/sources.list.d/docker.sources` ; le service `docker` ; une appartenance de groupe (`docker`) ; `~/.nvm` + Node ; `~/.bun` | vos fichiers `.env`, historique git, conteneurs, bases de données, tout ce qui se trouve en dehors des chemins ci-dessus |

## Codes de sortie

| Code | Signification |
| --- | --- |
| 0 | succès, `--help`, `--dry-run`, ou rien à faire |
| 1 | une option inconnue, un échec de vérification/installation, aucun terminal pour confirmer (relancez avec `--yes`), ou l'hôte n'est pas Debian |
| 130 | `Ctrl+C` ou confirmation refusée — rien n'a été fait (exception : pendant l'offre finale `newgrp docker`, `Ctrl+C` quitte avec 0) |

## Notes de maintenance

- Le fichier est **sourceable** : `main` ne s'exécute que lorsque `BASH_SOURCE[0] = $0`. Pour le tester, faites `source scripts/setup.sh` et appelez directement les fonctions (`node_ok`, `build_plan`, `check_tools`, …) sans rien exécuter ; surchargez `have()` / `daemon_ok()` pour simuler un hôte.
- Ajouter un outil : une ligne dans `TOOLS` (le tableau de statut le prend en compte automatiquement). Un nouveau **type d'installateur** nécessite également sa branche `check_tools` (définit `NEED_ROOT`), sa ligne `build_plan` et son cas dans `install_missing_tools` — puis l'étape de vérification le prend automatiquement en compte via `check_tools`. Le plan et l'exécution doivent rester synchronisés : chaque ligne du plan décrit exactement la commande que la fonction `install_*` exécutera.
- Ajouter un paquet Docker : `DOCKER_PKGS` uniquement (et `DOCKER_CONFLICT_PKGS` si un paquet de distribution entre en conflit avec lui).
- **Dérive de `engines.node`** : `node_ok()` et la vérification dans `NuxiPro_CLI.sh` codent tous deux la plage en dur. Modifier `app/web-frontend/package.json` nécessite de mettre à jour les deux expressions (elles doivent rester identiques).
- Gardez-le KISS : la structure vérifier → planifier → confirmer → installer → vérifier est ce qui rend ce fichier facile à relire. Les nouvelles exigences doivent s'intégrer à cette structure plutôt que d'ajouter des phases.
- Chaque étape est idempotente : relancer `--setup` après un échec reprend là où il s'est arrêté (vérifications avant chaque installation, appartenance au groupe docker testée avant `usermod`, un fichier Docker `docker.sources` existant réutilisé tel quel, `install_docker_engine` exécuté au plus une fois par exécution).

Voir aussi : [`NuxiPro_CLI.md`](./NuxiPro_CLI.md) — le lanceur, son menu et sa vérification des prérequis.
