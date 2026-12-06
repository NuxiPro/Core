import type { ColumnId } from "@packages/shared/config/index";
import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import type { UserSettings } from "@/src/features/settings/types";
import { moveTask } from "../api/tasks";
import type { BoardData } from "../types/board";
import { mergeBoard } from "../types/board";
import { spliceTask } from "../types/order";
import { useOptimisticMutation } from "./useOptimisticMutation";

// How long the card plays its "filed away" animation before leaving the
// board cache. Keep in sync with .task-card--archiving in global.css
// (700ms animation + a small buffer so the fade finishes first).
const ARCHIVE_ANIMATION_MS = 750;

// How long the Done column's archive button keeps its pulse class after
// an archive: one beat of 900ms (see .archive-button--pulse) plus a small
// buffer, then the class drops so the next archive can trigger again.
const ARCHIVE_PULSE_MS = 1000;

type ReorderVars = {
  taskId: string;
  colId: ColumnId;
  overTaskId: string | null;
  insertBefore: boolean;
};

type ReorderData = {
  success: boolean;
  // true = instant archive mode: the task went to the archive instead of
  // staying in Done, so it must leave the board cache.
  archived: boolean;
  newPosition?: string | undefined;
};

export function useReorderTask(projectId: string | null) {
  const queryClient = useQueryClient();
  // Tasks currently playing their archive exit animation. The card stays
  // visible until the timer below drops it from the cache.
  const [archivingIds, setArchivingIds] = useState<readonly string[]>([]);
  // true right after an archive, so the Done column's archive button
  // beats once and the user sees where the task went.
  const [isArchivePulsing, setIsArchivePulsing] = useState(false);
  const archiveTimers = useRef(
    new Map<string, ReturnType<typeof setTimeout>>(),
  );
  const pulseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Show one beat by keeping the pulse class on for a short window — it
  // has to come off again so the next archive can trigger a fresh beat.
  // Left running if the board unmounts first: worst case is a harmless
  // no-op state update.
  const flashArchiveButton = () => {
    if (pulseTimer.current) clearTimeout(pulseTimer.current);
    setIsArchivePulsing(true);
    pulseTimer.current = setTimeout(() => {
      setIsArchivePulsing(false);
      pulseTimer.current = null;
    }, ARCHIVE_PULSE_MS);
  };

  const startArchiveAnimation = (taskId: string) => {
    const previousTimer = archiveTimers.current.get(taskId);
    if (previousTimer) clearTimeout(previousTimer);

    setArchivingIds((ids) =>
      ids.includes(taskId) ? ids : [...ids, taskId],
    );
    const timer = setTimeout(() => {
      queryClient.setQueryData<BoardData>(
        ["board", projectId],
        (board) =>
          !board?.tasks
            ? board
            : mergeBoard(board, {
                tasks: board.tasks.filter((task) => task.id !== taskId),
              }),
      );
      setArchivingIds((ids) => ids.filter((id) => id !== taskId));
      archiveTimers.current.delete(taskId);
    }, ARCHIVE_ANIMATION_MS);
    archiveTimers.current.set(taskId, timer);
  };

  const cancelArchiveAnimation = (taskId: string) => {
    const timer = archiveTimers.current.get(taskId);
    if (timer) clearTimeout(timer);
    archiveTimers.current.delete(taskId);
    setArchivingIds((ids) => ids.filter((id) => id !== taskId));
  };

  const mutation = useOptimisticMutation<ReorderData, ReorderVars>(
    projectId,
    (variables) => moveTask(variables.taskId, variables),
    // Real optimistic reorder: splice locally for instant drop feedback.
    // Server stays authority and overwrites with newPosition in onSuccess.
    (variables, board) =>
      mergeBoard(board, {
        tasks: spliceTask(
          board.tasks ?? [],
          variables.taskId,
          variables.colId,
          variables.overTaskId,
          variables.insertBefore,
        ),
      }),
    {
      // The settings cache mirrors the server's default ("instant"). Start
      // the exit animation on drop; the server still decides the final mode.
      contextExtra: (variables) => {
        const archiveMode =
          queryClient.getQueryData<UserSettings>(["settings"])?.archiveMode ??
          "instant";
        const archiveOnDrop =
          variables.colId === "Done" && archiveMode === "instant";
        if (archiveOnDrop) startArchiveAnimation(variables.taskId);
        return { archiveOnDrop };
      },
      // Apply the authoritative state returned by the server.
      onSuccess: (data, variables, context) => {
        const archiveOnDrop = context.extra.archiveOnDrop === true;

        if (data.archived) {
          if (!archiveOnDrop) startArchiveAnimation(variables.taskId);
          flashArchiveButton();
          queryClient.invalidateQueries({ queryKey: ["archived", projectId] });
          return;
        }

        // The server is authoritative if the cached preference was stale
        // (e.g. another tab changed from instant to time-based archiving).
        if (archiveOnDrop) cancelArchiveAnimation(variables.taskId);
        const boardKey = ["board", projectId] as const;
        const current = queryClient.getQueryData<BoardData>(boardKey);
        const base = current ?? context.previous;
        const sourceTask =
          current?.tasks?.find((task) => task.id === variables.taskId) ??
          context.previous?.tasks?.find(
            (task) => task.id === variables.taskId,
          );
        if (!base || !sourceTask) return;
        const tasks = current?.tasks ?? base.tasks ?? [];
        const withTask = tasks.some((task) => task.id === variables.taskId)
          ? tasks
          : [...tasks, sourceTask];
        const reordered = spliceTask(
          withTask,
          variables.taskId,
          variables.colId,
          variables.overTaskId,
          variables.insertBefore,
        ).map((task) =>
          task.id === variables.taskId
            ? {
                ...task,
                colId: variables.colId,
                positionString: data.newPosition ?? task.positionString,
              }
            : task,
        );
        queryClient.setQueryData<BoardData>(["board", projectId], (board) =>
          mergeBoard(board ?? base, { tasks: reordered }),
        );
      },
      onError: (_error, variables, context) => {
        if (context?.extra.archiveOnDrop === true) {
          cancelArchiveAnimation(variables.taskId);
        }
      },
      invalidateOnSettled: false,
    },
  );

  return {
    moveTask: mutation.mutateAsync,
    isLoading: mutation.isPending,
    // Pass to the board so the matching card can play its exit animation
    // and the Done column's archive button can pulse.
    archivingIds,
    isArchivePulsing,
  };
}
