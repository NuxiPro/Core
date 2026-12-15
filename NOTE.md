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
