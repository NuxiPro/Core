---
title: "Cron"
---

## Structure
Scheduled jobs live in one registry. Never delete src/lib/CronCenter.ts or src/lib/cron/ — account and session cleanup depend on them.

```
src/lib/
├─ CronCenter.ts   # registers every entry of CRONS (Bun.cron), .stop() on shutdown
└─ cron/
   ├─ index.ts                       # CRONS registry — the only file to edit to add a job
   ├─ purge-users.ts                 # unverified accounts (>2 days)
   └─ deleted-useless-session.ts     # sessions older than 30 days
```

## Jobs

| Name | Schedule | Task |
|---|---|---|
| `purge-users` | `0 6 */2 * *` (every 2 days, 06:00) | deletes `user` rows with `emailVerified=false` older than 2 days — batches of 500 with 1s pause, overlap guard |
| `purge-expired-sessions` | `0 6 1 * *` (1st of the month, 06:00) | deletes `session` rows older than 30 days — same batching and overlap guard |

`CronCenter.ts` applies the schedule, logging and try/catch to every entry — task files only export their logic.

## Flow

```
server.ts boot → import CronCenter → CRONS registered (Bun.cron)
→ tick → task() with try/catch + log
→ shutdown → CronCenter.stop()
```

## Add a job

1. Create `src/lib/cron/my-task.ts` exporting `export async function myTask()`.
2. Add `{ name: "my-task", schedule: "…", task: myTask }` to `CRONS` in `cron/index.ts`.
3. Nothing else — registration, logging, error handling and shutdown removal are automatic.

## Never delete

- `CronCenter.ts` — without it no job runs
- `cron/index.ts` — the registry
- `cron/purge-users.ts` — ghost accounts pile up forever
- `cron/deleted-useless-session.ts` — expired sessions pile up
- `user_cron_cleanup_idx` in `auth-schema.ts` — the purge scan index
