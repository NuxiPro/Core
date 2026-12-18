# NOTES — suivi quotidien

Journal de travail du projet. **Une section par jour**, la plus récente en haut,
séparée par `---`. Chaque section suit le même squelette :

```
### Objectif            — ce qu'on voulait obtenir
### Fait                — ce qui a été accompli
### Fichiers            — ce qui a bougé
### Tests               — comment on sait que ça marche
### Décisions           — le pourquoi (à lire avant de toucher au sujet)
### Ouvert              — ce qui reste à faire
### À ne pas reproduire — pièges connus, garde-fous
```

> Ne jamais commettre sans autorisation explicite.
> Ne jamais afficher de secret / mot de passe dans ce fichier.

---

## 18 décembre 2026 — vendredi

### Objectif

Réécrire l'installateur d'outils `scripts/setup.sh` en version KISS (≈1170 →
129 lignes), le restreindre à **apt aujourd'hui, pacman plus tard**, puis
remettre le `README.md` racine et `app/global-doc/` en cohérence avec le
nouveau script — sans changer une seule phrase écrite par l'utilisateur.

### Fait

**1. `scripts/setup.sh` réécrit de zéro — 129 lignes**

L'ancien fichier (~1170 lignes) devient un script à cinq temps
(check → plan → confirm → install → verify), rien d'autre :

- Flags : `--setup` accepté silencieusement (le lanceur le transmet),
  `--dry-run`, `--yes`, `-h/--help` ; option inconnue → exit 1.
- Codes : 0 (succès / `--dry-run` / `--help`), 1 (échec, PM non automatisé,
  **pas de terminal pour confirmer** — « rerun with `--yes` »), 130
  (Ctrl+C / refus). **L'exit 2 a disparu.**
- Outils vérifiés : docker + compose v2 + daemon qui tourne, `node`
  (`engines.node`), `bun` (`~/.bun`, jamais de sudo), `openssl`, `curl`.
  **`git` n'est pas un outil de setup.**
- `sudo` uniquement après la confirmation et seulement si `NEED_ROOT=1` : un
  `bun` manquant seul ne demande **jamais** de sudo (il va dans `~/.bun`).
- apt : `--no-install-recommends` + `DEBIAN_FRONTEND=noninteractive`.
- `rm -rf` limité au propre `mktemp -d` du script (trap EXIT) — c'est le seul
  `rm -rf` du fichier.
- Fin : tableau de résumé + étapes suivantes (`./NuxiPro_CLI.sh` /
  `./NuxiPro_CLI.sh --prod`).
- Anglais uniquement, `set -euo pipefail`.

**2. apt aujourd'hui, pacman plus tard**

- `build_plan` ne connaît plus que `docker.io` / `docker-compose-v2` ;
  `install_pacman()` supprimé.
- Détection : `apt-get` d'abord, `pacman` **uniquement pour se nommer dans le
  message d'erreur**, sinon `PM` vide. Aucun fichier de distribution lu.
- PM non automatisé → tableau des outils manquants + « install these missing
  tools by hand, then rerun `--setup` » + exit 1. Ce qui n'est pas apt n'est
  **jamais** touché.

**3. Parser semver maison supprimé → une seule expression `node -e`**

`node_ok()` est un unique `node -e` acceptant `22.18+`, `24.11+`, `>=26` — le
miroir exact du gate de `NuxiPro_CLI.sh` et de `engines.node`. La plage n'est
plus parsée depuis `package.json` : elle se **synchronise à la main** (voir
Ouvert).

**4. Correction NodeSource : le paquet s'appelle `nodejs`, pas `node`**

`NODE_MAJOR="${NODE_MAJOR:-22}"` surchargeable par l'environnement ; la
boucle de sondage réseau a été supprimée.

**5. Sécurité conservée**

Aucun `curl | bash` : l'installeur de Bun est téléchargé en temp, son sha256
affiché, puis exécuté ; la clé NodeSource doit parser (`gpg --show-keys`) et
est dearmorée dans `/etc/apt/keyrings/`. Les erreurs n'impriment jamais une
ligne de commande (risque de mot de passe). Le fichier est **sourceable**
(`main` gardé) pour les tests unitaires.

**6. `README.md` racine refondu — phrases de l'utilisateur intactes**

Nouvelle structure : `Requirements` (puces), le menu (3 entrées), section
`--setup` (4 flags) et le bloc demandé :

> **For now, this automatic installation is only for Debian.** On any other
> system (including Arch — pacman comes later), the launcher reports exactly
> which tools are missing …

+ une section `Documentation` vers `app/global-doc/`. Conservés **mot pour
mot** : *Why I Built NuxiPro*, les puces du menu, *Stuck? Terminals…*,
*Local dev runs backend…*, *Manual setup*, l'arborescence, *Tests*,
*Security & Privacy* (bullets + bloc de report), *Contributing*, *License*,
la signature.

**7. Doc alignée sur le nouveau script**

- `app/global-doc/infra/setup.md` (**nouveau**) : usage, outils + pourquoi,
  flux en 5 temps, table des PM (apt = seul chemin automatisé, pacman = « not
  automated yet »), section Node apt (candidate distro → NodeSource →
  `nodejs` → revérification), modèle de sécurité, table de souveraineté,
  codes 0/1/130, notes de maintenance (~130 lignes, dérives `engines.node`).
- `NuxiPro_CLI.md` : détection = PM seulement, « one keyring + one list in
  `/etc/apt` », plus de code 2 en mode setup, « pacman comes later ».
- `global-doc/README.md` : index des deux fichiers mis à jour.

**8. `NuxiPro_CLI.sh` : deux corrections repérées en relisant**

- **Message du gate** (lignes 334-336) : disait encore « Debian/Ubuntu **and
  Arch** are automated » → maintenant « Debian/Ubuntu only for now, pacman
  comes later », cohérent avec `setup.sh` et le README.
- **`curl | bash` remplacé** pour l'installation de repli de Bun (ligne 412) :
  même méthode que `install_bun()` — fichier temp, sha256 affiché, exécution,
  `rm -f` dans tous les cas (y compris échec). Portabilité `sha256sum` /
  `shasum -a 256` pour macOS. Le lanceur reste donc sans aucun pipe vers bash.

**9. Le gate dit ce qu'il a, ce qui manque, et les deux voies**

Toujours le même comportement (menu d'abord, exit 1, rien d'écrit) — seuls les
messages changent, aucune logique :

- outil manquant → ligne `Present: docker node curl` (ce qui est là) puis
  `Automated: ./NuxiPro_CLI.sh --setup …` et `Manual: install the missing
  tools above from their links…` : le lanceur indique **lui-même** les deux
  façons de corriger, sans passer par le menu.
- daemon Docker inaccessible et Node.js trop vieux → pointerage explicite sur
  `./NuxiPro_CLI.sh --setup` (« 'System setup' in the menu »).

### Fichiers

```
 M README.md                             refonte : Requirements, menu, --setup, note Debian, Documentation
 M app/global-doc/README.md              index setup.md / NuxiPro_CLI.md
 M app/global-doc/infra/NuxiPro_CLI.md   détection PM, /etc/apt, codes du mode setup
 ?? app/global-doc/infra/setup.md        nouveau : référence de maintenance de l'installateur
 ?? scripts/setup.sh                     réécrit de zéro — 129 lignes
 M NuxiPro_CLI.sh                        message du gate corrigé + Bun installé en fichier temp (plus de curl | bash)
```

### Tests

| Test | Résultat |
|---|---|
| `bash -n scripts/setup.sh` + `bash -n NuxiPro_CLI.sh` | OK |
| `--setup --help` | exit 0, mentionne « apt (Debian/Ubuntu) — pacman comes later » |
| `--setup --bogus` | exit 1, `unknown option (supported: --dry-run, --yes, --help)` |
| `--setup --local` (conflit) | exit 1, `--setup cannot be combined with --local` |
| `--setup --dry-run` (tout est installé) | exit 0, « Everything is already installed » |
| `--setup --yes --dry-run` (ordre des flags) | exit 0 |
| hôte Arch simulé (pacman présent, outils manquants) | exit 1, « 'pacman' is not automated yet — apt only for now, pacman comes later » + `docker node openssl curl` |
| PATH sans aucun PM | exit 1, « 'none detected' » + la même liste |
| plan apt simulé (docker/openssl/node manquants) | 4 actions : `update`, `install … openssl docker.io`, NodeSource `node_22.x`, `systemctl enable` |
| plage `node_ok` : 9 versions (22.17.9, 22.18.0, 24.10.0, 24.11.0, 26.0.0, 18.19.1, 23.0.0, 25.1.0, 26.15.0) | **9/9** |
| menu `3` + `Enter` (pty) | exit 0 |
| gate avec `openssl` absent (PATH restreint) | exit 1 + `Present: docker node curl` + Automated (`--setup`) / Manual |
| gate : node fictif `v20.19.0` | exit 1 + « Run ./NuxiPro_CLI.sh --setup ('System setup' in the menu) » |
| téléchargement `https://bun.sh/install` en temp | OK — sha256 `04882bf4…`, exécution séparée (pas de pipe) |
| `--help` / `--setup --dry-run` après les 2 corrections | 0 / 0 |
| taille finale de `setup.sh` | **129 lignes** |

### Décisions

**a) apt aujourd'hui, pacman plus tard — choix explicite**

Le périmètre automatisé est Debian/Ubuntu. Sur Arch, le script sort en 1 avec
la liste des manquants et des instructions manuelles. `pacman` reste détecté
**uniquement** pour que l'erreur dise « 'pacman' » au lieu de « 'none
detected' » — le plan et l'install ne s'exécutent que si `PM=apt-get`.

**b) Une seule expression pour la version de node**

Un parser semver maison, c'est ~40 lignes et un risque de divergence
silencieuse. `node -e` avec la logique exacte du gate : la contrepartie est
que le changement d'`engines.node` se fait à **trois** endroits —
`app/web-frontend/package.json`, `node_ok()`, gate de `NuxiPro_CLI.sh` — et
qu'aucun test ne les compare.

**c) Plan et exécution doivent rester en miroir**

Chaque ligne du plan décrit **exactement** la commande que la fonction
d'install exécutera. D'où les cinq endroits à toucher ensemble pour un outil
(header + `usage()`, `check_tools`, ligne `print_status`, `build_plan`,
`install_*`) — documenté dans `setup.md`.

**d) git hors du setup**

Le clone est supposé déjà fait. Installer git depuis le script serait faux
(l'utilisateur a cloné avec autre chose) et sortirait du périmètre « outils
indispensables au projet ».

**e) Exit 2 supprimé**

« Pas de terminal pour confirmer » → exit 1 avec « rerun with `--yes` ». Un
seul code d'échec, comme pour les autres erreurs.

**f) README : tout réécrire sans toucher aux phrases**

Le technique (structure, Requirements, flags, liens) est réécrit de fond en
comble ; les phrases de l'utilisateur sont reprises **mot pour mot**, y
compris les puces de menu et *Security & Privacy*.

### Ouvert

- [ ] **pacman (Arch)** : automatisation reportée — même shape à prévoir
      (`build_plan` + `install_pacman`), quand on voudra.
- [ ] **Dérive `engines.node`** : `package.json`, `node_ok()` et le gate de
      `NuxiPro_CLI.sh` se synchronisent **à la main** — ajouter un test qui
      compare les trois.
- [ ] **Vérifier sur une vraie machine Debian/Ubuntu** : les chemins apt n'ont
      été **simulés** que (détection, plans), jamais exécutés pour de vrai.
- [ ] **Rien n'est commité** — en attente d'autorisation explicite.
- [ ] **Vérifier à l'œil** la sidebar mobile : elle doit *glisser* à l'entrée
      et à la sortie, puis apparaître instantanément avec « réduire les
      animations » activé.
- [ ] **Étape 7 du script** : les terminaux dev (`:8080` + `:8787`) s'ouvrent
      **en plus** de la stack Docker → deux frontends, deux backends. À décider.
- [ ] **`trustedProxies` en prod** : la valeur lue par Caddy est l'IP de *son*
      pair. Derrière un port publié Docker, ce pair peut être la passerelle du
      bridge pour **tous** les clients → rate-limit en **bucket global**. À
      constater une fois en production.
- [ ] `file:///` : erreur Firefox signalée le 14, **jamais reproduite**, fermée
      pour l'instant. À rouvrir si elle réapparaît.

### À ne pas reproduire

- Ne jamais lancer `scripts/setup.sh` directement : toujours
  `./NuxiPro_CLI.sh --setup` — le lanceur est le seul point d'entrée.
- Ne jamais écrire `curl | bash` dans le setup : toujours un fichier temp
  vérifié (sha256 pour Bun, `gpg --show-keys` pour NodeSource) **avant**
  exécution.
- Ne jamais `rm -rf` hors du `mktemp -d` propre au script.
- Ne jamais re-parser `engines.node` avec du code maison : une seule
  expression `node -e`, à garder identique au gate.
- Ne jamais changer une phrase de l'utilisateur dans `README.md`.
- `nuxipro-postgres` est le service `db` de `docker-compose.dev.yml` (nom
  forcé). Le warning « orphan containers » est **normal**. **Ne jamais** passer
  `--remove-orphans` : ça supprimerait la base de dev.
- Ne jamais installer `certutil` (le warning `failed to install root
  certificate` est connu et délibérément laissé tel quel).
- Ne jamais toucher à `minLevel: "ERROR"` du logger backend.
- Ne jamais coder en dur une liste de classes dans `global.css` pour gérer le
  reduced-motion : elle devient fausse au premier changement de durée. Utiliser
  `motion-safe:` à la source.
- Ne jamais animer `transform` là où les utilitaires Tailwind écrivent
  `translate` : les deux propriétés se composent.

---

## 15 décembre 2026 — mardi

### Objectif

Poursuivre le durcissement du lanceur `NuxiPro_CLI.sh` (prérequis avant le
menu, directive filtrée par mode, migrations par mode), tenir
`app/global-doc/` aligné sur le code, et corriger les deux problèmes
d'animation relevés au passage.

### Fait

**1. Gate de prérequis déplacé avant le menu**

Lecture seule, ~0,16 s, n'écrit rien au disque :

- `docker` (+ `docker info`), `node` (+ version), `openssl` : toujours.
- `curl` : **seulement si `bun` manque** — il n'existe que pour le télécharger.
- `bun` : non bloquant, installé à l'étape 1, donc **après** le choix.

Un outil absent fait sortir avec son lien de téléchargement **avant** le menu,
en ne nommant que ce qui manque.

**2. Menu au clavier uniquement**

`↑`/`↓` ou `1`/`2` + `Enter` ; `j`/`k` retirés. `Ctrl+C`, `q` et `Esc` rendent
`Nothing was done.` — aucun conteneur, aucun `.env` et aucune base touchés
avant un choix. `--stack` remplacé par `--prod`. Sans terminal et sans flag →
exit 2.

**3. Directive filtrée par mode**

| Mode | Fichiers listés |
|---|---|
| local | `app/backend/.env.development`, `app/web-frontend/.env.development` |
| prod | `app/caddy/.env`, `app/backend/.env`, `app/web-frontend/.env`, `app/backend/cert/ca.pem` |

Le titre, la phrase « Everything else is done by the script. » et le lien
`env-files.md` sont **identiques** dans les deux modes.

**4. Migrations par mode — régression corrigée**

L'étape était devenue inconditionnelle : un `--prod` aurait migré la **base
locale** au lieu de la base de déploiement.

```bash
if [ "$STACK" -eq 1 ]; then
  bun db:deploy   # prod  → app/backend/.env
else
  bun db:migrate  # local → app/backend/.env.development
fi
```

**5. `app/global-doc/infrastructure.md` créé** (162 lignes) : runtimes,
workspace, backend, frontend, les deux bases et leurs outils de migration,
les conteneurs avec leurs digests, Caddy, oauth2-proxy, durcissement,
réseaux, CI Forgejo, observabilité. Indexé dans `global-doc/README.md`.

**6. `oauth2-proxy` marqué temporaire** dans `deployment.md` (ligne de
topologie, règle « three containers », étape 6, `ps -a`, tableau des logs) et
dans `infrastructure.md`.

**7. Doc migrations corrigée** — voir Décisions c).

**8. Correction onboarding n°5** — voir Décisions f).

**9. Animation d'entree de la sheet** — voir Décisions d), e), g).

**10. Test de bout en bout `--prod`** — exit 0, voir Tests.

### Fichiers

```
 M NuxiPro_CLI.sh                        gate avant le menu, migrations par mode
 M README.md                             Requirements + db:migrate en setup manuel
 M app/backend/package.json              db:migrate épinglé à .env.development
 M app/global-doc/README.md              index + infrastructure.md
 M app/global-doc/deployment.md          oauth2-proxy temporaire, gate, 3 conteneurs
 M app/global-doc/backend/README.md
 M app/web-frontend/global.css           +4 keyframes slideIn*, −9 lignes de liste morte
 M app/web-frontend/src/routes/_dashboard.tsx                    motion-safe:
 M app/web-frontend/src/features/onboarding/OnboardingWizard.tsx  motion-safe: ×2
 M app/web-frontend/src/features/archive/ArchiveTaskDialog.tsx    motion-safe:
 M app/web-frontend/src/layout/components/ui/sheet.tsx            SHEET_ENTER par côté
 ?? app/global-doc/NuxiPro_CLI.md        nouveau
 ?? app/global-doc/env-files.md          nouveau
 ?? app/global-doc/infrastructure.md     nouveau
```

Déjà en attente avant la session (travail de l'utilisateur, non commité) :
`.dockerignore`, `.gitignore`, le renommage `open_NuxiPro_dev.sh →
NuxiPro_CLI.sh`, `TODO.md`, `app/caddy/conf/Caddyfile`, `docker-compose.yml`.

### Tests

| Test | Résultat |
|---|---|
| `bash -n NuxiPro_CLI.sh` | OK |
| gate : tous les outils présents | `Tools OK` avant le menu |
| gate : `docker` absent | erreur + lien, exit 1, **avant** le menu |
| gate : `bun` absent, `curl` présent | `Tools OK` — `curl` non requis |
| gate : `bun` **et** `curl` absents | `missing required tool(s): curl` |
| gate : daemon injoignable | `Docker is not running…`, exit 1 |
| `--help` | aucun gate, exit 0 |
| sans terminal / `Ctrl+C` | exit 2 / exit 130 |
| option inconnue `--stack` | `unknown option`, exit 1 |
| run local complet | `[1/4]` → `[4/4]`, `bun db:migrate` exécuté |
| **`--prod` de bout en bout** | **exit 0** — gate, directive prod, `bun db:deploy`, build, publication, 3 conteneurs Up |
| Aiven `drizzle.journal` avant/après le test | 3 lignes → 3 lignes, hashes identiques (0 migration en attente) |
| `https://app.dev.localhost/` | `302 → /oauth2/sign_in` → `200` |
| `https://api.dev.localhost/api/v1/` | `404` avec en-têtes Hono = backend joignable |
| liens `](./….md)` dans `global-doc/` | 5/5 OK |
| domaine de prod réel cité | aucun (que `app.example.com` / `api.example.com`) |
| `typecheck` + `build` frontend | OK |
| biome | 0 nouvelle erreur (`global.css` : 7 avant, 7 après) |
| git | **rien commité** (dernier commit `cb22394`) |

### Décisions

**a) `command -v a b` écarté**

bash renvoie **0 dès qu'au moins un argument est trouvé** :

```
$ command -v outil_absent node   → /usr/bin/node   exit 0   ← absent, pourtant 0
$ command -v node outil_absent   → /usr/bin/node   exit 0
$ command -v a b (les 2 absents) →                 exit 1
```

Le gate ne se serait jamais déclenché, et n'aurait jamais dit *lequel* manque.
D'où la boucle sur un seul outil à la fois — 3 appels coûtent 0,002 s.

**b) Le gate ne touche jamais au disque**

`bun` n'y figure pas : il est installé à l'étape 1, **après** le choix. Le gate
reste strictement en lecture seule, y compris `docker info`.

**c) Deux outils, une seule table de journal**

`deploy/migrate-db.ts` force `migrationsTable: "journal"` et
`migrationsSchema: "drizzle"` → **`drizzle.journal`**, exactement comme
drizzle-kit. L'ancien document disait `drizzle.__drizzle_migrations` : **faux**,
corrigé dans `infrastructure.md` et `NuxiPro_CLI.md`.

La séparation vient de la **base**, pas de la table. Preuve : Aiven `defaultdb`
et le conteneur local portent les **mêmes 3 hashes** que les 3 fichiers de
`drizzle/`.

**d) Les keyframes de la sheet animent `translate`, pas `transform`**

Tailwind v4 écrit la propriété CSS **`translate`** :

```
.-translate-x-full { --tw-translate-x:-100%; translate: var(--tw-translate-x) … }
```

`translate` s'applique **avant** `transform`, et les deux se composent. Avec
des keyframes en `transform`, la fermeture aurait totalisé −100 % + −100 % =
**−200 %** : le panneau aurait disparu d'un coup au lieu de glisser.

**e) `_reverse` plutôt que des keyframes `slideOut*`**

Motif déjà présent juste au-dessus avec `overlayShow_…_reverse` : 4 keyframes
(`slideInTop/Bottom/Left/Right`) suffisent pour 8 états ouverture/fermeture.

**f) `motion-safe:` plutôt qu'une liste de classes en dur**

L'ancien bloc reduced-motion de `global.css` neutralisait **5 classes codées en
dur qui n'existaient nulle part** — du CSS mort à 100 % — pendant que 7 vraies
animations `fadeIn` tournaient encore pour les utilisateurs sensibles. Chaque
site est maintenant protégé à la source, et la liste morte a été supprimée.

**g) Durée d'animation alignée sur la transition**

`0.3s` = `duration-300`, pour que transition et animation ne se coupent pas
mutuellement au démontage du panneau.

### Ouvert

- [ ] **Vérifier à l'œil** la sidebar mobile : elle doit *glisser* à l'entrée
      et à la sortie, puis apparaître instantanément avec « réduire les
      animations » activé. Aucun navigateur pendant les tests — le raisonnement
      est solide mais l'œil reste juge.
- [ ] **Rien n'est commité** — en attente d'autorisation explicite.
- [ ] **`trustedProxies` en prod** : la valeur lue par Caddy est l'IP de *son*
      pair. Derrière un port publié Docker, ce pair peut être la passerelle du
      bridge pour **tous** les clients → rate-limit en **bucket global**. À
      constater une fois en production.
- [ ] **Étape 7 du script** : les terminaux dev (`:8080` + `:8787`) s'ouvrent
      **en plus** de la stack Docker → deux frontends, deux backends. À décider.
- [ ] `file:///` : erreur Firefox signalée hier, **jamais reproduite**, fermée
      pour l'instant. À rouvrir si elle réapparaît.

### À ne pas reproduire

- `nuxipro-postgres` est le service `db` de `docker-compose.dev.yml` (nom
  forcé). Le warning « orphan containers » est **normal**. **Ne jamais** passer
  `--remove-orphans` : ça supprimerait la base de dev.
- Ne jamais installer `certutil` (le warning `failed to install root
  certificate` est connu et délibérément laissé tel quel).
- Ne jamais toucher à `minLevel: "ERROR"` du logger backend.
- Ne jamais coder en dur une liste de classes dans `global.css` pour gérer le
  reduced-motion : elle devient fausse au premier changement de durée. Utiliser
  `motion-safe:` à la source.
- Ne jamais animer `transform` là où les utilitaires Tailwind écrivent
  `translate` : les deux propriétés se composent.

---

## 14 décembre 2026 — lundi

### Objectif

Faire fonctionner de bout en bout le stack de préproduction
(magic link → cookie de session → frontend), puis le durcir en vue de la
production.

### Fait

**1. Domaines de dev renommés → même-site, comme en prod**

Le bug racine : `app.localhost` et `api.localhost` sont **deux sites
différents** (eTLD+1 = dernier label), donc le cookie `SameSite=Lax` posé par
l'API n'était jamais envoyé au frontend.

| | Avant | Après |
|---|---|---|
| Frontend | `app.localhost` | `app.dev.localhost` |
| API | `api.localhost` | `api.dev.localhost` |

Les deux partagent maintenant `dev.localhost` → **exactement la relation
`nuxipro.com` de la production**. Aucune ligne de code changée, 3 valeurs dans
3 fichiers `.env`.

**2. `trustedProxies` retiré de `auth.ts`**

L'IP Docker `172.20.0.2` n'est plus hardcodée, et aucune variable d'env ne
l'a remplacée (une IP allouée par Docker reste fragile : elle change selon la
machine).

**3. Caddy nettoyé**

- `caddy fmt --overwrite` → le warning « input is not formatted » a disparu,
  `caddy validate` renvoie `Valid configuration`
- l'en-tête `CSP-Report-Only` a été retiré (option retenue : on garde les
  autres en-têtes `(secure)`)

**4. Documentation**

- `DEPLOY.md` rédigé (en anglais, domaines en `example.com`, aucune info de
  prod réelle), puis **fusionné** dans `app/global-doc/deployment.md`
  sans rien supprimer (12 sections conservées sur 12), puis supprimé car
  redondant.

**5. `open_NuxiPro_dev.sh` : de 5 à 7 étapes**

Le script ne se limite plus à créer un `.env` :

| Étape | Rôle |
|---|---|
| 1/7 | Prérequis (Docker, Bun, Node) |
| 2/7 | `bun install` |
| 3/7 | **Tous les `.env`** — dev *et* déploiement |
| 4/7 | PostgreSQL **+ migrations** (`bun db:deploy`) |
| 5/7 | **Build du frontend + publication dans `app/caddy/site/`** |
| 6/7 | **`docker compose up -d --build`** (backend + Caddy) |
| 7/7 | Ouverture des terminaux dev |

**6. Artefacts de test nettoyés**

34 lignes `verification` `@example.com` supprimées → **0**,
**0 user de test**, 10 sessions (celles de l'utilisateur).

---

### Suite de la journée — modes du script, SSL, base remise à zéro

**7. `open_NuxiPro_dev.sh` : deux modes mutuellement exclusifs**

Le script lançait **la stack Docker et les terminaux hot-reload** → deux
backends, deux frontends, **deux bases différentes**. Décision : le reverse
proxy est retiré du dev local (« pour éviter les problèmes que j'ai eus avec
le reverse proxy »).

| | **défaut** | **`--stack`** |
|---|---|---|
| Étapes | `[1/5]` → `[5/5]` | `[1/6]` → `[6/6` |
| Reverse proxy | jamais lancé | Caddy + backend Docker |
| Terminaux hot-reload | ouverts | pas ouverts |
| Base | `localhost:5432` | base de déploiement |

En mode local, le script **arrête** la stack si elle tourne (`docker compose
stop` — conteneurs et volumes conservés, `docker compose start` pour revenir).

**8. `migrate-db.ts` : SSL conditionnel (if dev / prod)**

`bun db:deploy` forçait `ssl: { rejectUnauthorized: true }` alors que la base
locale tourne avec `ssl = off` → *The server does not support SSL connections*.

```ts
const isLocal = ["localhost", "127.0.0.1", "::1"].includes(host);
// local  → TLS désactivé
// sinon  → TLS obligatoire + CA obligatoire (comportement d'origine conservé)
```

Testé dans les deux sens : `?sslmode=disable` dans l'URL gagne bien sur l'objet
`ssl` forcé, mais ne couvre que le local — d'où le `if`.

**9. Base de dev remise à zéro (choix explicite, destructif)**

Le dossier de migration avait été **regénéré le 09/12** (3 fichiers) alors que
le journal de la base gardait l'**ancien historique** (7 lignes, 30/10 → 16/11).
Drizzle ne compare que `max(created_at)` du journal aux `when` des fichiers :

```
journal max  1794839287217   (16/11)
0000.when    1796808887081   (09/12)  ← plus récent → "à appliquer"
```

→ il relançait `0000` depuis le début → `CREATE TYPE "archive_mode"` (déjà
existante) → rollback. **`bun db:deploy` ne pouvait jamais réussir.**

Sauvegarde puis `docker compose -f docker-compose.dev.yml down -v`
(**jamais** `--remove-orphans`). Résultat : le schéma est reconstruit proprement.

**10. Attente de la DB : healthcheck, pas le port TCP**

Le premier lancement après le reset avait échoué alors que le port était ouvert.
Cause : **Docker ouvre le port hôte dès le démarrage du conteneur**, avant que
PostgreSQL soit prêt *à l'intérieur*. Le script attend désormais le
**healthcheck** (`pg_isready`) du compose dev.

### Fichiers

```
 M app/backend/src/auth.ts           retrait de trustedProxies
 M app/caddy/conf/Caddyfile          caddy fmt (espaces → tabulations)
 M app/global-doc/deployment.md      fusion des 2 docs
 M open_NuxiPro_dev.sh               5 → 7 étapes
 ?? app/caddy/.env.exemple           nouveau template (créé)
```

Modifications des `.env` (non suivis par git) :
`app/caddy/.env`, `app/backend/.env`, `app/web-frontend/.env`.

### Tests

| Test | Résultat |
|---|---|
| verify magic link | `302 → /onboarding` + cookie `SameSite=Lax` |
| `get-session` avec `Origin: app.dev.localhost` | `200` + user + CORS correct |
| route protégée | `200` (cookie accepté) |
| burst `/sign-in/magic-link` (max 5/60 s) | 5×`200` puis `429` |
| `X-Forwarded-For: 9.9.9.9` forgé | `429` (même bucket → spoofing bloqué) |
| fermeture de la fenêtre de rate-limit | `200` après 60 s |
| logs backend | vides (aucun nouveau warning) |
| `caddy validate` | `Valid configuration` |
| `app.dev.localhost/`, `/login` | `200` |
| script complet (étapes 1→6) | OK, `72 assets` publiés |
| **idempotence du script** | **les 5 `.env` strictement identiques** après exécution |

### Décisions

**a) Deux domaines en dev plutôt qu'un proxy same-origin (option A')**

Un proxy `/api/*` sur le domaine app aurait créé une divergence dev ≠ prod.
On garde deux domaines indépendants, comme en production.

**b) `SameSite=Lax` conservé** — pas besoin de `SameSite=None` puisque le site
est maintenant le même.

**c) `trustedProxies` supprimé, preuve à l'appui**

Doc better-auth — *Connecting IP Address* :

> *« A proxy puts the client address in its own header → `ipAddressHeaders`
> with only that header »*

Source Caddy, `addForwardedHeaders()` :

```go
if trusted && ok && prior != "" {
    req.Header["X-Forwarded-For"] = []string{prior + ", " + clientIP}  // append
} else if clientIP != "" {
    req.Header["X-Forwarded-For"] = []string{clientIP}                 // ÉCRASE
}
```

Le Caddyfile ne déclare **aucun** `trusted_proxies` → `trusted = false` →
Caddy **écrase** le `X-Forwarded-For` avec **une seule valeur** et jette celle
du client. Or better-auth accepte automatiquement un en-tête à une seule
valeur : `trustedProxies` était donc inutile.

**d) Purge du bundle depuis l'hôte, pas avec `docker cp`**

`sit`/`dist` est monté en volume. `docker cp` le fait passer en `root`, et le
conteneur Caddy tourne avec `cap_drop: [ALL]` → **il ne peut plus jamais le
supprimer** (perte de `CAP_DAC_OVERRIDE`). Depuis l'hôte, le dossier reste
`babas:babas` et la purge fonctionne.

**e) Contrôle du build : positif, pas négatif**

Un `grep localhost` sur `dist/` est un **faux positif** : il matche les
fallbacks de bibliothèque (`window.origin ?? "http://localhost"`) et les
`*.dev.localhost`. On vérifie à la place que le bundle **contient bien**
l'origin du proxy.

### Ouvert

- [ ] **Étape 7 du script** : les terminaux dev (`:8080` + `:8787`) s'ouvrent
      **en plus** de la stack Docker → deux frontends, deux backends.
      À décider : garder ou supprimer.
- [ ] **`trustedProxies` en prod** : la valeur lue par Caddy est l'IP de *son*
      pair. Derrière un port publié Docker, ce pair peut être la passerelle du
      bridge pour **tous** les clients → le rate-limit fonctionne mais en
      **bucket global**. À constater une fois en production.
- [ ] **Rien n'est committé** — 4 fichiers modifiés + 1 nouveau en attente
      d'autorisation.
- [ ] `file:///` : erreur Firefox signalée hier, **jamais reproduite**,
      fermée pour l'instant (« inutile, le magic link marche maintenant »).
      À rouvrir si elle réapparaît.

### À ne pas reproduire

- `nuxipro-postgres` est le service `db` de `docker-compose.dev.yml`
  (nom forcé). Le warning « orphan containers » est **normal**.
  **Ne jamais** passer `--remove-orphans` : ça supprimerait la base de dev.
- Ne jamais installer `certutil` (le warning `failed to install root
  certificate` est connu et délibérément laissé tel quel).
- Ne jamais toucher à `minLevel: "ERROR"` du logger backend.

---
