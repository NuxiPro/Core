# Roadmap serveur — du plus facile au plus difficile

## Facile

- [x] **Archive Étape 1 — page dédiée** (fini 2026-12-10) → [archive-optimiser.md](./archive-optimiser.md) : coquille Sheet → `ArchivePage`, flèche retour, Esc, import statique, design pass.
- [ ] **1. Pagination serveur de l'archive** — `limit`/`offset` + `count` en parallèle (`Promise.all`) dans `get-archives.ts`, params Zod dans `archive.schemas.ts` → [archive-optimiser.md](./archive-optimiser.md) §9 Étape 2. 2 fichiers, motif `get-task.ts` déjà écrit, 0 migration.
- [ ] **2. Recherche textuelle côté serveur** — `q` Zod `min(2).max(512)` + `ILIKE` échappé (`escapeLikePattern` type Kaneo) → [archive-optimiser.md](./archive-optimiser.md) §9 Étape 3 + §6.3. +1 clause `WHERE`, 0 index, 0 dépendance.
- [ ] **3. Seed ~2k archives + plan de validation** — script d'insert, mesures avant/après → [archive-optimiser.md](./archive-optimiser.md) §11 Plan de validation. Script jetable, aucune décision restante.

> Timing : les étapes 1-3 viennent **après la mise en ligne** (règle du dossier archive).

## Moyen

- [ ] **4. Table `audit_logs` + helper `logAuditEvent(userId, action, metadata)`** — schéma Drizzle (UUID v7, JSONB, index `(user_id, created_at)`), migration, `REVOKE UPDATE/DELETE` (INSERT only) → [audit-log.md](./audit-log.md) §2-3. Nouvelle table ; le REVOKE et la purge à 2 ans passent par du SQL hors Drizzle.
- [ ] **5. Câblage des événements d'audit** — `databaseHooks` (ACCOUNT_CREATED, LOGIN_SUCCESS/FAILED, EMAIL_CHANGED) + `DELETE /projects` loggé **dans la même transaction** (nom capturé avant cascade) → [audit-log.md](./audit-log.md) §3. Dépend de 4 ; `EMAIL_CHANGED`/`2FA_*` attendent les étapes 6 et 8.
- [ ] **6. Changement d'e-mail OTP** — plugin `emailOTP` (à installer), routes demande/vérification, 3 tentatives, alerte Plunk à l'ancienne adresse, révocation des autres sessions → [changement-email.md](./changement-email.md). Better Auth fait le gros ; Plunk déjà câblé. Reste : routes Hono, rate limit, templates.

## Dur

- [ ] **7. Calendrier de l'archive** — `days: [{day,count}]` embed (même WHERE sans LIMIT) + fuseau horaire **tranché 2026-12-10 : géré par PostgreSQL** — requête préparée `AT TIME ZONE` (zéro `sql.raw`), helper unique `dayInTz` réutilisé par le WHERE et le GROUP BY, fuseau IANA du client validé par zod (`Intl.supportedValuesOf`), 4 tests de frontière (23:30 UTC pour +02:00 / -12:00 / +14:00 / +05:30) → [archive-optimiser.md](./archive-optimiser.md) **§5.3** + Étape 4. Reste à lire au moment du code : le `TimeZone` de la session PG (colonne naive UTC déjà confirmée).
- [ ] **8. 2FA TOTP + sas JWT** — interception du callback magic-link, cookie `nuxipro_2fa_pending` (JWT 3 min), route `/verify-2fa`, création de session définitive → [strategie-globale-authentification.md](./strategie-globale-authentification.md) §3-4. Flux multi-étapes, critique sécurité, code esquissé dans le dossier à adapter au vrai code.
- [ ] **9. Recovery codes** — génération, hachage, usage unique, consommation dans le sas 2FA → [strategie-globale-authentification.md](./strategie-globale-authentification.md) §2.B. Dépend de 8 (mêmes points d'entrée).
- [ ] **10. Passkeys** — plugin + ceremonies d'enregistrement/authentification → [strategie-globale-authentification.md](./strategie-globale-authentification.md) §2.B. Le plus complexe : WebAuthn, gestion des appareils, dépend du socle de 8.

## Hors code (quand le moment viendra)

- [ ] **Purge 2 ans** des `audit_logs` et comptes en quarantaine → `CronCenter` → [audit-log.md](./audit-log.md) §5.
- [ ] **Procédure de récupération ultime** (3 preuves croisées, manuel psql) → process admin, pas de route → [strategie-globale-authentification.md](./strategie-globale-authentification.md) §5.D.
- [ ] **Modale onboarding Account ID** → côté frontend, colonne déjà en DB → [strategie-globale-authentification.md](./strategie-globale-authentification.md) §5.A.

---

## En pause — archive à délai (mode `time`) : toute dernière priorité

> **Décision 2026-12-10 — mise en pause.** C'est une fonctionnalité que le projet propose de base (colonnes `archiveMode` / `archiveDelayDays` déjà en DB, API commentée), mais elle est **potentiellement très complexe** : elle viendra **après toutes les autres étapes de ce fichier**, parce que les fonctionnalités simples doivent d'abord être stables et utilisables maintenant.

- [ ] **11. Archive à délai** — l'user dépose sa tâche dans Done, `pg_cron` la bascule en archive à la date choisie. **Déclencheur tranché : `pg_cron`** (extension native de PostgreSQL, tourne dans la base) — **`CronCenter` rejeté** : pas natif, tourne dans l'app et consomme beaucoup même si Bun est en Rust.

**Design déjà réfléchi (à reprendre tel quel au moment du code) :**

- **Colonne par tâche** `cards.archive_due_at` (nullable) — stampée **une fois** à l'entrée dans Done : `now() + archiveDelayDays`, **figée**. Pas de calcul au sweep (`updatedAt` bouge à chaque édition), pas de JOIN settings (changer le delay ne re-déplace pas les dates déjà en attente).
- **Index btree partiel** : `ON cards (archive_due_at) WHERE archive_due_at IS NOT NULL` → sweep `WHERE archive_due_at <= now() LIMIT 100` = range scan, microsecondes à n'importe quelle échelle. `NULL` = pas planifié (l'absence est le signal, même philosophie que `days` du calendrier).
- **`pg_cron`** : extension **confirmée sur Aiven ✅ et UpCloud ✅** (PG 15-18), mais **les deux imposent `defaultdb`** → `cron.schedule_in_database('archive-sweep', '* * * * *', $$…$$, 'votre_db')` (pg_cron ≥ 1.4). Provisioning SQL hors Drizzle = 1 étape à documenter.
- **Zéro piège de fuseau ici** : le sweep compare des **instants serveur** (`<= now()`, UTC) — contrairement au calendrier (§5.3), aucun fuseau utilisateur n'entre en jeu.
- **Point de vigilance** : le corps du job SQL doit reproduire le mapping de `archiveCard` (INSERT…SELECT + DELETE en 1 transaction) → seul vrai coût de `pg_cron`, à garder en tête pour éviter le drift.

**Les 6 règles d'or (edge cases tranchés ou à trancher) :**

1. Quitter Done avant terme → `archive_due_at = NULL` — **invariant : non-null ⟺ en Done + planifié** (sinon la tâche s'archive depuis le board).
2. Entrée dans Done → stamp frais à chaque entrée (re-entry = re-stamp).
3. Édition (titre…) en Done → **la date ne bouge pas**.
4. User change son `delayDays` → les dates déjà stampées restent figées.
5. Bascule time → instant → **à trancher** (sweep immédiat des pendantes recommandé).
6. Restore → `NULL` par défaut (safe) ; restore dans Done en mode time → **à trancher**.

**Réactivation complète au moment du code** : décommenter `archiveMode` / `archiveDelayDays` des deux côtés (backend `GetSetting` + `getSetting.ts`, frontend `SettingsSchema` + `types.ts` + gardes `useSettings`) — liste exacte dans `global-doc/disabled-features.md`.

**Complexité interne : Dur** — migration (colonne + index), stamp/clear dans `MoveTask`, job pg_cron, réactivation settings. **Priorité : dernière** (après les items 1-10 et le hors code).
