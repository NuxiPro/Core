# Archive feature

Everything related to **archived tasks**: the archive page (search, restore)
and the popup used to edit or delete an archived task.

## Files — what each one owns

| File                      | Responsibility                                                                                                                                                                                 | Touch it when…                                                                                           |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `ArchivePage.tsx`         | **Orchestrator only.** Page layout (header, search), filter/grouping state, virtualized list, and the restore state machine (`handleRestore`).                                                 | You change the page behaviour, filters, keyboard shortcuts (`/`, `Esc`, `Enter`), or the restore pacing. |
| `ArchiveRow.tsx`          | One row: title + meta + restore button. While restoring it renders **the same skeleton the board columns use for tasks**, then a ✓ circle on success. Exports `ROW_HEIGHT` and `RestoreState`. | You change how a row, the skeleton or the restore button looks or reacts.                                |
| `GroupHeader.tsx`         | Group separator ("Today", "Yesterday", "Last 7 days", "November 2026…"). Exports `HEADER_HEIGHT`.                                                                                              | You change the group label styling.                                                                      |
| `ArchiveListSkeleton.tsx` | Loading state of the list (first open or refetch).                                                                                                                                             | You change the loading look.                                                                             |
| `archive-dates.ts`        | **Pure logic, zero JSX**: date grouping, meta formatting. Unit-testable in isolation.                                                                                                          | You change how dates bucket/format.                                                                      |
| `ArchiveTaskDialog.tsx`   | Popup to view/edit/delete one archived task (edit + delete use the archive API, not the board one).                                                                                            | You change the archived-task form or its actions.                                                        |
| `api/ArchiveApi.ts`       | HTTP calls for archived tasks (list, detail, restore, update, delete).                                                                                                                         | An endpoint changes.                                                                                     |

**Rule of thumb:** if a change fits the description of another file, edit that
file — not `ArchivePage.tsx`. The page stays the orchestrator; if it starts
growing again, extract the new concern into its own file.

## Restore flow (the part not to break)

```
click Restore
   │  row → "pending"  (the whole row becomes the board's task skeleton:
   │  │                 bordered card, wide title bar, circle where the
   │  │                 button was — the task never looks like it vanished)
   │  │                 ONE click per row: the button leaves with the skeleton
   ▼
onRestore(taskId)  →  PATCH /archive/restore/:id
   │
   ├─ false (failed) → row quietly returns to "idle", user can retry
   │
   └─ true  → row → "restored"  (the circle turns into a ✓ — the beat
                 │               telling the user it worked)
                 ▼  after RESTORE_FEEDBACK_MS (600 ms)
              onRestoreSettled()  →  invalidate ["archived", projectId]
                                     + ["board", projectId]
```

Why the two callbacks (`onRestore` + `onRestoreSettled`): the caches are only
refreshed **after** the ✓ beat, so the user always sees the confirmation
before the row leaves the archive. **Do not move the invalidation back into
`onRestore`** — the row would jump away before the user reads anything.

The refresh is scheduled with `setTimeout`, not `await`, so it still fires if
the user leaves the page mid-animation.

## Shared constants

- `ROW_HEIGHT` lives in `ArchiveRow.tsx` — the row, the skeleton and the
  virtualizer (`estimateSize`) all use it. Change it there, once.
- `HEADER_HEIGHT` lives in `GroupHeader.tsx` — same deal.
- `RESTORE_FEEDBACK_MS` lives in `ArchivePage.tsx` — it only paces the
  confirmation beat.

## i18n

All labels use keys under `archive.*` — add them to **both**
`src/features/i18n/locales/en.json` and `fr.json` (`restore`, `restoreLabel`,
`group.*`, `searchPlaceholder`, etc.).
