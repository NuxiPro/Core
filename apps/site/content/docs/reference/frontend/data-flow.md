---
title: "Flux de données"
description: "Des wrappers légers autour de client.api.v1.*. Exemple : board/api/tasks.ts (getBoard, getTaskById, createTask, updateTask, deleteTask, moveTask), board/api/projects.ts…"
---

```
Composant -> hook (TanStack Query) -> fonction API -> client Hono -> backend
```

## 1. Client (`src/shared/lib/client.ts`)

- `client = hc<AppType>(BACKEND_API_URL)` — typé à partir du backend, `credentials: "include"`.
- `authClient = createAuthClient(...)` avec les plugins magic-link et last-login-method (`BACKEND_AUTH_URL`).
- `getActiveLanguage()` envoie la locale i18n actuelle dans l'en-tête `X-User-Language` à chaque appel ; les locales non prises en charge basculent vers `en`.
- Wrapper fetch : une erreur 401 sur `/api/v1` (sauf auth) -> `handleAuthError` vide le cache et redirige vers `/login`. Une erreur 429 -> `reportRateLimited` (politique de limitation de débit, bannière dans `layout/components/animation/`).
- Noms des variables d'environnement utilisés dans le code (les valeurs restent dans `.env`, jamais documentées ici) : `BACKEND_API_URL`, `BACKEND_AUTH_URL`.

## 2. Fonctions API (`features/*/api/*.ts`)

Des wrappers légers autour de `client.api.v1.*`. Exemples : `board/api/tasks.ts` (`getBoard`, `getTaskById`, `createTask`, `updateTask`, `deleteTask`, `moveTask`), `board/api/projects.ts`, `board/api/workspaces.ts`, `settings/api/settings.ts` (`getSettings`, `patchSettings`).

Chaque appel passe par `handleResponse(response, errorMessage, context?, schema?)` :
- lit `json()` une seule fois, retourne le corps si `ok`, sinon lève `Error(message serveur || fallback)`.
- avec un `schema` (4e argument, utilisé par ex. par les paramètres) : un corps 200 vide retourne `null`, une non-conformité de structure lève le fallback.
- journalise uniquement `{ status, context }`, jamais de données utilisateur.

## 3. Hooks (TanStack Query)

- Client global (`shared/lib/queryClient.ts`) : 10 min stale, 1 h gc, pas de refetch au focus/montage/reconnexion, 1 nouvelle tentative (retry).
- `useTasks(projectId)` : requête `["board", projectId]` -> `getBoard()`. Les mutations (ajout/mise à jour/suppression) utilisent des mises à jour optimistes via `useOptimisticMutation` + `mergeBoard`.
- `useTaskDetail(taskId)` : requête `["task", taskId]`, activée uniquement si l'ID est défini (chargement paresseux des détails).
- `useProjects()` (`["projects"]`, 1 min stale), `useWorkspaces()` (`["workspaces"]`), `useReorderTask()` + `useKanbanDnd()` (glisser-déposer).
- Paramètres : `useSettings` (état du dialogue) adossé au module `useSettingsApi` (`useSettingsQuery` / `useUpdateSettings`) sur `getSettings` / `patchSettings`.
- Les valeurs par défaut du cache peuvent être surchargées par requête : `useTasks` 2 min stale / 10 min gc, `useTaskDetail` 5 min, `useWorkspaces` 10 / 30 min.
- Authentification : `resolveSession()` pour les chargeurs de routes (route loaders), `waitForSession()` uniquement après la **déconnexion** (la navigation attend que la session soit effacée), `handleAuthError()` sur une erreur 401.

## 4. UI

- Les routes appellent les hooks, les hooks appellent les fonctions API. Les composants n'appellent jamais `client` directement.
- Les descriptions de tâches sont en **markdown** (éditeur Tiptap, chargé de manière paresseuse afin que le chunk de l'éditeur ne soit récupéré qu'à l'ouverture d'une modale). Tout HTML rendu à partir de contenu utilisateur passe d'abord par `sanitizeHtml()` (`shared/utils/sanitize.ts`, DOMPurify).
