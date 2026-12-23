---
title: "Frontend"
description: "Application web dans app/web-frontend/. React + Vite + TanStack Router + TanStack Query + client Hono RPC."
---

Application web dans `app/web-frontend/`. React + Vite + TanStack Router + TanStack Query + client Hono RPC.

## Stack

- React 19, Vite, Tailwind, shadcn/ui
- TanStack Router (basé sur les fichiers, voir `src/routes/`), TanStack Query
- Client Hono (`hc<AppType>`) pour des appels API typés, `better-auth` pour la session
- react-hook-form + zod pour les formulaires, i18next (en/fr), dnd-kit pour le glisser-déposer
- Tiptap v3 pour l'éditeur de description des tâches (markdown, chargement paresseux), DOMPurify pour le nettoyage HTML

## Exécution

```bash
bun install
bun run dev        # serveur de dev sur :8787, proxy /api vers le backend sur :8080
bun run build
bun run typecheck
bun run lint
bun run test:run
```

Point d'entrée : `main.tsx` (racine du projet) → QueryClientProvider + RouterProvider.

## Documentation

- [`structure.md`](./structure.md) — dossiers et où placer le code
- [`data-flow.md`](./data-flow.md) — client API -> hooks -> UI
- [`features.md`](./features.md) — authentification, tableau, espaces de travail/projets, archive, onboarding, paramètres, paramètres du projet, i18n
