---
title: "Initialisation du compte"
description: "Les nouveaux comptes reçoivent leurs lignes par défaut en une seule passe, juste après la création. Aucune action utilisateur, aucun drapeau côté client, aucune nouvelle tentative."
---

Les nouveaux comptes reçoivent leurs lignes par défaut en une seule passe, juste après la création. Aucune action utilisateur, aucun drapeau côté client, aucune nouvelle tentative.

## Où cela s'exécute

`src/auth.ts` → `databaseHooks.user.create.after` (better-auth), exactement une fois par compte :

```
utilisateur créé
   → resolveSeedLanguage()        # InitUserAccount/user-language.ts — réserve magic-link → état OAuth → repli
   → seedAccountDefaults()        # InitUserAccount/seed.ts
        await Promise.all([
          StepDefaultSettings(user),    # user_setting : langue + thème (onConflictDoNothing)
          StepDefaultWorkspace(user),   # workspace "My Workspace" : id: uuid(), nom fixe
        ])
   → catch dans auth.ts : journaliser l'erreur, ne jamais bloquer la connexion
```

## Règles

- **Un seul `await`** : les étapes ciblent des tables différentes et sont indépendantes → `Promise.all`, pas `allSettled` — un échec doit atteindre le `catch` de l'appelant et être effectivement journalisé.
- **Fournir l'`id` vous-même** : `workspace.id` est `notNull` sans valeur par défaut dans le schéma — utilisez `uuid()` depuis `@backend/utils/uuid` (UUID v7).
- **Les valeurs fixes sont des constantes** : le nom de l'espace de travail par défaut (`"My Workspace"`) relève du design, pas d'une entrée utilisateur — aucun paramètre pour cela.
- **S'exécute une seule fois**, donc aucune gestion de conflit au-delà de `onConflictDoNothing` sur les paramètres.

## Ajouter une valeur par défaut

1. Écrivez `StepDefaultX(user)` dans `src/logique/InitUserAccount/01-ensure-default-data.ts`.
2. Ajoutez-la au tableau `Promise.all` dans `seed.ts`.
3. Rien d'autre — le `catch` de `auth.ts` journalise déjà les échecs.

## Limite connue

Le hook ne s'exécute qu'à la création du compte — une étape échouée n'est jamais réessayée. La ligne `user_setting` est l'exception : `getSetting` la recrée au premier GET si elle est manquante. Un espace de travail ou un projet manquant n'est jamais réparé automatiquement : la correction passe par une insertion manuelle ou un re-seed.