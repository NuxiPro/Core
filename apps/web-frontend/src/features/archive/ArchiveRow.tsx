import type { ArchivedTaskSummary } from "@packages/shared/types/task/task";
import { Check, RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/src/layout/components/ui/button";
import { Skeleton } from "@/src/layout/components/ui/skeleton";

// Row height — shared with the list virtualizer in ArchivePage.
export const ROW_HEIGHT = 52;

// Restore lifecycle of one row: in flight → confirmed → gone.
export type RestoreState = "idle" | "pending" | "restored";

// Highlights the first match of the search query inside the title.
function Highlight({ text, query }: { text: string; query: string }) {
	if (!query) return <>{text}</>;
	const i = text.toLowerCase().indexOf(query);
	if (i === -1) return <>{text}</>;
	return (
		<>
			{text.slice(0, i)}
			<mark className="rounded-sm bg-primary/15 px-0.5 text-foreground">
				{text.slice(i, i + query.length)}
			</mark>
			{text.slice(i + query.length)}
		</>
	);
}

// One row = [ clickable title + meta ] [ restore ].
// The two actions are siblings (no button inside a button).
export function ArchiveRow({
	task,
	meta,
	query,
	selected,
	restoreState,
	onOpen,
	onRestore,
}: {
	task: ArchivedTaskSummary;
	meta: string;
	query: string;
	selected: boolean;
	restoreState: RestoreState;
	onOpen?: ((taskId: string) => void) | undefined;
	onRestore: (taskId: string) => void;
}) {
	const { t } = useTranslation();

	// Restoring (or just confirmed): the row becomes the exact skeleton the
	// board columns use for tasks, so the task never looks like it vanished.
	// On success the circle turns into a ✓ — the confirmation beat before
	// the row leaves the list.
	if (restoreState !== "idle") {
		return (
			<div
				className="flex items-center gap-1 px-2"
				style={{ height: ROW_HEIGHT }}
			>
				<div
					aria-busy={restoreState === "pending"}
					className="flex h-10 min-w-0 flex-1 items-center gap-3 rounded-xl border border-border-subtle bg-card px-3.5 shadow-sm dark:bg-popover"
				>
					<Skeleton className="h-3.5 flex-1 motion-reduce:animate-none" />
					{restoreState === "restored" ? (
						<span
							aria-hidden="true"
							className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"
						>
							<Check className="size-4" />
						</span>
					) : (
						<Skeleton className="size-8 shrink-0 rounded-full motion-reduce:animate-none" />
					)}
				</div>
			</div>
		);
	}

	const content = (
		<>
			<span className="min-w-0 flex-1 truncate text-[13px] font-medium text-foreground">
				<Highlight text={task.title} query={query} />
			</span>
			<span className="shrink-0 whitespace-nowrap text-xs tabular-nums text-muted-foreground">
				{meta}
			</span>
		</>
	);

	// Selected = soft background + thin accent bar on the left (purely visual).
	// The light border frames the row: subtle enough to stay calm, visible
	// enough to give the list its premium card look.
	const mainClass =
		"relative flex h-10 min-w-0 flex-1 items-center gap-3 rounded-lg border border-border px-3 text-left transition-colors " +
		"before:absolute before:left-0 before:top-2 before:bottom-2 before:w-[3px] before:rounded-full before:bg-primary before:opacity-0 before:transition-opacity " +
		"data-[selected=true]:bg-primary/10 data-[selected=true]:before:opacity-100";

	return (
		<div
			className="group flex items-center gap-1 px-2"
			style={{ height: ROW_HEIGHT }}
		>
			{onOpen ? (
				<button
					type="button"
					data-selected={selected}
					aria-current={selected ? "true" : undefined}
					onClick={() => onOpen(task.id)}
					title={t("archive.openTask")}
					className={`${mainClass} cursor-pointer hover:bg-muted data-[selected=true]:hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}
				>
					{content}
				</button>
			) : (
				<div data-selected={selected} className={mainClass}>
					{content}
				</div>
			)}

			{/* Always visible (touch friendly), stronger on hover/focus.
          Once clicked the whole row becomes a skeleton, so this button
          disappears with it — no second click can reach the server. */}
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				onClick={() => onRestore(task.id)}
				aria-label={t("archive.restoreLabel", { title: task.title })}
				title={t("archive.restore")}
				className="shrink-0 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:opacity-100 max-md:size-9"
			>
				<RotateCcw className="size-4" aria-hidden="true" />
			</Button>
		</div>
	);
}
