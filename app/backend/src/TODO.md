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
- [X] `dueDate` on tasks (nothing exists yet): schema column + zod validation + display/sort by deadline. Échéance = when the task must be done.

- [X] Ajouter le default 'user' au user name quand un user créer un compte 
- [ ] Optimiser les requête avec btree index

- [X] Migré le backend de loops à plunk

## Bosser le onbording du projet
- [X] Prendre la structure de design de trello sans reprendre sa complexité

---

## Authentification — latence et Zero Trust (à revoir)
- [ ] Mesurer séparément la durée de `auth.api.getSession()` dans `authGuard`, les requêtes des handlers et l’attente du pool DB. `authGuard` est appelé sur chaque route métier; le logger HTTP actuel ne détaille pas ces étapes.
- [ ] Évaluer le cache de session natif Better Auth avant d’ajouter Redis. Avec l’adapter DB actuel et sans `session.cookieCache` explicite, Better Auth 1.7.28 utilise le stockage serveur pour vérifier la session à chaque appel.
- [X] Option à tester après mesure : `session.cookieCache: { enabled: true, maxAge: 60, strategy: "jwe" }`. Le cookie JWE protège les données de session contre la lecture et la modification par le client et peut éviter la lecture DB lors d’un cache hit. `maxAge` est en secondes.
- [ ] Décision sécurité : pendant le TTL, une révocation de session ou un changement de rôle peut ne pas être vu immédiatement. Un cookie cache court améliore les performances, mais ce n’est pas du Zero Trust strict. Garder la validation serveur; ne jamais faire confiance à un rôle/ID fourni par le client.

---

## Last
- [ ] Reverse proxy — only when all routes above are ready.

## Later features (not a priority — on hold)
- [ ] Due-date reminders (cron) — needs global settings first (user timezone, notification preferences, dedup, delivery channel). 
- [ ] WIP limits — cap the number of tasks per column (e.g. In Progress = 3 max), enforced on create/move.
