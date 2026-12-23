---
title: "Disabled features"
description: "Everything commented out on purpose (never deleted) across backend and frontend. Each entry says where the code lives, why it is off, and how to turn it back…"
---

Everything commented out on purpose (never deleted) across backend and frontend. Each entry says where the code lives, why it is off, and how to turn it back on.

Rule of the house: **comment, don't delete.** Every disabled block carries an English comment saying it is off until the feature ships.

## 1. Email notifications — blocked on both sides

Backend (`app/backend/`):

- `src/routes/setting/setting.shemas.ts` — `emailNotifications` commented in `GetSetting`.
- `src/routes/setting/controler/getSetting.ts` — the `select` field is commented too.

One place drives everything: `patchSetting = GetSetting.partial()`, so commenting the field in `GetSetting` closes **GET and PATCH** at once. Zod strips unknown keys, so a client sending `emailNotifications` is ignored silently — the column is never written.

Frontend (`app/web-frontend/src/features/settings/`):

| File | What is commented |
| --- | --- |
| `components/tabs/GeneralTab.tsx` | The whole Notifications card (`<section>`) + the `emailNotifications` / `setEmailNotifications` props (interface and destructuring) |
| `components/SettingsDialog.tsx` | The two props passed to `<GeneralTab>` |
| `hooks/useSettings.ts` | `saveSettings({ emailNotifications: v })` — the toggle no longer PATCHes |
| `api/settings.ts` | `emailNotifications` in `SettingsPatchSchema` (never sent); GET side is `.optional()` |
| `types.ts` | `emailNotifications?: boolean \| undefined` |
| `hooks/__tests__/useSettings.test.ts` | The assertion checking the PATCH was sent |

Kept for restore: i18n keys `settings.general.emailNotifications` / `...Desc` (en + fr), local state and setter in `useSettings`.

## 2. Archive settings (`archiveMode`, `archiveDelayDays`) — in development (archive server, Étape 4)

Backend (`app/backend/`):

- `setting.shemas.ts` — both fields commented in `GetSetting` → GET and PATCH closed in one edit.
- `getSetting.ts` — both `select` fields commented (`// this feature is not ready`).

Frontend (`app/web-frontend/`):

- `settings/api/settings.ts` — PATCH fields removed from the schema; GET fields `.optional()`.
- `settings/types.ts` — fields optional (`| undefined`, required by `exactOptionalPropertyTypes`).
- `settings/hooks/useSettings.ts` — read guards `?? "instant"` / `?? null`.
- `settings/components/SettingsNavigation.tsx` — Archiving nav item disabled (`soon: true`: gray, not clickable, "In development" badge). `ArchivingTab` itself is untouched and ready to re-enable.
- `features/onboarding/OnboardingWizard.tsx` — the dead `patchSettings({ archiveMode: "instant" })` call was removed (it was already a no-op in DB).

**Not disabled:** the DB columns and `src/logique/archive/archive-card.ts` still read `user_setting` directly (fallback `?? "instant"`), so auto-archiving keeps working. Only the API surface is hidden — clients cannot write `archiveMode: "time"` to disable it.

## 3. Theme contract note (not a disable)

The DB enum `theme` is `["light", "dark"]` — no `"system"`. `useTheme.setTheme` resolves `system` → concrete (`light`/`dark`) before the PATCH, while localStorage keeps `"system"` as the UI value and `matchMedia` follows OS changes live. Don't send `"system"` on the wire.

## 4. UI-only "In development" badges

- `settings/components/tabs/ProfileTab.tsx` — pill on the Account security card (`common.inDevelopment`).
- `settings/components/SettingsNavigation.tsx` — badge on the Archiving item (`settings.archiving.timeModeStatus`).
- Both i18n keys exist in en + fr.

## Re-enabling a feature

1. Backend: uncomment the field in `GetSetting` **and** the `select` field in `getSetting.ts` (one `GetSetting` edit covers GET + PATCH).
2. Frontend: uncomment the `SettingsPatchSchema` field, the UI block, the `saveSettings` call and the test assertion.
3. Keep the GET side `.optional()` until the backend actually sends the field — `handleResponse` **throws** on a strict-parse failure and would break the whole Settings dialog.
4. Verify: `bunx biome lint <touched files>` → `bun typecheck` (from `app/web-frontend`) → `bunx vitest run src/features/settings src/features/i18n/__tests__/i18n-parity.test.ts` → `bun test` (backend, 34 tests).
