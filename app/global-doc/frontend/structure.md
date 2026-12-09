# Structure

Real code lives in `app/web-frontend/src/` (entry: `main.tsx` at the project root).

```
src/
  routes/          # TanStack Router pages (file-based)
    __root.tsx             # theme + Tooltip + ErrorBoundary + Outlet
    _auth/login.tsx, register.tsx, verify-email.tsx, link-expired.tsx
    _dashboard.tsx         # protected layout: sidebar + breadcrumb + Outlet
    _dashboard/index.tsx   # gate: no project -> /onboarding, else -> /kanban
    _dashboard/kanban.tsx  # parent outlet
    _dashboard/kanban.index.tsx
    _dashboard/kanban.$projectSlug.tsx
    _dashboard/kanban.$projectSlug.archive.tsx
    _dashboard/kanban.$projectSlug.settings.tsx
    onboarding.tsx         # first-run wizard (skipped once a project exists)
  features/        # business areas, each with api/ + hooks/ + components/
    auth/          # login/register forms (components/ + api/)
    board/         # KanbanBoard, columns, task modals, dnd
      api/         # tasks.ts, projects.ts, workspaces.ts
      hooks/       # useTasks, useProjects, useWorkspaces, useReorderTask, useKanbanDnd, useOptimisticMutation
    archive/       # sheet, rows, groups, date helpers, dialog, api (see features/archive/README.md)
    onboarding/    # OnboardingWizard + steps/ProjectStep
    project-settings/  # project settings page + delete dialog
    settings/      # SettingsDialog, tabs/ (General, Profile, Archiving), hooks/, api/
    i18n/          # i18n setup + locales/en.json, fr.json
  layout/          # app shell only, no business logic
    sidebar/app-sidebar.tsx, nav-user.tsx, nav-projects.tsx, new-project-dialog.tsx, new-workspace-dialog.tsx
    breadcrumb/app-breadcrumb.tsx
    components/ErrorBoundary.tsx, RoutePending.tsx, RouteTransition.tsx
    components/ui/ # shadcn primitives
  shared/          # cross-feature helpers
    api/handleResponse.ts  # single JSON parse + throw + log
    api/logger.ts
    lib/client.ts          # Hono client + authClient
    lib/queryClient.ts     # global QueryClient defaults
    lib/auth-guard.ts      # resolveSession, waitForSession, handleAuthError
    lib/constants.ts, lib/schemas/
    hooks/useAuth.ts, useTheme.ts, useSyncLanguage.ts, use-mobile.ts, useAsyncHandler.ts
    utils/
```

Rule: new business code goes in `features/<area>/`. Shared UI shell goes in `layout/`. Generic helpers go in `shared/`. Never import from one feature into another; use `shared/` instead.
