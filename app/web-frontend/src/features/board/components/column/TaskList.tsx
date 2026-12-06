/**
 * TaskList
 * Independent column scroll with custom scrollbar, SortableContext per column.
 * Uses @tanstack/react-virtual for virtualized rendering of long task lists.
 */

import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import type { ColumnId } from "@packages/shared/config/index";
import type { TaskListProps } from "@packages/shared/types/components";
import { useVirtualizer } from "@tanstack/react-virtual";
import { CheckCircle2, Inbox } from "lucide-react";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import TaskCard from "../task/card/TaskCardView";
import { EmptyState } from "./EmptyState";
import { TaskCardSkeleton } from "./TaskCardSkeleton";

const TASK_CARD_HEIGHT = 120;
const TASK_GAP = 8;
const SKELETON_FADE_MS = 200;

// Stable default so the memoized cards don't re-render on a fresh [].
const EMPTY_ARCHIVING: readonly string[] = [];

// Icons only — titles and descriptions live in the locales
// (column.empty.*), translated at render time below.
const EMPTY_ICON: Record<ColumnId, React.ReactNode> = {
  todo: <Inbox width={24} height={24} strokeWidth={1.5} />,
  In_Progress: <Inbox width={24} height={24} strokeWidth={1.5} />,
  Done: <CheckCircle2 width={24} height={24} strokeWidth={1.5} />,
};

export const TaskList = memo(function TaskList({
  colId,
  isLoading = false,
  tasks,
  selectedTaskId,
  onSelectTask,
  onDeleteTask,
  activeTaskId = null,
  archivingTaskIds = EMPTY_ARCHIVING,
}: TaskListProps) {
  const { t } = useTranslation();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canUp, setCanUp] = useState(false);
  const [canDown, setCanDown] = useState(false);
  const [showSkeleton, setShowSkeleton] = useState(isLoading);

  useEffect(() => {
    if (isLoading) {
      setShowSkeleton(true);
      return;
    }

    if (!showSkeleton) return;
    const timeout = window.setTimeout(
      () => setShowSkeleton(false),
      SKELETON_FADE_MS,
    );
    return () => window.clearTimeout(timeout);
  }, [isLoading, showSkeleton]);

  const updateEdges = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanUp(el.scrollTop > 4);
    setCanDown(el.scrollTop < el.scrollHeight - el.clientHeight - 4);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateEdges();
    el.addEventListener("scroll", updateEdges, { passive: true });
    window.addEventListener("resize", updateEdges);
    return () => {
      el.removeEventListener("scroll", updateEdges);
      window.removeEventListener("resize", updateEdges);
    };
  }, [updateEdges]);
  // Recalcule les fades quand le nombre de tâches change (hauteur du contenu).
  useEffect(() => {
    if (tasks.length >= 0) updateEdges();
  }, [updateEdges, tasks.length]);
  const hasContent = tasks && tasks.length > 0;
  const isEmpty = !isLoading && !hasContent;
  const shouldVirtualize = tasks.length > 20;

  const virtualizer = useVirtualizer({
    count: shouldVirtualize ? tasks.length : 0,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => TASK_CARD_HEIGHT + TASK_GAP,
    overscan: 5,
  });

  const sortableItems = tasks.map((t) => t.id);

  return (
    <div className="relative flex-1 min-h-0 flex flex-col">
      <div
        aria-hidden
        className={`pointer-events-none absolute top-0 inset-x-3 h-6 z-10 rounded-t-lg bg-gradient-to-b from-card to-transparent transition-opacity duration-300 ${canUp ? "opacity-100" : "opacity-0"}`}
      />
      <section
        ref={scrollRef}
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain flex flex-col gap-2 px-3 pt-1 pb-2 scrollbar-thin"
        aria-label={t("column.listLabel")}
        aria-busy={isLoading}
      >
        <div
          className={`flex min-h-full flex-col transition-opacity duration-200 ease-out ${isLoading ? "opacity-0" : "opacity-100"}`}
        >
          {isLoading ? null : isEmpty ? (
            <div
              className="flex-1 h-full flex items-center justify-center py-8"
              data-droppable-column={colId}
            >
              <EmptyState
                icon={EMPTY_ICON[colId]}
                title={t(`column.empty.${colId}.title`)}
                description={t(`column.empty.${colId}.desc`)}
              />
            </div>
          ) : (
            <SortableContext
              items={sortableItems}
              strategy={verticalListSortingStrategy}
            >
              {shouldVirtualize ? (
                <ul
                  className="relative w-full"
                  style={{ height: virtualizer.getTotalSize() }}
                  data-droppable-column={colId}
                >
                  {virtualizer.getVirtualItems().map((virtualRow) => {
                    const task = tasks[virtualRow.index];
                    return (
                      <li
                        key={task.id}
                        style={{
                          position: "absolute",
                          top: 0,
                          left: 0,
                          width: "100%",
                          height: `${virtualRow.size}px`,
                          transform: `translateY(${virtualRow.start}px)`,
                        }}
                      >
                        <TaskCard
                          task={task}
                          isSelected={selectedTaskId === task.id}
                          onOpenDetail={onSelectTask}
                          onDelete={onDeleteTask}
                          activeTaskId={activeTaskId}
                          isArchiving={archivingTaskIds.includes(task.id)}
                        />
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <ul
                  className="flex flex-col gap-2"
                  data-droppable-column={colId}
                >
                  {tasks.map((task) => (
                    <li key={task.id}>
                      <TaskCard
                        task={task}
                        isSelected={selectedTaskId === task.id}
                        onOpenDetail={onSelectTask}
                        onDelete={onDeleteTask}
                        activeTaskId={activeTaskId}
                        isArchiving={archivingTaskIds.includes(task.id)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </SortableContext>
          )}
        </div>
        {(isLoading || showSkeleton) && (
          <div
            role="status"
            aria-label={t("common.loading")}
            aria-hidden={!isLoading}
            className={`pointer-events-none absolute inset-x-3 top-1 z-[1] flex flex-col gap-2 transition-opacity duration-200 ease-out ${isLoading ? "opacity-100" : "opacity-0"}`}
          >
            <span className="sr-only">{t("common.loading")}</span>
            <TaskCardSkeleton titleWidth="w-4/5" />
            <TaskCardSkeleton titleWidth="w-3/5" />
            <TaskCardSkeleton titleWidth="w-2/3" />
          </div>
        )}
      </section>
      <div
        aria-hidden
        className={`pointer-events-none absolute bottom-0 inset-x-3 h-6 z-10 rounded-b-lg bg-gradient-to-t from-card to-transparent transition-opacity duration-300 ${canDown ? "opacity-100" : "opacity-0"}`}
      />
    </div>
  );
});
