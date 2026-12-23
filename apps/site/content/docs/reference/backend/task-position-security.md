---
title: "Sécurité de la position des tâches (V2)"
description: "Règle : le client propose l'endroit où il a déposé la tâche, le serveur décide si c'est autorisé et calcule la position. Le client n'envoie jamais de positions."
---

Règle : le client propose l'endroit où il a déposé la tâche, le serveur décide si c'est autorisé et calcule la position. Le client n'envoie jamais de positions.

## Schéma visuel

```
Navigateur (glisser-déposer)
  │  envoie uniquement : { colId, overTaskId, insertBefore }
  ▼  PATCH /api/v1/kanban/updateTaskPosition/{id}
Serveur
  │  colId = Done + mode d'archive "instant" ?
  │    → oui : archiveCard() — une transaction, la tâche quitte le tableau
  │           (même utilitaire que POST /newArchive ; mode lu en BDD,
  │           jamais depuis le client)
  ▼  200 { success, archived: true }   (pas de position : la tâche est archivée)
  │
  │    → non : MoveTask, une transaction
  │      1. la tâche existe + m'appartient ?        → sinon 404
  │      2. overTask existe + m'appartient + même projet +  → sinon 404 / 409
         même colonne cible, et pas la tâche elle-même ?
  │      3. résoudre prev/next (max 2 lignes, indexées, pas de scan de colonne)
  │      4. newPos = generateKeyBetween(prev, next)
  │         positions trop longues (>180) ? → rééquilibrage d'abord
  │      5. UPDATE ... WHERE id + userId
  │         conflit d'unicité (23505) ? → rééquilibrage + nouvel essai unique
  ▼  200 { success, archived: false, newPosition }
```

## Cas de dépôt

| Dépôt | `overTaskId` | `insertBefore` | `(prev, next)` |
|------|--------------|----------------|----------------|
| Au-dessus de la première carte | premier id | true | (null, overPos) |
| En dessous de la dernière carte | dernier id | false | (overPos, null) |
| Entre deux cartes | id survolé | true/false | (prev, overPos) / (overPos, next) |
| Colonne vide, ou dépôt sur la colonne elle-même | null | — | vide → `(null, null)` → `a0` ; non vide → ajouté après la dernière tâche |

## Coût

Un déplacement normal = 4 opérations indexées (valider la tâche, valider `overTask`, résoudre le voisin, mettre à jour). Aucun scan complet de colonne. Le rééquilibrage (réécriture compacte des positions) n'a lieu que lorsque les clés deviennent trop longues ou en cas de conflit d'unicité.

## Pourquoi pas des positions calculées côté client

Une position envoyée par le client pourrait référencer la tâche d'un autre utilisateur et déplacer des cartes dans la colonne de quelqu'un d'autre. La propriété est vérifiée côté serveur sur chaque ID (`WHERE id + userId`, vérification du même projet), de sorte que les IDs volés retournent 404/409.

## Contrat

`PATCH /api/v1/kanban/updateTaskPosition/{id}` — corps `{ colId, overTaskId: uuid|null, insertBefore: boolean }` → 200 `{ success, archived, newPosition? }` (`archived: true` en mode d'archivage instantané lors d'un dépôt dans Done, alors `newPosition` est absent), sinon 400/401/403/404/409/500.