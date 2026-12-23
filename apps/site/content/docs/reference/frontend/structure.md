---
title: "Structure"
description: "Le code réel réside dans app/web-frontend/src/ (entrée : main.tsx à la racine du projet)."
---

Le code réel réside dans `app/web-frontend/src/` (entrée : `main.tsx` à la racine du projet).

```
src/
  routes/                # Pages TanStack Router (basées sur les fichiers)
    __root.tsx           # thème + ErrorBoundary + Outlet (TooltipProvider réside dans _dashboard.tsx)
    _auth/               # login, register, verify-email, link-expired
    _dashboard.tsx       # mise en page protégée : resolveSession, barre latérale + fil d'Ariane
    _dashboard/index.tsx # porte : aucun projet -> /onboarding, sinon -> /p
    _dashboard/p*        # tableau, feuille d'archive, paramètres du projet (par slug de projet)
    onboarding.tsx       # assistant de premier lancement (ignoré dès qu'un projet existe)
  features/              # domaines métier — le nouveau code métier va ici
    auth/                # LoginForm (lien magique + Google/GitHub), MagicLinkSent, API de session — pas de formulaire d'inscription : /register redirige vers /login
    board/               # kanban : api/ (tasks, projects, workspaces), hooks/ (query + dnd),
                         # components/ (board, columns, task modals, md-editor), types/,
                         # constants.ts, WorkspaceSelectionProvider
    archive/             # feuille d'archive : 7 fichiers, voir son propre README.md
    onboarding/          # OnboardingWizard + steps/ProjectStep
    project-settings/    # renommer + supprimer un projet
    settings/            # dialogue des paramètres : onglets Général + Profil (élément Archivage désactivé, "en développement"), hooks/, api/
    i18n/                # configuration i18n + locales/en.json, fr.json
  layout/                # coquille de l'application uniquement, aucune logique métier
    sidebar/             # nav, dialogues new-project / new-workspace
    breadcrumb/
    components/          # ErrorBoundary, animation/ (loader, bannière de limitation de débit),
                         # ui/ (primitives shadcn), tiptap-kit/ (kit UI éditeur intégré)
    hook/                # use-mobile, use-tiptap-editor, breakpoints, menu navigation
  shared/                # utilitaires transversaux entre fonctionnalités
    api/handleResponse.ts  # analyse JSON unique + levée d'erreur + log
    lib/                   # client Hono, queryClient, auth-guard, constants, schemas, tiptap-utils
    hooks/                 # useAuth, useTheme, useSyncLanguage, useAsyncHandler
    utils/                 # sanitize.ts (DOMPurify — XSS), utils.ts
```

Règles :

- Le nouveau code métier va dans `features/<area>/`, la coquille de l'application dans `layout/`, les utilitaires génériques dans `shared/`. N'importez jamais d'une fonctionnalité vers une autre.
- Certains dossiers de fonctionnalités contiennent leur propre `README.md` (archive, board/components, board/hooks) — lisez-le avant de toucher à cette zone.
- Le localStorage ne conserve que trois choses : l'ID de l'espace de travail sélectionné (`WorkspaceSelectionProvider`, clé `nuxipro.selectedWorkspaceId`), le thème et la langue i18n. Les portes d'accès (gates) et l'état d'onboarding ne sont jamais stockés côté client.
