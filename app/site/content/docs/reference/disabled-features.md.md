---
title: "Fonctionnalités désactivées"
description: "Tout ce qui est commenté volontairement (jamais supprimé) côté backend et frontend. Chaque entrée indique où se trouve le code, pourquoi il est désactivé et comment le réactiver…"
---

Tout ce qui est commenté volontairement (jamais supprimé) côté backend et frontend. Chaque entrée indique où se trouve le code, pourquoi il est désactivé et comment le réactiver.

Règle de la maison : **commentez, ne supprimez pas.** Chaque bloc désactivé comporte un commentaire en anglais indiquant qu'il est désactivé jusqu'au déploiement de la fonctionnalité.

## 1. Notifications par e-mail — bloquées des deux côtés

Backend (`app/backend/`) :

- `src/routes/setting/setting.shemas.ts` — `emailNotifications` commenté dans `GetSetting`.
- `src/routes/setting/controler/getSetting.ts` — le champ `select` est également commenté.

Un seul endroit pilote tout : `patchSetting = GetSetting.partial()`, donc commenter le champ dans `GetSetting` ferme **GET et PATCH** d'un seul coup. Zod supprime les clés inconnues, ainsi un client envoyant `emailNotifications` est ignoré silencieusement — la colonne n'est jamais écrite.

Frontend (`app/web-frontend/src/features/settings/`) :

| Fichier | Ce qui est commenté |
| --- | --- |
| `components/tabs/GeneralTab.tsx` | Toute la carte Notifications (`<section>`) + les props `emailNotifications` / `setEmailNotifications` (interface et déstructuration) |
| `components/SettingsDialog.tsx` | Les deux props passées à `<GeneralTab>` |
| `hooks/useSettings.ts` | `saveSettings({ emailNotifications: v })` — l'interrupteur (toggle) ne fait plus de PATCH |
| `api/settings.ts` | `emailNotifications` dans `SettingsPatchSchema` (jamais envoyé) ; le côté GET est `.optional()` |
| `types.ts` | `emailNotifications?: boolean \| undefined` |
| `hooks/__tests__/useSettings.test.ts` | L'assertion vérifiant que le PATCH a été envoyé |

Conservés pour la restauration : les clés i18n `settings.general.emailNotifications` / `...Desc` (en + fr), l'état local et le setter dans `useSettings`.

## 2. Paramètres d'archivage (`archiveMode`, `archiveDelayDays`) — en développement (serveur d'archive, Étape 4)

Backend (`app/backend/`) :

- `setting.shemas.ts` — les deux champs commentés dans `GetSetting` → GET et PATCH fermés en une seule modification.
- `getSetting.ts` — les deux champs `select` commentés (`// this feature is not ready`).

Frontend (`app/web-frontend/`) :

- `settings/api/settings.ts` — champs PATCH retirés du schéma ; champs GET en `.optional()`.
- `settings/types.ts` — champs optionnels (`| undefined`, requis par `exactOptionalPropertyTypes`).
- `settings/hooks/useSettings.ts` — gardes de lecture `?? "instant"` / `?? null`.
- `settings/components/SettingsNavigation.tsx` — élément de navigation Archivage désactivé (`soon: true` : grisé, non cliquable, badge « En développement »). `ArchivingTab` lui-même n'est pas touché et est prêt à être réactivé.
- `features/onboarding/OnboardingWizard.tsx` — l'appel mort `patchSettings({ archiveMode: "instant" })` a été supprimé (c'était déjà un no-op en base de données).

**Non désactivé :** les colonnes de la base de données et `src/logique/archive/archive-card.ts` lisent toujours `user_setting` directement (valeur de repli `?? "instant"`), donc l'archivage automatique continue de fonctionner. Seule la surface d'API est masquée — les clients ne peuvent pas écrire `archiveMode: "time"` pour le désactiver.

## 3. Note sur le contrat du thème (pas une désactivation)

L'énumération `theme` en base de données est `["light", "dark"]` — pas de `"system"`. `useTheme.setTheme` résout `system` → valeur concrète (`light`/`dark`) avant le PATCH, tandis que le localStorage conserve `"system"` comme valeur d'interface utilisateur et que `matchMedia` suit les changements du système d'exploitation en direct. N'envoyez pas `"system"` sur le réseau.

## 4. Badges « En développement » uniquement dans l'UI

- `settings/components/tabs/ProfileTab.tsx` — pastille sur la carte Sécurité du compte (`common.inDevelopment`).
- `settings/components/SettingsNavigation.tsx` — badge sur l'élément Archivage (`settings.archiving.timeModeStatus`).
- Les deux clés i18n existent en en + fr.

## Réactiver une fonctionnalité

1. Backend : décommentez le champ dans `GetSetting` **et** le champ `select` dans `getSetting.ts` (une seule modification dans `GetSetting` couvre GET + PATCH).
2. Frontend : décommentez le champ dans `SettingsPatchSchema`, le bloc UI, l'appel `saveSettings` et l'assertion de test.
3. Gardez le côté GET en `.optional()` jusqu'à ce que le backend envoie réellement le champ — `handleResponse` **lève une erreur** en cas d'échec de l'analyse stricte et casserait l'ensemble de la boîte de dialogue des paramètres.
4. Vérifiez : `bunx biome lint <fichiers modifiés>` → `bun typecheck` (depuis `app/web-frontend`) → `bunx vitest run src/features/settings src/features/i18n/__tests__/i18n-parity.test.ts` → `bun test` (backend, 34 tests).
