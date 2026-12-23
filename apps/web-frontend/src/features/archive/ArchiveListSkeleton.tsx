import { Skeleton } from "@/src/layout/components/ui/skeleton";
import { ROW_HEIGHT } from "./ArchiveRow";

// Loading state of the archive list (first open or refetch).
export function ArchiveListSkeleton({ label }: { label: string }) {
	const titleWidths = ["w-3/5", "w-4/5", "w-2/3", "w-1/2"];

	return (
		<div role="status" aria-busy="true" aria-label={label}>
			<span className="sr-only">{label}</span>
			<div className="flex h-9 items-end px-5 pb-2">
				<Skeleton className="h-3 w-24 motion-reduce:animate-none" />
			</div>
			{titleWidths.map((width, index) => (
				<div
					// biome-ignore lint/suspicious/noArrayIndexKey: fixed skeleton rows
					key={index}
					aria-hidden="true"
					className="flex items-center gap-1 px-2"
					style={{ height: ROW_HEIGHT }}
				>
					<div className="flex h-10 min-w-0 flex-1 items-center gap-3 rounded-lg px-3">
						<Skeleton className={`h-3.5 motion-reduce:animate-none ${width}`} />
						<Skeleton className="h-3 w-10 shrink-0 motion-reduce:animate-none" />
					</div>
					<Skeleton className="size-8 shrink-0 rounded-lg motion-reduce:animate-none" />
				</div>
			))}
		</div>
	);
}
