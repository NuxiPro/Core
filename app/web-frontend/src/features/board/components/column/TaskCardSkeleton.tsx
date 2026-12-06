import { Skeleton } from "@/src/layout/components/ui/skeleton";

export function TaskCardSkeleton({
  titleWidth = "w-4/5",
}: {
  titleWidth?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className="flex h-[52px] items-center rounded-xl border border-border-subtle bg-card px-3.5 shadow-sm dark:bg-popover"
    >
      <Skeleton className={`h-3.5 motion-reduce:animate-none ${titleWidth}`} />
    </div>
  );
}
