---
title: "Limitation de débit"
description: "Trois couches, chacune ayant un rôle différent. Les réglages se trouvent dans src/lib/rate-limiting/rate-limit-config.ts."
---

Trois couches, chacune ayant un rôle différent. Les réglages se trouvent dans `src/lib/rate-limiting/rate-limit-config.ts`.

## Couches

| Couche | Où | Protège contre |
|---|---|---|
| better-auth intégré | `/auth/*` | force brute à la connexion (config dans `src/auth.ts`, 20 req / 2 min) |
| `apiRateLimit()` | routes métier, **après** `authGuard` | abus d'API par utilisateur |
| `securityAlert()` | chaque requête (compte les refus) | opérateurs devant remarquer une attaque |

## `apiRateLimit()` (`src/lib/rate-limiting/api-rate-limit.ts`)

- S'exécute après `authGuard` — l'ID utilisateur est la clé ; les requêtes anonymes ne l'atteignent jamais (le garde a déjà répondu 401).
- Fenêtre fixe : `RATE_LIMIT_API_MAX` requêtes par `RATE_LIMIT_API_WINDOW_MS`.
- Au-delà de la limite → 429 avec les en-têtes `X-RateLimit-Limit` / `X-RateLimit-Remaining` / `X-RateLimit-Reset` / `Retry-After` et un **blocage progressif** : 60s, 120s, 240s, 480s… plafonné à 15 minutes (`60 × 2^(penalties−1)`, max 900). Une pénalité par épisode de blocage, pas par requête refusée ; une fenêtre complète sans activité réinitialise les pénalités à zéro — les humains ne le voient quasiment jamais.
- `Map` en mémoire (plafond de 5000 clés, les plus anciennes évincées) : correct pour une seule instance uniquement. Un déploiement multi-instances nécessiterait un stockage partagé.

## `securityAlert()` (`src/lib/security-alert.ts`)

Compte les refus 403/429 par clé ; lorsqu'ils s'accumulent jusqu'au seuil global, il écrit une ligne `log.alert(...)` pour que le pipeline de logs la récupère. Aucune réponse n'est modifiée.

## Règles

- Les routes métier conservent l'ordre `authGuard` → `apiRateLimit()` — le limiteur a besoin de `c.get("user")`.
- Ajustez les limites uniquement dans `rate-limit-config.ts`.
- Ne contournez jamais le garde pour « corriger » un 429 ; la gestion du 429 côté navigateur réside dans le frontend (`reportRateLimited`).