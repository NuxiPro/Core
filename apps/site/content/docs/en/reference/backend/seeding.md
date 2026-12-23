---
title: "Account seeding"
description: "New accounts get their default rows in one shot, right after creation. No user action, no client-side flag, no retry."
---

New accounts get their default rows in one shot, right after creation. No user action, no client-side flag, no retry.

## Where it runs

`src/auth.ts` → `databaseHooks.user.create.after` (better-auth), exactly once per account:

```
user created
   → resolveSeedLanguage()        # InitUserAccount/user-language.ts — magic-link stash → OAuth state → fallback
   → seedAccountDefaults()        # InitUserAccount/seed.ts
        await Promise.all([
          StepDefaultSettings(user),    # user_setting: language + theme (onConflictDoNothing)
          StepDefaultWorkspace(user),   # workspace "My Workspace": id: uuid(), fixed name
        ])
   → catch in auth.ts: log the error, never block the sign-in
```

## Rules

- **One `await`**: the steps target different tables and are independent → `Promise.all`, not `allSettled` — a failure must reach the caller's catch and actually get logged.
- **Provide `id` yourself**: `workspace.id` is `notNull` with no default in the schema — use `uuid()` from `@backend/utils/uuid` (UUID v7).
- **Fixed values are constants**: the default workspace name (`"My Workspace"`) is design, not user input — no parameter for it.
- **Runs once**, so no conflict handling beyond `onConflictDoNothing` on settings.

## Add a default

1. Write `StepDefaultX(user)` in `src/logique/InitUserAccount/01-ensure-default-data.ts`.
2. Add it to the `Promise.all` array in `seed.ts`.
3. Nothing else — the auth.ts catch already logs failures.

## Known gap

The hook runs only at account creation — a failed step is never retried. The `user_setting` row is the exception: `getSetting` re-creates it on the first GET if it is missing. A missing workspace or project is never repaired automatically: the fix is a manual insert or a re-seed.
