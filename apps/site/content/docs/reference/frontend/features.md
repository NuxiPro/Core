---
title: "Fonctionnalités"
---

## Authentification (`features/auth/`, `routes/_auth/`)

- Pages : `/login`, `/verify-email`, `/link-expired`. `/register` existe mais redirige uniquement vers `/login` : l'inscription est fusionnée dans le flux magic-link (pas de formulaire de mot de passe). Les formulaires utilisent react-hook-form + zod (`shared/lib/schemas/auth-schemas.ts`).
- Méthodes de connexion : lien magique (magic link), Google et GitHub (boutons sociaux dans `LoginForm`, `callbackURL: /onboarding`). En production, elles se trouvent derrière le portail temporaire oauth2-proxy (voir `../infra/deployment.md`).
- Session provenant de `authClient.useSession`. Le chargeur (loader) de la mise en page protégée `_dashboard.tsx` appelle `resolveSession()`, et redirige vers `/login` si null.
- Après la **déconnexion**, l'interface attend avec `waitForSession()` avant de naviguer ; la connexion navigue directement (lien magique → `/onboarding`).

## Tableau / Kanban (`features/board/`, `routes/_dashboard/p*`)

- Le tableau est par projet : `/p` -> premier projet, `/p/:projectSlug` -> un tableau, `/p/:projectSlug/archive` -> tâches archivées, `/p/:projectSlug/settings` -> paramètres du projet.
- Le segment d'URL est `p`, pas `kanban` : le mot board reste hors de la barre d'adresse. `app-sidebar.tsx` relit le slug avec `/\/p\/([^/]+)/`.
- Déplacement = `moveTask(id, { colId, overTaskId, insertBefore })`. Le client valide le format de `colId`/`overTaskId`, le serveur calcule la position (contrat dans `task-position-security.md` côté backend).
- La liste utilise des résumés de tâches légers ; la modale de détail charge la tâche complète de manière paresseuse (`useTaskDetail`).
- Les descriptions de tâches sont en markdown, éditées avec un éditeur Tiptap chargé de manière paresseuse ; le HTML rendu est nettoyé avec DOMPurify (`shared/utils/sanitize.ts`).
- `WorkspaceSelectionProvider` conserve l'espace de travail actuel dans le contexte et le localStorage (`nuxipro.selectedWorkspaceId`). Le localStorage conserve également le thème et la langue — voir `structure.md`.

## Espaces de travail & Projets (`board/api/workspaces.ts`, `board/api/projects.ts`)

- Porte du chargeur `/` : **aucun projet -> `/onboarding`, sinon -> `/p`**. Dérivé uniquement de l'API (`getProjects()`), jamais du localStorage — identique sur tous les navigateurs et impossible à effacer par accident.
- La barre latérale liste les projets (`nav-projects.tsx`), création via `new-project-dialog.tsx` ; `new-workspace-dialog.tsx` crée des espaces de travail supplémentaires à la demande.

## Archive (`features/archive/`)

- Une feuille par projet (`/p/:projectSlug/archive`), clé de cache `["archived", projectId]`.
- Fichiers : `ArchivePage` (orchestration), `ArchiveRow` (lignes + retour visuel de restauration), `GroupHeader`, `ArchiveListSkeleton`, `archive-dates.ts` (utilitaires de regroupement/filtrage), `ArchiveTaskDialog`, `api/ArchiveApi.ts`. Détails dans `features/archive/README.md`.
- Contrat de restauration : `onRestore(id)` retourne une promesse (la ligne affiche le squelette de tâche du tableau, puis un instant ✓), `onRestoreSettled()` invalide `["archived", projectId]` + `["board", projectId]` **après** l'instant de confirmation — ne déplacez jamais l'invalidation dans `onRestore`.

## Intégration / Onboarding (`features/onboarding/`, `routes/onboarding.tsx`)

- Porte : les chargeurs de routes envoient les utilisateurs ayant **0 projet** vers `/onboarding` et l'ignorent dès qu'un projet existe (voir Espaces de travail & Projets ci-dessus).
- `OnboardingWizard` + `steps/ProjectStep` : nommer le premier projet → récupère l'espace de travail par défaut pré-rempli → `createProject` → met en cache `["projects"]` → `/p`. (Il ne modifie plus `archiveMode` — cet appel a été supprimé, voir `../disabled-features.md`.)

## Paramètres du projet (`features/project-settings/`)

- `/p/:projectSlug/settings` : renommer le projet (`updateProject`) et la zone de danger (`DeleteProjectDialog`). Les mises à jour transitent par le cache `["projects"]`.

## Paramètres (`features/settings/`)

- `SettingsDialog` avec les onglets Général + Profil (l'élément de navigation Archivage est désactivé avec un badge « En développement ») + `hooks/useSettings.ts` + `api/settings.ts` (`getSettings` / `patchSettings` sur la ligne `user_setting`). Thème via `useTheme`, synchronisation de la langue via `useSyncLanguage`.

## Retour sur limitation de débit (`layout/components/animation/`)

- Les réponses 429 déclenchent un événement client ; `rate-limit-policy.ts` décide du délai (backoff), `rate-limit-banner.tsx` l'affiche. Aucune gestion par requête dans les composants.

## i18n (`features/i18n/`)

- `i18next` + détecteur de navigateur, repli sur `en`, `fr` disponible. Synchronisé avec les paramètres utilisateur après la connexion.
