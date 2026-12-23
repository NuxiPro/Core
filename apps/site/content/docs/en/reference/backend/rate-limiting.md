---
title: "Rate limiting"
description: "Three layers, each with a different job. Tuning lives in src/lib/rate-limiting/rate-limit-config.ts."
---

Three layers, each with a different job. Tuning lives in `src/lib/rate-limiting/rate-limit-config.ts`.

## Layers

| Layer | Where | Protects |
|---|---|---|
| better-auth built-in | `/auth/*` | sign-in brute force (config in `src/auth.ts`, 20 req / 2 min) |
| `apiRateLimit()` | business routes, **after** `authGuard` | per-user API abuse |
| `securityAlert()` | every request (counts refusals) | operators noticing an attack |

## `apiRateLimit()` (`src/lib/rate-limiting/api-rate-limit.ts`)

- Runs after `authGuard` — the user id is the key; anonymous requests never reach it (the guard already answered 401).
- Fixed window: `RATE_LIMIT_API_MAX` requests per `RATE_LIMIT_API_WINDOW_MS`.
- Over the limit → 429 with `X-RateLimit-Limit` / `X-RateLimit-Remaining` / `X-RateLimit-Reset` / `Retry-After` headers and a **progressive block**: 60s, 120s, 240s, 480s… capped at 15 minutes (`60 × 2^(penalties−1)`, max 900). One penalty per block episode, not per refused request; a full quiet window resets penalties to zero — humans essentially never see it.
- In-memory `Map` (cap 5000 keys, oldest evicted): correct for a single instance only. A multi-instance deployment would need a shared store.

## `securityAlert()` (`src/lib/security-alert.ts`)

Counts 403/429 refusals per key; when they stack up to the global threshold it writes one `log.alert(...)` line for the log pipeline to pick up. No response is changed.

## Rules

- Business routes keep the order `authGuard` → `apiRateLimit()` — the limiter needs `c.get("user")`.
- Tune limits only in `rate-limit-config.ts`.
- Never route API traffic around the guard to "fix" a 429; the browser-side 429 handling lives in the frontend (`reportRateLimited`).
