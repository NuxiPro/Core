import { useTranslation } from "react-i18next";
import { Skeleton } from "@/src/layout/components/ui/skeleton";
import { TaskCardSkeleton } from "./column/TaskCardSkeleton";

export function KanbanSkeleton() {
  const { t } = useTranslation();

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t("common.loading")}
      className="flex h-full min-h-0 w-full snap-x snap-mandatory gap-[clamp(12px,2vw,24px)] overflow-x-auto overflow-y-hidden px-[clamp(12px,2vw,32px)] py-[clamp(12px,1.5vw,24px)]"
    >
      <span className="sr-only">{t("common.loading")}</span>
      {Array.from({ length: 3 }).map((_, colIdx) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: skeleton items are static
          key={colIdx}
          className="flex h-full min-h-0 w-[85vw] shrink-0 snap-start flex-col rounded-2xl border border-border-column bg-muted shadow-sm dark:bg-card sm:w-[340px] lg:w-auto lg:min-w-[280px] lg:flex-1"
        >
          <header className="flex shrink-0 items-center gap-2 px-3 pt-3 pb-2">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="size-4 rounded-full" />
          </header>
          <div className="mx-2 mb-1 flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-transparent bg-background shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
            <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-hidden px-3 pt-1 pb-2">
              <TaskCardSkeleton titleWidth="w-3/5" />
              <TaskCardSkeleton titleWidth="w-4/5" />
              <TaskCardSkeleton titleWidth="w-2/3" />
            </div>
          </div>
          {colIdx < 2 && (
            <div className="shrink-0 px-2 pt-1 pb-2">
              <Skeleton className="h-8 w-full rounded-lg" />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
