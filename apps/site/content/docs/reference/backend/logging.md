---
title: "Journalisation"
description: "Source unique : app/backend/src/logique/logging/logger.ts, adossé à tslog. Utilisez le chemin backend ci-dessous partout dans ce projet."
---

Source unique : `app/backend/src/logique/logging/logger.ts`, adossé à tslog. Utilisez le chemin backend ci-dessous partout dans ce projet.

## Structure d'utilisation (à suivre dans chaque fichier)

```ts
import { createLogger } from "@backend/src/logique/logging/logger";

const log = createLogger("kanban/create");

log.info("Task created", { id });
log.warn("Slow query", { ms });
log.error("DB failed", err);
log.debug("Local vars", { userId });
log.alert("Repeated security refusals", { userId, route });
```

1. Importez `createLogger`.
2. Créez une seule constante `const log` par fichier avec le nom du module (par ex. `"kanban/create"`, `"purge-user/"`, `"http"`, `"db"`).
3. Journalisez avec `log.info` / `log.warn` / `log.error` / `log.debug` / `log.alert`.

## Niveaux

| Niveau | Dev | Prod | Utilisé pour |
|-------|-----|------|---------|
| `debug` | affiché | masqué | variables locales, traces |
| `info` | affiché | masqué | événements normaux (créé, terminé) |
| `warn` | affiché | masqué | problèmes récupérables (4xx, purge ignorée) |
| `error` | affiché | affiché | échecs (5xx, exceptions) |
| `alert` | affiché | affiché | alertes de sécurité qui doivent rester visibles |

Le développement utilise une sortie console lisible ; la production écrit des lignes JSON. Les champs sensibles et les motifs de secrets courants sont masqués par tslog.

`server.ts` active explicitement `info` pour son propre logger en production, afin que ses messages de démarrage et d'arrêt restent visibles sans activer les journaux de requêtes habituels.

## `httpLogger`

Enregistré une seule fois (`.use("*", httpLogger())`). Après chaque réponse, il écrit une seule ligne :

```
PATCH /api/v1/kanban/updateTask/abc → 200 (12ms)
```

2xx/3xx → `info`, 4xx → `warn`, 5xx → `error`. La production conserve donc les réponses 5xx ; le trafic habituel et les avertissements 4xx restent réservés au développement.