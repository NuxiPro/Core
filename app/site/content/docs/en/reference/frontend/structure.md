---
title: "Structure"
description: "Real code lives in app/web-frontend/src/ (entry: main.tsx at the project root)."
---

Real code lives in `app/web-frontend/src/` (entry: `main.tsx` at the project root).

```
src/
  routes/                # TanStack Router pages (file-based)
    __root.tsx           # theme + ErrorBoundary + Outlet (TooltipProvider lives in _dashboard.tsx)
    _auth/               # login, register, verify-email, link-expired
    _dashboard.tsx       # protected layout: resolveSession, sidebar + breadcrumb
    _dashboard/index.tsx # gate: no project -> /onboarding, else -> /p
    _dashboard/p*        # board, archive sheet, project settings (per project slug)
    onboarding.tsx       # first-run wizard (skipped once a project exists)
  features/              # business areas — new business code goes here
    auth/                # LoginForm (magic link + Google/GitHub), MagicLinkSent, session API — no register form: /register redirects to /login
    board/               # kanban: api/ (tasks, projects, workspaces), hooks/ (query + dnd),
                         # components/ (board, columns, task modals, md-editor), types/,
                         # constants.ts, WorkspaceSelectionProvider
    archive/             # archive sheet: 7 files, see its own README.md
    onboarding/          # OnboardingWizard + steps/ProjectStep
    project-settings/    # rename + delete a project
    settings/            # settings dialog: tabs General + Profile (Archiving nav item disabled, "in development"), hooks/, api/
    i18n/                # i18n setup + locales/en.json, fr.json
  layout/                # app shell only, no business logic
    sidebar/             # nav, new-project / new-workspace dialogs
    breadcrumb/
    components/          # ErrorBoundary, animation/ (loader, rate-limit banner),
                         # ui/ (shadcn primitives), tiptap-kit/ (vendored editor UI kit)
    hook/                # use-mobile, use-tiptap-editor, breakpoints, menu navigation
  shared/                # cross-feature helpers
    api/handleResponse.ts  # single JSON parse + throw + log
    lib/                   # Hono client, queryClient, auth-guard, constants, schemas, tiptap-utils
    hooks/                 # useAuth, useTheme, useSyncLanguage, useAsyncHandler
    utils/                 # sanitize.ts (DOMPurify — XSS), utils.ts
```

Rules:

- New business code goes in `features/<area>/`, app shell in `layout/`, generic helpers in `shared/`. Never import from one feature into another.
- Some feature folders carry their own `README.md` (archive, board/components, board/hooks) — read it before touching that area.
- localStorage holds three things only: the selected workspace id (`WorkspaceSelectionProvider`, key `nuxipro.selectedWorkspaceId`), the theme, and the i18n language. Gates and onboarding state are never stored client-side.
