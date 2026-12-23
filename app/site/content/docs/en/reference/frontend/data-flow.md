---
title: "Data flow"
description: "Thin wrappers around client.api.v1.*. Example: board/api/tasks.ts (getBoard, getTaskById, createTask, updateTask, deleteTask, moveTask), board/api/projects.ts…"
---

```
Component -> hook (TanStack Query) -> api function -> Hono client -> backend
```

## 1. Client (`src/shared/lib/client.ts`)

- `client = hc<AppType>(BACKEND_API_URL)` — typed from the backend, `credentials: "include"`.
- `authClient = createAuthClient(...)` with the magic-link and last-login-method plugins (`BACKEND_AUTH_URL`).
- `getActiveLanguage()` sends the current i18n locale as `X-User-Language` on every call; unsupported locales fall back to `en`.
- Fetch wrapper: 401 on `/api/v1` (except auth) -> `handleAuthError` clears the cache and redirects `/login`. 429 -> `reportRateLimited` (rate-limit policy, banner in `layout/components/animation/`).
- Env names used in code (values stay in `.env`, never documented here): `BACKEND_API_URL`, `BACKEND_AUTH_URL`.

## 2. API functions (`features/*/api/*.ts`)

Thin wrappers around `client.api.v1.*`. Example: `board/api/tasks.ts` (`getBoard`, `getTaskById`, `createTask`, `updateTask`, `deleteTask`, `moveTask`), `board/api/projects.ts`, `board/api/workspaces.ts`, `settings/api/settings.ts` (`getSettings`, `patchSettings`).

Every call goes through `handleResponse(response, errorMessage, context?, schema?)`:
- reads `json()` once, returns body if `ok`, else throws `Error(server message || fallback)`.
- with a `schema` (4th argument, used e.g. by settings): an empty 200 body returns `null`, a shape mismatch throws the fallback.
- logs only `{ status, context }`, never user data.

## 3. Hooks (TanStack Query)

- Global client (`shared/lib/queryClient.ts`): 10 min stale, 1 h gc, no refetch on focus/mount/reconnect, 1 retry.
- `useTasks(projectId)`: query `["board", projectId]` -> `getBoard()`. Mutations (add/update/delete) use optimistic updates via `useOptimisticMutation` + `mergeBoard`.
- `useTaskDetail(taskId)`: query `["task", taskId]`, enabled only if the id is set (lazy detail load).
- `useProjects()` (`["projects"]`, 1 min stale), `useWorkspaces()` (`["workspaces"]`), `useReorderTask()` + `useKanbanDnd()` (drag & drop).
- Settings: `useSettings` (dialog state) backed by the `useSettingsApi` module (`useSettingsQuery` / `useUpdateSettings`) over `getSettings` / `patchSettings`.
- Cache defaults can be overridden per query: `useTasks` 2 min stale / 10 min gc, `useTaskDetail` 5 min, `useWorkspaces` 10 / 30 min.
- Auth: `resolveSession()` for route loaders, `waitForSession()` only after **sign-out** (navigation waits for the session to clear), `handleAuthError()` on 401.

## 4. UI

- Routes call hooks, hooks call api functions. Components never call `client` directly.
- Task descriptions are **markdown** (Tiptap editor, lazy-loaded so the editor chunk is only fetched when a modal opens). Any HTML rendered from user content goes through `sanitizeHtml()` (`shared/utils/sanitize.ts`, DOMPurify) first.
