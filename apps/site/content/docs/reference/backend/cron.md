---
title: "Cron"
---

## Structure
Les tâches planifiées résident dans un seul registre. Ne supprimez jamais `src/lib/CronCenter.ts` ou `src/lib/cron/` — le nettoyage des comptes et des sessions en dépend.

```
src/lib/
├─ CronCenter.ts   # enregistre chaque entrée de CRONS (Bun.cron), .stop() à l'arrêt
└─ cron/
   ├─ index.ts                       # Registre CRONS — le seul fichier à modifier pour ajouter une tâche
   ├─ purge-users.ts                 # comptes non vérifiés (>2 jours)
   └─ deleted-useless-session.ts     # sessions de plus de 30 jours
```

## Tâches

| Nom | Planification | Tâche |
|---|---|---|
| `purge-users` | `0 6 */2 * *` (tous les 2 jours, 06:00) | supprime les lignes `user` avec `emailVerified=false` de plus de 2 jours — lots de 500 avec pause d'1s, garde de chevauchement |
| `purge-expired-sessions` | `0 6 1 * *` (1er du mois, 06:00) | supprime les lignes `session` de plus de 30 jours — même traitement par lots et garde de chevauchement |

`CronCenter.ts` applique la planification, la journalisation et le try/catch à chaque entrée — les fichiers de tâches n'exportent que leur logique.

## Flux

```
démarrage server.ts → import CronCenter → CRONS enregistrés (Bun.cron)
→ tick → task() avec try/catch + log
→ arrêt → CronCenter.stop()
```

## Ajouter une tâche

1. Créez `src/lib/cron/my-task.ts` exportant `export async function myTask()`.
2. Ajoutez `{ name: "my-task", schedule: "…", task: myTask }` à `CRONS` dans `cron/index.ts`.
3. Rien d'autre — l'enregistrement, la journalisation, la gestion des erreurs et le retrait à l'arrêt sont automatiques.

## Ne jamais supprimer

- `CronCenter.ts` — sans lui, aucune tâche ne s'exécute
- `cron/index.ts` — le registre
- `cron/purge-users.ts` — les comptes fantômes s'accumulent indéfiniment
- `cron/deleted-useless-session.ts` — les sessions expirées s'accumulent
- `user_cron_cleanup_idx` dans `auth-schema.ts` — l'index de balayage de purge