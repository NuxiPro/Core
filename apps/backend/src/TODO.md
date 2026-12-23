# TODO — missing routes

## Workspaces

- [ ] `PATCH /workspaces/:id` — rename from settings (only create / list / get exist).
- [ ] `DELETE /workspaces/:id` — delete a workspace (only create / list / get exist).
- [ ] Accessibilité de la suppression d’un workspace : accès clair à ses paramètres et parcours de suppression utilisable au clavier et avec un lecteur d’écran, avec confirmation explicite des conséquences.

---

## Archive (feature)

- [ ] Archive routes (only `ArchiveTask.md` spec exists, no code): instant archive + time-based archive, transactional move `cardsTable` → `archivedCardsTable`, unarchive (PATCH boolean), delete archived, get archived. (utiliser l'extension : pg cron pour gérer cela avec btree index)

---

## Kanban — due date (mini-feature)

- [x] `dueDate` on tasks (nothing exists yet): schema column + zod validation + display/sort by deadline. Échéance = when the task must be done.

- [x] Ajouter le default 'user' au user name quand un user créer un compte
- [ ] Optimiser les requête avec btree index

- [x] Migré le backend de loops à plunk

## Bosser le onbording du projet

- [x] Prendre la structure de design de trello sans reprendre sa complexité

---

## Authentification — latence et Zero Trust (à revoir)

- [ ] Mesurer séparément la durée de `auth.api.getSession()` dans `authGuard`, les requêtes des handlers et l’attente du pool DB. `authGuard` est appelé sur chaque route métier; le logger HTTP actuel ne détaille pas ces étapes.
- [X] Évaluer le cache de session natif Better Auth avant d’ajouter Redis. Avec l’adapter DB actuel et sans `session.cookieCache` explicite, Better Auth 1.7.28 utilise le stockage serveur pour vérifier la session à chaque appel.
- [x] Option à tester après mesure : `session.cookieCache: { enabled: true, maxAge: 60, strategy: "jwe" }`. Le cookie JWE protège les données de session contre la lecture et la modification par le client et peut éviter la lecture DB lors d’un cache hit. `maxAge` est en secondes.
- [X] Décision sécurité : pendant le TTL, une révocation de session ou un changement de rôle peut ne pas être vu immédiatement. Un cookie cache court améliore les performances, mais ce n’est pas du Zero Trust strict. Garder la validation serveur; ne jamais faire confiance à un rôle/ID fourni par le client.

---

## Last

- [ ] Reverse proxy — only when all routes above are ready.

## Later features (not a priority — on hold)

- [ ] Due-date reminders (cron) — needs global settings first (user timezone, notification preferences, dedup, delivery channel).
- [ ] WIP limits — cap the number of tasks per column (e.g. In Progress = 3 max), enforced on create/move.
- [ ] Archive — filtres de dates avancés (réflexion, très puissant pour le suivi quotidien) : (b) « à partir de cette date, jusqu'à aujourd'hui » et (c) plage complète « du… au… » (react-day-picker `mode="range"`). La version actuelle filtre sur un seul jour (Q1 = A).
- [ ] Archive — jours avec archivages dans le calendrier (points/indicateurs) : nécessite un support côté serveur — ne sauvegarder/renvoyer que les données utiles, `false` pour le reste. À réfléchir : comment gérer ce flag et quoi considérer comme « important ». → **abandonné le 2026-12-10 : pas de flag, dérivation `GROUP BY` — voir `planifier/archive-optimiser.md`.**

---

## 2026-12-09 — Zone d'archive des tâches (filtre par date)

### Décidé — à faire

- [ ] Une seule ligne de filtre sous le titre : recherche textuelle (flex-1) + bouton **mini-calendrier carré** à droite (popover avec le `Calendar` déjà existant — `src/layout/components/ui/calendar.tsx`).
- [ ] Q1 = option **A** : la date sélectionnée filtre sur **ce jour-là uniquement**.
- [ ] Q3 : petit bouton **« Toutes les dates »** dans le popover pour revenir à la liste complète ~~(la liste est déjà entièrement chargée en mémoire → zéro requête en plus)~~ → **mécanique revue le 2026-12-10 : le filtrage passe côté serveur, voir `planifier/archive-optimiser.md`**.
- [ ] Q4 : **supprimer** les chips « All dates / Last 7 days / This month » — elles doublonnent les groupes par date de la liste.
- [ ] Les jours sans archive restent cliquables → l'état vide existant gère le résultat.

### Questions tranchées

- **Q1** → A (jour exact) pour l'instant. Les modes (b) « à partir de cette date » et (c) plage « du… au… » sont reportés dans « Later features » ci-dessus.
- **Q2** → reporté, voir `planifier/archive-optimiser.md`.
- **Q3** → option « Toutes les dates » dans le popover.
- **Q4** → suppression des chips de tri (inutiles).

### Nécessite encore de la réflexion

- [ ] **Q2** — jours avec archivages affichés dans le calendrier (points/indicateurs). Côté serveur il faudrait ne sauvegarder/renvoyer que les données importantes et mettre `false` le reste. Encore à définir : quel flag, où le stocker, comment l'exposer au calendrier, et ce qui compte comme « important ». → **Analyse faite le 2026-12-10 (voir `planifier/archive-optimiser.md`) : pas de flag du tout, tout se dérive par `GROUP BY` — cette formulation « ne sauvegarder que l'utile » est abandonnée.**

---
---

## 2026-12-10 — Zone d'archive : liste pilotée par le serveur

→ **Déplacé dans [`planifier/archive-optimiser.md`](planifier/archive-optimiser.md)** : analyse complète (constat, décision, design de la ligne de filtre, calendrier Q2, pièges techniques, impact en 8 fichiers, questions au retour, plan de validation). **Rien n’est codé** — à reprendre après la mise en ligne.
