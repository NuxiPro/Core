# NOTES — suivi quotidien

Journal de travail du projet. **Une section par jour**, la plus récente en haut,
séparée par `---`. Chaque section suit le même squelette :

```
### 🎯 Objectif      — ce qu'on voulait obtenir
### 🔧 Fait          — ce qui a été accompli
### 📁 Fichiers      — ce qui a bougé
### ✅ Tests         — comment on sait que ça marche
### 🧠 Décisions     — le pourquoi (à lire avant de toucher au sujet)
### ⏭️ Ouvert        — ce qui reste à faire
### ⚠️ À ne pas reproduire — pièges connus, garde-fous
```

> Ne jamais commettre sans autorisation explicite.
> Ne jamais afficher de secret / mot de passe dans ce fichier.

---

## 14 décembre 2026 — lundi

### 🎯 Objectif

Faire fonctionner de bout en bout le stack de préproduction
(magic link → cookie de session → frontend), puis le durcir en vue de la
production.

### 🔧 Fait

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

### 📁 Fichiers

```
 M app/backend/src/auth.ts           retrait de trustedProxies
 M app/caddy/conf/Caddyfile          caddy fmt (espaces → tabulations)
 M app/global-doc/deployment.md      fusion des 2 docs
 M open_NuxiPro_dev.sh               5 → 7 étapes
 ?? app/caddy/.env.exemple           nouveau template (créé)
```

Modifications des `.env` (non suivis par git) :
`app/caddy/.env`, `app/backend/.env`, `app/web-frontend/.env`.

### ✅ Tests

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

### 🧠 Décisions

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

### ⏭️ Ouvert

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

### ⚠️ À ne pas reproduire

- `nuxipro-postgres` est le service `db` de `docker-compose.dev.yml`
  (nom forcé). Le warning « orphan containers » est **normal**.
  **Ne jamais** passer `--remove-orphans` : ça supprimerait la base de dev.
- Ne jamais installer `certutil` (le warning `failed to install root
  certificate` est connu et délibérément laissé tel quel).
- Ne jamais toucher à `minLevel: "ERROR"` du logger backend.

---
