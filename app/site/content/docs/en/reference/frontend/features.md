---
title: "Features"
---

## Auth (`features/auth/`, `routes/_auth/`)

- Pages: `/login`, `/verify-email`, `/link-expired`. `/register` exists but only redirects to `/login`: registration is fused into the magic-link flow (no password form). Forms use react-hook-form + zod (`shared/lib/schemas/auth-schemas.ts`).
- Sign-in methods: magic link, Google and GitHub (social buttons in `LoginForm`, `callbackURL: /onboarding`). In production these sit behind the temporary oauth2-proxy gate (see `../infra/deployment.md`).
- Session from `authClient.useSession`. Protected layout `_dashboard.tsx` loader calls `resolveSession()`, redirects to `/login` if null.
- After **sign-out** the UI waits with `waitForSession()` before navigating; sign-in navigates directly (magic link → `/onboarding`).

## Board / Kanban (`features/board/`, `routes/_dashboard/p*`)

- Board is per project: `/p` -> first project, `/p/:projectSlug` -> one board, `/p/:projectSlug/archive` -> archived tasks, `/p/:projectSlug/settings` -> project settings.
- The URL segment is `p`, not `kanban`: the board word stays out of the address bar. `app-sidebar.tsx` reads the slug back with `/\/p\/([^/]+)/`.
- Move = `moveTask(id, { colId, overTaskId, insertBefore })`. Client validates `colId`/`overTaskId` format, server computes position (contract in backend `task-position-security.md`).
- List uses light task summaries; the detail modal lazy-loads the full task (`useTaskDetail`).
- Task descriptions are markdown, edited with a lazy-loaded Tiptap editor; rendered HTML is sanitized with DOMPurify (`shared/utils/sanitize.ts`).
- `WorkspaceSelectionProvider` keeps the current workspace in context and localStorage (`nuxipro.selectedWorkspaceId`). localStorage also holds theme and language — see `structure.md`.

## Workspaces & Projects (`board/api/workspaces.ts`, `board/api/projects.ts`)

- `/` loader gate: **no project -> `/onboarding`, else -> `/p`**. Derived from the API only (`getProjects()`), never from localStorage — identical on every browser and impossible to clear by accident.
- Sidebar lists projects (`nav-projects.tsx`), create via `new-project-dialog.tsx`; `new-workspace-dialog.tsx` creates extra workspaces on demand.

## Archive (`features/archive/`)

- One sheet per project (`/p/:projectSlug/archive`), cache key `["archived", projectId]`.
- Files: `ArchivePage` (orchestration), `ArchiveRow` (rows + restore feedback), `GroupHeader`, `ArchiveListSkeleton`, `archive-dates.ts` (grouping/filter helpers), `ArchiveTaskDialog`, `api/ArchiveApi.ts`. Details in `features/archive/README.md`.
- Restore contract: `onRestore(id)` returns a promise (row shows the board's task skeleton, then a ✓ beat), `onRestoreSettled()` invalidates `["archived", projectId]` + `["board", projectId]` **after** the confirmation beat — never move the invalidation into `onRestore`.

## Onboarding (`features/onboarding/`, `routes/onboarding.tsx`)

- Gate: the route loaders send users with **0 projects** to `/onboarding` and skip it once a project exists (see Workspaces & Projects above).
- `OnboardingWizard` + `steps/ProjectStep`: name the first project → fetches the seeded default workspace → `createProject` → caches `["projects"]` → `/p`. (It no longer patches `archiveMode` — that call was removed, see `../disabled-features.md`.)

## Project settings (`features/project-settings/`)

- `/p/:projectSlug/settings`: rename the project (`updateProject`) and the danger zone (`DeleteProjectDialog`). Updates flow through the `["projects"]` cache.

## Settings (`features/settings/`)

- `SettingsDialog` with tabs General + Profile (the Archiving nav item is disabled with an "In development" badge) + `hooks/useSettings.ts` + `api/settings.ts` (`getSettings` / `patchSettings` on the `user_setting` row). Theme via `useTheme`, language sync via `useSyncLanguage`.

## Rate limit feedback (`layout/components/animation/`)

- 429 responses dispatch a client event; `rate-limit-policy.ts` decides the backoff, `rate-limit-banner.tsx` shows it. No per-request handling in components.

## i18n (`features/i18n/`)

- `i18next` + browser detector, `en` fallback, `fr` available. Synced to user settings after login.
