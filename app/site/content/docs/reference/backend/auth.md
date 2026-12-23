---
title: "Authentification"
description: "Config : src/auth.ts (better-auth + adaptateur Drizzle, PostgreSQL). Tables : user, session, account, verification (suppression en cascade FK — supprimer un utilisateur supprime les sessions + comptes)"
---

## Méthodes de connexion

- E-mail + mot de passe (min 8 caractères).
- Lien magique / Magic-link (e-mail en production ; en dev local l'URL est affichée dans le terminal — voir ci-dessous). Le jeton expire après 15 minutes.
- Google OAuth et GitHub OAuth — chacun est activé uniquement lorsque ses valeurs d'environnement `*_CLIENT_ID` / `*_CLIENT_SECRET` sont présentes.

## Vérification

- Les liens expirent après 1 heure, connexion automatique après vérification, redirection vers `/onboarding`.
- Les utilisateurs non vérifiés depuis plus de 2 jours sont purgés par le cron (voir `cron.md`).
- Les sessions durent 7 jours.

## Développement local

- `NODE_ENV === "development"` → l'URL du lien magique est affichée dans le terminal du backend (`[Magic Link] <url>`) et **aucun e-mail n'est envoyé** (`auth.ts` retourne immédiatement). Copiez l'URL depuis le terminal et ouvrez-la — aucun compte e-mail ni clé API nécessaire. Tout autre `NODE_ENV` envoie l'e-mail à la place.

## Gardes et limites

- `/auth/*` va directement vers le gestionnaire better-auth. Les routes métier passent par `authGuard` : 401 non authentifié, 403 e-mail non vérifié (voir `data-flow.md`).
- Limitation de débit better-auth : 20 requêtes / 2 min (protection contre la force brute) ; `/sign-in/magic-link` est plus strict — 5 requêtes / 60 s. Les routes métier ont leur propre limiteur par utilisateur (`rate-limiting.md`).
- IP client provenant de `x-forwarded-for` (compatible proxy), utilisée par la limitation de débit.

## Rôles

`src/permissions.ts` définit trois rôles sur les déclarations de contrôle d'accès (workspace, project, task, archive, billing, setting, user) :

- `admin` — tout, plus `user: manage`.
- `user` — CRUD complet sur son propre workspace/project/task/archive/billing/setting ; pas de gestion d'utilisateurs.
- `restricted` — compte gelé (par ex. solde impayé) : `workspace` en lecture seule ; `project`, `task`, `archive` conservent `read` + `delete` ; `billing` conserve `read` + `update` ; `setting` conserve `read`/`update`/`delete`.

Les routes s'y abonnent avec `requirePermission(...)` (`src/lib/auth-middleware.ts`) ; le rôle provient de la session en base de données et est traité comme une entrée non fiable (valeur inconnue = refusé).

## Règle de propriété

Chaque requête de tâche/projet est restreinte à `WHERE id + userId` (+ vérification du même projet lors des déplacements). Un utilisateur ne peut jamais lire ni modifier les données d'un autre utilisateur, même avec un ID valide.