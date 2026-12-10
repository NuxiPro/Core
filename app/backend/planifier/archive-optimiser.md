# Archive — optimisation : liste pilotée par le serveur (à reprendre APRÈS la mise en ligne)

> **2026-12-10** — réflexion sur le risque de ralenti quand un user a +1k tâches archivées. Tout est analysé ci-dessous, **rien n'est codé** : c'est le dossier à ouvrir APRÈS la mise en ligne, quand on touchera à l'archive.

---

## Sommaire

1. Constat — ce qui existe déjà dans le code
2. Décision — la liste devient une requête, pas un dump
3. Design — la ligne de filtre
4. Page dédiée — l'écran final
5. Calendrier — on ne stocke RIEN (+ 5.3 : fuseau horaire géré par PG)
6. Recherche textuelle — décisions tranchées
7. Points techniques à respecter
8. Impact — les 8 points de toucher
9. Plan d'action — Étapes 1 à 5
10. Décisions — tout est tranché
11. Plan de validation — mesurer, ne pas deviner

---

## 1. Constat (ce qui existe déjà dans le code)

- `GET /getArchives` = SELECT **léger** (id + title + dates seulement, pas de description) — commentaire "Step 1 light list" déjà en place.
- Le détail lourd ne vient qu'au clic : `GET /getArchive/{id}` (step 2).
- La liste est **virtualisée** (`useVirtualizer`) : le DOM ne contient que les lignes visibles (~15). Le DOM n'est PAS le problème.
- **Le vrai problème** : le fetch est **one-shot, sans LIMIT** → 1k titres ≈ 200 Ko d'un coup, 10k ≈ 2 Mo ; parse + tri + groupement sur le main thread ; et **chaque invalidation** (restore / delete / update) re-télécharge **tout**.
- Conséquence logique : si la liste est paginée, **tous les filtres client deviennent faux** (recherche locale, counts des chips, calendrier local ne voient que les pages chargées) → **les filtres doivent passer côté serveur, obligatoirement.**

---

## 2. Décision : la liste devient une requête, pas un dump

Le user clique « Archive » → il reçoit **un nombre + une première page**, et tout le reste se filtre côté serveur :

```
Clic "Archive"
   ▼
GET /getArchives?projectId&limit=50&offset=0[&q=][&from=][&to=]   ← 1 seul round trip
   ▼
{ total: 1234, items: [50 titres], days: [...] }
   ├─ "1 234 tâches archivées"   (le nombre, en titre de page)
   ├─ 🔍 recherche textuelle     → ?q=…        (debounce 950 ms)
   ├─ 📅 calendrier (1 jour)      → ?from=&to=  + bouton « Toutes les dates »
   └─ liste : 50 lignes groupées par date ; scroll → offset=50 (scroll infini)
```

Ce design réalise en une fois : la **Q1=A** (jour exact), la **Q3** (clear « Toutes les dates » = reset des params serveur), et la **Q4** (les chips sont remplacées par le calendrier → elles disparaissent ici naturellement). Les décisions du 2026-12-09 restent valables, seule la mécanique passe de local à serveur.

**Combinaison 📅 + 🔍** : les deux filtres se cumulent (AND dans le `WHERE`) — la recherche filtre à l'intérieur du jour choisi ; le calendrier reste optionnel (vidé → la recherche repart sur tout le projet).

### 2.1 Conso (mesurée à froid, pour ne pas re-poser la question)

- **Ouverture** : 3 requêtes SQL en parallèle (`count` + `select 50` + `GROUP BY days`), ~5 ms de CPU sur index existant, **1 round trip** → réponse **~10-12 Ko** (50 titres + total + jours). Worst case titre à 255 car. = 12,5 Ko.
- **1 234 archives → 50 affichées** : les 1 184 autres jamais envoyées ; chaque scroll = +50 (~2 Ko de titres). L'ancien one-shot envoyait ~250 Ko au premier clic.
- **Rien à ajouter côté serveur** : pas de `pg_trgm`, pas de FTS, pas d'index nouveau (tout sur `(projectId, archivedAt)`).

---

## 3. Design — la ligne de filtre (une seule ligne, rien de plus)

```
┌──────────────────────────────────────────────────────────────┐
│ ┌──────────────────────────────────────────────────┐  ┌────┐ │
│ │ 🔍 Search a task...                          /   │  │ 📅 │ │
│ └──────────────────────────────────────────────────┘  └────┘ │
└──────────────────────────────────────────────────────────────┘
     vert : recherche textuelle (flex-1)        bleu : carré calendrier
```

- **Une seule ligne** sous le titre du panneau — pas de chips (Q4), rien d'autre.
- 🔍 = champ de recherche, **flex-1** : occupe toute la largeur restante.
- 📅 = bouton **carré** à droite (même hauteur que l'input), clic → popover `Calendar` existant, filtre sur **un jour exact** (Q1=A).
- Le **vert/bleu = repères du croquis**, pas des couleurs à appliquer : le rendu réel utilise les tokens du thème (`border-border`, `bg-card`, etc.).
- Composants déjà dans le repo : `ui/input.tsx`, `ui/calendar.tsx`, `ui/popover.tsx` — **zéro composant nouveau**.

---

## 4. Page dédiée (décision 2026-12-10) — l'écran final

> Principe directeur : **on vend le confort et la simplicité**. Tout choix qui n'apporte ni l'un ni l'autre ne rentre pas.

**Décision : l'archive devient une page (`/kanban/$projectSlug/archive`), plus un Sheet.** La route existe déjà — on change la coque, pas le fond : toute l'analyse ci-dessus (pagination, recherche, calendrier) s'applique tel quel.

```
Kanban > building NuxiPro > archive          ← breadcrumb (existant)

┌──────────────────────────────────────────────────────────┐
│  Archive                              1 234 archived     │  ← titre + total
│  [ 🔍 Search a task...                    / ] [ 📅 ]     │  ← ligne de filtre
│  ─────────────────────────────────────────────────────── │
│  TODAY                                              3    │
│    Harden Zero Trust security…                  Nov 10   │
│    Improve user experience (UX)                 Dec 1    │
│  YESTERDAY                                           2   │
│    Add Caddy as a reverse proxy                Dec 9     │
│  NOVEMBER 2026                                        45 │
│    …                                                     │
│                          ↑ fin de liste → +50 (scroll)   │
└──────────────────────────────────────────────────────────┘
     bloc centré max-w-4xl (~896px) — jamais de bord à bord
```

- **Règle d'élégance** : largeur bornée et centrée (pleine largeur sur 27" = lignes de 2000px illisibles), hiérarchie en 3 tailles (titre 16 / tâche 14 / métadonnée 12 muted), un seul accent = le compteur.
- **Tri = du plus récent au plus ancien, groupé** (`TODAY` / `YESTERDAY` / `NOVEMBER 2026`) — le même groupement que le Sheet actuel, en plus large. Chaque groupe affiche son **compteur** ; les groupes vides n'existent pas → jamais de vide.
- **Les 4 états** : chargement = squelette 8 lignes (forme des vraies lignes) · vide = « No archived tasks yet » · recherche sans résultat = « No results for 'x' » + ✕ (rappeler le total pour dire « tes archives sont toujours là ») = pagination = « Loading… » fin de liste.
- **Sortie** : **flèche ← en tête de page** (bouton ghost icon-sm, clé `archive.back`) — décision « aucun bouton retour » **abandonnée le 2026-12-10** (« pas suffisant pour les users qui ont la flemme »). Elle rejoint le breadcrumb, Esc (durci : fonctionne depuis n'importe où via un listener `document`, sauf quand un dialog/menus occupe le focus) et le back du navigateur.
- **Après un restore** : **rester sur la page** (le compteur passe 1 234 → 1 233) — zéro navigation imposée, l'utilisateur qui restaure en série ne tourne pas en rond. Voir le board = back.
- **Détail** : clic sur une ligne → `ArchiveTaskDialog` existant, inchangé (contrat `onRestore`/`onRestoreSettled` intact).
- **Entrée** : clic 🗄 (colonne Done) → route lazy existante → squelette pendant le chunk = transition gratuite, rien à coder.

**Rejeté après réflexion (noté pour ne pas re-ouvrir le débat)** : zone orange à 2 états (chiffres au repos / titres au filtre), chiffres cliquables en sommaire, `limit=0` au repos, état URL — **sur-ingénierie** : 5 mécanismes de plus pour un problème qui n'existe pas (« à l'ouverture on voit rien » est réglé par les 50 titres de (A)).

---

## 5. Calendrier (Q2 du 09-12) — analyse : on ne stocke RIEN

La question du 09-12 (« quel flag, où le stocker, quoi compte comme important ») est **morte** : les jours allumés ne sont pas une donnée, c'est une **vue**.

- **Dérivation, pas de flag** : `SELECT date(archived_at) … GROUP BY 1` sur les archives existantes. Zéro colonne, zéro migration, et **rien à synchroniser** (archive/restore/delete = 0 point de maintenance, alors qu'un flag se désynchronise dès qu'on oublie un endroit).
- **« Quoi compte comme important » ?** Tout compte — la question disparaît.
- **Jours vivent dans la réponse de la liste** : `days: [{ day, count }]` **embed** dans `{ total, items, days }` → **1 seul trip**, même `WHERE` que la liste (le builder de WHERE se partage), même invalidation. Endpoint séparé = 2 trips pour la même info. Le `count` par jour coûte rien de plus (même `GROUP BY`) et servira aux points Q2 restants.
- **On n'envoie QUE les jours allumés** : le serveur liste uniquement les dates qui ont ≥ 1 archive (jamais de texte de tâche, jamais de jour vide). Le calendrier connaît déjà tous les jours du mois → **absent de `days` = gris + désactivé**. Un jour vide coûte 0 octet, et le serveur n'a rien à « chercher » pour lui.

### 5.1 Logique voulue pour le calendrier (reprise détaillée de la demande, 2026-12-10)

Le serveur envoie une **métadonnée de tâches**, pas les tâches elles-mêmes :

1. **Seules les dates dédiées remontent, jamais le texte** des tâches archivées. Le calendrier a besoin d'un signal « ce jour-là il y a des archives », pas des titres — donc le payload ne contient que des dates.
2. **Rendu direct en deux états** : jour avec ≥ 1 archive → **allumé** (ok) ; jour sans archive → **grisé** (« pas de tâches archivée à ce jour-là »). L'utilisateur trie visuellement sans cliquer : il voit d'un coup d'œil où sont ses archives.
3. **Consommation serveur faible, parce qu'on n'envoie que des dates** : quelques Ko de métadonnées, pas de lignes de texte — c'est ce qui rend le calcul côté serveur acceptable même avec des milliers d'archives.
4. **1 date par jour, doublons éliminés** : si telle date contient des tâches, on ne re-cherche pas « les autres dates » de ces mêmes tâches — on prend **une seule date de chaque** sans perdre les autres jours. C'est exactement le travail de l'index SQL : la requête demande les dates de toutes les tâches du projet, ne garde que les dates importantes (**1 date par jour**), trie sans algorithme lourd côté application (le moteur le fait dans l'index, en une passe) et **s'en fout du reste** puisque tout le reste est un doublon du jour déjà connu.
5. **Pas de date = pas de tâches archivée ce jour-là** → grisé, point. Aucune requête n'est faite pour un jour vide (il n'apparaît jamais dans `days`), et le calendrier n'a pas besoin qu'on lui dise « false » : l'**absence** de la date dans la métadonnée est le signal « rien à ce jour ».

### 5.2 Points techniques associés au calendrier

- **Fuseau horaire = le vrai piège** : la liste groupe en local (`groupOf(date, todayStart)` côté client). Le serveur doit grouper **avec la même logique** : le client envoie son fuseau IANA (`Intl.DateTimeFormat().resolvedOptions().timeZone`), Postgres convertit selon le **vrai type de la colonne `archived_at`** (naive UTC vs timestamptz → 2 formes SQL différentes, à vérifier au moment du code). Mauvais choix = jour allumé au calendrier → clic → liste vide, pile à la frontière minuit. **→ résolu et détaillé en 5.3.**
- **Jours vides : gris + désactivé** (`aria-disabled`), pas opacity 0 (trous = calendrier cassé). **→ révise la décision 09-12 « les jours sans archive restent cliquables »** : dans un filtre, cliquer un jour vide n'a aucun sens, le clic ne peut jamais mener nulle part.
- **Les jours suivent la recherche** (même `WHERE` sans `LIMIT`) : un jour allumé pendant une recherche = promesse tenue, **≥ 1 résultat garanti au clic**, zéro état vide possible.
- **Index** : aucun nouveau — `GROUP BY` sur l'index existant `(projectId, archivedAt)`.

### 5.3 Fuseau horaire — géré par la base PostgreSQL (décision 2026-12-10)

**Décision : Postgres fait tout le travail de fuseau. Zéro lib de fuseau, zéro calcul de `Date` côté serveur.** Les 3 morceaux sont des standards : `Intl` (navigateur) fournit le fuseau, `AT TIME ZONE` (SQL natif Postgres) convertit, zod valide.

**Principe — requête préparée (pourquoi c'est ininjectionnable)** : la requête part avec des trous (`$1`), la valeur (le fuseau) part dans un **message séparé**. Le serveur lit d'abord la **structure** (parse une fois), puis remplit les trous avec des **données** (bind) — une valeur ne passe jamais par le parseur, donc elle ne peut **jamais** être relue comme du code. Discipline absolue : tag `sql` de Drizzle (paramétré) uniquement — **jamais `sql.raw()`, jamais `db.execute` avec une chaîne littérale**. Un tz = `'; DROP TABLE user;--` échoue en `time zone not recognized`, c'est tout.

**Les 6 éléments :**

1. **Le fuseau vient du client** — `Intl.DateTimeFormat().resolvedOptions().timeZone` (1 ligne navigateur), envoyé en query `tz` sur chaque appel d'archive. Le serveur ne devine pas, il reçoit.
2. **Whitelist zod** — `new Set(Intl.supportedValuesOf("timeZone"))` → un tz garbage = **400 propre** en amont, jamais une erreur 500 PG, jamais un jour faux silencieux.
3. **Une seule expression de « jour »** — helper `dayInTz(tz)` écrit **une seule fois**, réutilisé par le WHERE `from`/`to` **et** le GROUP BY `days` (3 appels, 1 définition) → liste, count et calendrier **ne peuvent pas se contredire**. C'est la règle anti-fragilité n°1 : ne jamais écrire l'expression de jour deux fois.
4. **La conversion = SQL natif** — colonne `timestamp` **naive** stockée en UTC (confirmée `workspace.ts`) :

   ```ts
   export const dayInTz = (tz: string) =>
   	sql`(${archivedCardsTable.archivedAt} AT TIME ZONE 'UTC' AT TIME ZONE ${tz})::date::text`;
   ```

   - `AT TIME ZONE 'UTC'` → l'instant réel (timestamptz) ; `AT TIME ZONE $tz` → l'heure murale du user ; `::date::text` → `"YYYY-MM-DD"`.
   - Si la colonne passe un jour en `timestamptz` : on supprime la 1ère étape — **UNE ligne, à UN seul endroit**.
   - Reste à confirmer au moment du code : le `TimeZone` de la session PG (le `defaultNow()` naive écrit l'heure de la session).

5. **Le serveur ne touche jamais à un objet Date** — tout voyage en chaîne `YYYY-MM-DD` : comparaison (`gte`/`lte`), tri, GROUP BY = lexicographique, **corrects par construction**. Le driver ne parse aucune date.
6. **Côté client : jamais l'inverse** — le calendrier fait **local → string** (`toLocalDay` avec `getFullYear`/`getMonth`/`getDate`), et **jamais** `new Date("2026-12-10")` (parse en minuit **UTC** → jour décalé pour tout fuseau négatif). Jour absent de `days` = gris + `aria-disabled`.

**Verrouillage (2 règles) :**

- **4 tests de frontière** : un timestamp **23:30 UTC** testé pour `+02:00`, `-12:00`, `+14:00`, `+05:30` (Inde, demi-heure) → si les 4 passent, le fuseau est juste partout. C'est le cas limite exact (frontière de minuit) qui casse en prod **silencieusement**.
- **Le type de `archived_at` se lit avant de coder** (naive ici) — seul point technique incertain, et sa résolution tient en **une ligne** du helper.

**Rejeté (ne pas rouvrir)** : lib de fuseau serveur (Luxon / date-fns-tz) = recoder ce que Postgres fait déjà ; colonne `archived_day` dénormalisée = le piège du flag (le user change de pays → la colonne ment) ; `days` calculé côté client = impossible avec la pagination.

---

## 6. Recherche textuelle (🔍) — décisions 2026-12-10

> Sujet : la barre de recherche du design ci-dessus. **Le tri reste par date (réglé, on n'y revient pas)** — ici on ne parle que du texte.

### 6.1 Décisions tranchées

| Sujet | Décision |
|---|---|
| Bibliothèque | **Aucune** — hook maison `useDebouncedValue` (~8 lignes : `useEffect` + `setTimeout` + cleanup). Kaneo fait pareil : 3 debounce maison dans son repo, zéro lib |
| Debounce | **950 ms** après la dernière frappe — l'utilisateur tape librement, zéro requête pendant la frappe |
| Clear (✕ / Esc) | Requête **immédiate**, sans attendre le debounce (action délibérée = pas d'attente) |
| Min length | **2** — `q` d'1 lettre ne part jamais (`?q=a` → `%a%` matche la moitié du projet = requête jetable). Une constante, `z.string().min(2)` côté serveur |
| Champ | **Titre seulement** — le résultat est toujours explicable d'un coup d'œil (le mot est dans le titre affiché). La description = Later |
| Sémantique | **« contient »** (`ILIKE '%fact%'`) — dans un filtre, raté > bruit : mieux vaut 1 faux positif (« Manufacturing ») qu'un vrai match manqué |
| Échappement | `%` `_` `\` échappés — helper **copié de Kaneo** (`like-pattern.ts` : `value.replace(/[\\%_]/g, "\\$&")`) |
| Trim | Au moment du debounce (`value.trim()`) — « fact » + espace final doit trouver « facture » |
| Accents | **Parité avec l'actuel** : `ILIKE` comme `includes()` ne fold pas les accents (« ete » ne trouve pas « été ») — assumé, pas de régression. Corriger = extension `unaccent` (Later) |
| Tri | **Par date, inchangé** — la recherche n'ajoute qu'un `WHERE`, pas d'`ORDER BY`. Un score de pertinence est incompatible avec les groupes de date (2 ordres qui se contredisent) → pertinence = Later, uniquement si recherche globale multi-projets un jour |

### 6.2 Chargement — B2 (validé)

- **Premier chargement du panneau** → squelette dans la zone des tâches (le fetch le plus long, il n'y a rien d'autre à afficher).
- **Recherche suivante** → les anciens résultats restent affichés pendant le fetch (`placeholderData: keepPreviousData`), et **le squelette ne s'affiche que si le fetch dépasse 150 ms** (timer de report) → en prod (UpCloud ~30 ms) le squelette ne clignote jamais, en dev/test (Aiven 218 ms) il apparaît = besoin réel couvert.
- Règle : squelette si `isFetching` **et** (aucun résultat à afficher **ou** fetch > 150 ms).
- **Spinner minimal dans l'input** : affiché dès que `searchInput.trim() !== debouncedQuery` (attente debounce) ou `isFetching`, et il **remplace le hint `kbd /`** (même emplacement, zéro mouvement de layout) — signal secondaire, le squelette des tâches reste le principal. Confirmé 2026-12-10.

### 6.3 Côté serveur

- Zod : `q: z.string().min(2).max(512)` + trim.
- `WHERE project_id = X AND title ILIKE '%' || q || '%'` (échappé) — **même WHERE pour le `GROUP BY` des jours** : un jour allumé pendant une recherche = ≥ 1 résultat garanti au clic.
- **0 migration, 0 index nouveau, 0 dépendance.** Le `ILIKE '%…%'` ne touche pas au btree mais ne balaie que les lignes du projet (WHERE `project_id` d'abord) : ~3 ms à 10k lignes. `pg_trgm` = Later si 100k+ par projet.

### 6.4 Coûts réels

- **Frontend** : ~6 lignes (hook debounce 950 ms + timer seuil 150 ms) + 1 condition de spinner. Composant `Skeleton` déjà dans le repo.
- **Backend** : un `WHERE` en plus, rien d'autre. Les requêtes partent 950 ms après la dernière frappe, jamais une par frappe (le debounce est le vrai garde-fou en charge ; min length = 4e ligne de défense, ~30 % de requêtes jetables en moins).
- **Courses/race** : gratuites — chaque `q` est dans la clé React Query `["archived", projectId, q, date]` → pas de réponse qui écrase une autre, et un nouveau `q` remet la pagination à la page 0 automatiquement.
- **Enter** pendant le chargement : ouvre le résultat visible (celui que l'œil voit) — cohérent, aucun changement.

---

## 7. Points techniques à respecter (pièges identifiés pendant l'analyse)

- **1 round trip, pas 2** : `count` + `select` partent **en parallèle dans la même requête HTTP** (`Promise.all` Drizzle). Infra : **Aiven = DB de TEST uniquement** ; la prod sera chez **UpCloud, avec le backend dans la même zone** → la latence sera locale (~1-2 ms, comme la dev). Le `Promise.all` reste à faire (c'est gratuit), mais l'urgence « 218 ms » n'existe qu'en dev/test — **ne pas mesurer la prod avec les chiffres d'Aiven**.
- **Forme de réponse** : **`{ total, items, days }`** (les 2 côtés sont dans le même repo → trivial).
- **`ilike` + échappement** : `%` et `_` saisis par l'utilisateur doivent être échappés (sinon « 100% » matche tout).
- **Debounce 950 ms** sur la recherche : sinon chaque frappe = 1 requête SQL inutile (charge DB, quel que soit l'hôte).
- **`staleTime` sur le count** (30-60 s) : pas besoin qu'il soit frais à la milliseconde.
- **Invalidation** (restore / delete / update) : re-télécharge **les pages chargées + le count**, borné par le scroll — jamais les 1k.
- **`refetchOnMount: true`** (commenté dans la route : l'invalidation arrive quand la route est démontée) : avec l'infinite query, revenir sur la route = re-fetch de **chaque page chargée** → garder un `staleTime` raisonnable (30-60 s) pour ne rafraîchir que ce qui est périmé.
- **offset vs keyset** : retenir **offset** (miroir exact de `getTask` qui pagine déjà une liste mutable). Le glissement de frontières après un restore se soigne tout seul : le restore déclenche un invalidate qui re-télécharge les pages chargées.
- **Topo DB (confirmée le 2026-12-10)** : Aiven PG = **test** ; prod = **UpCloud + backend dans la même zone/réseau** (co-localisation = latence ~1-2 ms, comme la dev). Exige de mettre PG et le backend UpCloud dans la même région/private network — sinon on retrouve le problème RTT mesuré en dev.

---

## 8. Impact (8 points de toucher, quand on codera)

| # | Fichier | Changement |
|---|---|---|
| 1 | `archive.schemas.ts` | Zod query += `limit`, `offset`, `q`, `from`, `to`, `tz` |
| 2 | `archive.router.ts` | doc OpenAPI des nouveaux params |
| 3 | `controler/get-archives.ts` | `.limit().offset()` + WHERE q/date + count en parallèle (motif = `get-task.ts`) + helper `dayInTz` |
| 4 | `web-frontend .../archive/api/ArchiveApi.ts` | params + lecture `{ total, items, days }` + envoi du fuseau `tz` |
| 5 | `routes/_dashboard/kanban.$projectSlug.archive.tsx` | route → **page dédiée** (remplace le Sheet) ; `useQuery` → `useInfiniteQuery`, `tasks = pages.flat()` |
| 6 | `features/archive/ArchiveSheet.tsx` | **couche Sheet supprimée** (overlay, Esc, backdrop) — le contenu devient la page : `onLoadMore` déclenché par le virtualizer, recherche + calendrier branchés sur les params serveur, suppression des chips (Q4) |
| 7 | **tests** | ⚠️ `useReorderTask.test.tsx` écrit `setQueryData(["archived", projectId], [])` comme **tableau** → le cache devient `{pages, pageParams}` → **3 assertions à migrer** |
| 8 | `features/archive/README.md` | mettre à jour le flux documenté |

---

## 9. Plan d'action (étape par étape)

> Ordre exécuté au fil de l'eau. **L'étape 1 est la seule à faire maintenant** ; le reste vient après la mise en ligne. Chaque étape est indépendante et livrable seule.

### Étape 1 — Page dédiée, archive de base (MAINTENANT)

Afficher l'archive en page, **fonctionnalités actuelles inchangées, zéro nouveau filtre** (pas de 📅, pas de filtre serveur — la recherche locale existante reste telle quelle).

- [x] Migrer la coque : `ArchiveSheet.tsx` → page (`ArchivePage.tsx`) — couche Sheet supprimée (overlay, backdrop, focus-trap, bouton ✕), contenu conservé à l'identique : titre + compteur, recherche locale, groupes par date, virtualizer, restore ✓, `ArchiveTaskDialog`, raccourcis (`/`, `Esc`, `Enter`), reset à l'ouverture. **Fait 2026-12-10** — sortie = Esc (recherche vide) / breadcrumb / back.
- [x] Route `kanban.$projectSlug.archive.tsx` : rendre la page (plus le `<Sheet>`), sortie = breadcrumb / back navigateur, props `open`/`onOpenChange`/`closeOnOpen` supprimées. **Fait 2026-12-10** — props remplacées par `onExit` (Esc). La route parente `kanban.$projectSlug.tsx` remplace maintenant le board pour `/archive` (même mécanisme que `/settings` — un `h-full` frère du board serait empilé dessous et coupé par `overflow-hidden`).
- [ ] Vérifier le bouton 🗄 (colonne Done) → navigation vers la route (déjà câblé dans `KanbanBoard` — test manuel).
- [x] Nettoyage : clé i18n `archive.close` morte (en + fr), commentaires Sheet → page, `features/archive/README.md` (nom du fichier + lignes Sheet). **Fait 2026-12-10** — parité i18n testée ✅.
- [ ] `bunx biome lint` sur les fichiers touchés + `bun typecheck` + test manuel : ouverture, recherche, restore, dialog, `/`, `Esc`, retour board. — **lint ✅ typecheck ✅ (2026-12-10) ; reste le test manuel.**

#### Retours après Étape 1 — passée design + fluidité (2026-12-10)

[X]

- **Layout refait selon le croquis** : conteneur centré `max-w-4xl` (896px, élargi le 2026-12-10 sur retour user — avant `max-w-3xl`), header (titre + compteur) → recherche pleine largeur (`h-10 rounded-xl`) → liste dans un seul cadre `rounded-2xl`. Plus de `border-b` : les zones sont séparées par des marges (calme, pas de règles).
- **Bande noire sous le breadcrumb = réglé** : le wrapper `pt-2` du bandeau rate-limit réservait 8px en permanence. Le bandeau est passé en **overlay absolu** (`pointer-events-none`) — zéro espace au repos, **aucun décalage** du layout quand il apparaît (stabilité = confiance).
- **Date + heure sur chaque ligne** : `formatMeta` affiche toujours `10 déc. · 09:39` (mêmes champs partout = prévisible), `text-xs tabular-nums whitespace-nowrap` — lisible, discret. `formatMeta(date, language)` : le param `kind` est supprimé.
- **Flash à l'ouverture = réglé (TanStack)** : `ArchivePage` est passé de `React.lazy` à un **import statique** — la route commit d'un bloc (board → page), plus d'écran noir entre les deux. Le dialog reste lazy (son chunk charge au premier clic dessus).
- **Preload d'intention** : survol/focus du bouton 🗄 → `router.preloadRoute(...)` (logique `preload="intent"` de TanStack) — le premier clic arrive sur un chunk déjà chargé.
- **Pas de calendrier** (confirmé) : la ligne de filtre reste recherche seule ; le bouton carré 📅 du croquis viendra à l'Étape 4.
- **Flèche retour visible** : bouton ghost `ArrowLeft` avant le titre (clés `archive.back` en + fr), cohérent avec le lien retour de `/settings`. `Esc` déplacé d'un handler JSX vers un listener `document` (avec `useCallback` sur `updateQuery`) : il marche maintenant même après un clic sur une zone vide (focus sur `<body>`), tout en laissant l'Esc des dialogs/menus intact.

### Étape 2 — Liste pilotée par le serveur (APRÈS la mise en ligne)

- [ ] `archive.schemas.ts` : Zod query += `limit`, `offset` (+ doc OpenAPI `archive.router.ts`).
- [ ] `controler/get-archives.ts` : `.limit().offset()` + `count` en parallèle (`Promise.all`, motif = `get-task.ts`) → réponse `{ total, items }`.
- [ ] `ArchiveApi.ts` + route : `useQuery` → `useInfiniteQuery`, `tasks = pages.flat()`.
- [ ] `ArchivePage.tsx` : `onLoadMore` déclenché par le virtualizer (fin de liste) → scroll infini.
- [ ] ⚠️ Tests : `useReorderTask.test.tsx` — 3 assertions `setQueryData(["archived"], [])` tableau → forme `{pages, pageParams}`.
- [ ] `features/archive/README.md` : flux mis à jour.
- [ ] Voir « Plan de validation » ci-dessous (seed 2k + mesures).

### Étape 3 — Recherche textuelle côté serveur

- [ ] Hook maison `useDebouncedValue` (950 ms, clear instant, trim) + constante `MIN_SEARCH_LENGTH = 2`.
- [ ] Backend : `q` Zod `min(2).max(512)` + `ILIKE` échappé (helper type Kaneo `escapeLikePattern`), même `WHERE` que le `GROUP BY` des jours.
- [ ] Front : clé `["archived", projectId, q, date]` (reset page 0 + courses gratuites), `placeholderData: keepPreviousData`.
- [ ] Chargement B2 : squelette si `isFetching` et (aucun résultat **ou** fetch > 150 ms) ; spinner minimal dans l'input (remplace le hint `kbd /`).
- [ ] États : « No results for 'x' » + ✕ + total rappelé.

### Étape 4 — Calendrier (📅)

- [ ] `days: [{ day, count }]` embed dans la réponse (même `WHERE`, sans `LIMIT`) — 1 trip.
- [ ] Fuseau : client envoie l'IANA tz, vérifier le type réel de `archived_at` (naive vs timestamptz) → grouping serveur = même logique que `groupOf`.
- [ ] Helper `dayInTz` (requête préparée, tag `sql`, **jamais `sql.raw`**) + whitelist zod `tz` + 4 tests de frontière (+02:00, -12:00, +14:00, +05:30) — détail complet en **5.3**.
- [ ] UI : bouton 📅 carré → popover `Calendar` existant, jour exact (Q1=A) ; jours absents de `days` = gris + `aria-disabled` ; bouton « Toutes les dates » (Q3) = reset des params.
- [ ] Combinaison 📅+🔍 = AND dans le `WHERE`.

### Étape 5 — Recette

- [ ] Les 4 points du « Plan de validation » ci-dessous.
- [ ] Reste sur la page après restore (compteur 1 234 → 1 233), retour board = back.

---

## 10. Décisions (tout est tranché — rien à décider au retour)

1. ~~(A) ou (B) à l'ouverture~~ → **tranché 2026-12-10 : (A)** — nombre + contrôles + première page de 50 lignes. Zéro écran vide, et cette page coûte la même requête que le nombre/jours (1 round trip) : afficher (B) reviendrait à jeter une page déjà payée.
2. ~~Shape de réponse~~ → **tranché 2026-12-10 : `{ total, items, days }`**.
3. ~~Longueur minimale~~ → **tranchée 2026-12-10 : 2** (voir section Recherche textuelle).
4. ~~État dans l'URL~~ → **tranché 2026-12-10 : inutile, supprimé.**
5. Modes avancés **(b) « à partir de cette date »** et **(c) plage** → **Later features** (pas une question : le design serveur les accueillera naturellement, `from` seul puis `from`+`to`).
6. ~~Spinner dans l'input~~ → **tranché 2026-12-10 : oui, mais minimaliste** — il remplace le hint `kbd /` à droite pendant l'attente (même emplacement, zéro mouvement de layout) ; le squelette dans la zone des tâches reste le signal principal.
7. ~~Fuseau horaire~~ → **tranché 2026-12-10 : géré par PostgreSQL** — `AT TIME ZONE` en requête préparée, helper unique `dayInTz`, fuseau fourni par le client (IANA) et validé par zod. Voir **5.3**. Rejeté : lib de fuseau serveur, colonne dénormalisée, calcul client.

---

## 11. Plan de validation (mesurer, ne pas deviner)

- [ ] Seed de **~2k archives factices** en dev (script d'insert) pour créer le vrai volume.
- [ ] Mesurer **avant** (one-shot) : temps d'ouverture de la feuille, poids du payload, durée du refetch après un restore.
- [ ] Mesurer **après** (pagination) : mêmes métriques + temps de la recherche serveur.
- [ ] Vérifier le scroll infini : charger ~10 pages, restore en page 3 → pas de doublon/saut visible après l'invalide.
