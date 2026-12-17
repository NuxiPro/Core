import type { ArchivedTaskSummary } from "@packages/shared/types/task/task";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Archive, ArrowLeft, Search, SearchX, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/src/layout/components/ui/button";
import { Input } from "@/src/layout/components/ui/input";
import { ArchiveListSkeleton } from "./ArchiveListSkeleton";
import { ArchiveRow, type RestoreState, ROW_HEIGHT } from "./ArchiveRow";
import { formatMeta, groupOf, startOfDay } from "./archive-dates";
import { GroupHeader, HEADER_HEIGHT } from "./GroupHeader";

// How long the ✓ stays on screen before the row leaves the list after a
// confirmed restore. Long enough to read, short enough to stay fluid.
const RESTORE_FEEDBACK_MS = 600;

const VIRTUALIZE_ABOVE = 40; // items (rows + headers)

type Props = {
	projectName?: string | undefined;
	tasks: ArchivedTaskSummary[];
	isLoading?: boolean | undefined;
	/** Starts a restore. Resolves to false when it failed (the row returns to idle). */
	onRestore: (taskId: string) => Promise<boolean>;
	/** Called after the confirmation animation: refresh the caches so the row (already faded) really leaves the list. */
	onRestoreSettled: () => void;
	/** Click on a row. When omitted, rows are not clickable. */
	onOpenTask?: ((taskId: string) => void) | undefined;
	/** Task currently opened in the popup: purely visual highlight, controlled by the parent. */
	selectedTaskId?: string | undefined;
	/** Leave the page (Esc with an empty search): back to the board. */
	onExit?: (() => void) | undefined;
};

type Item =
	| { type: "header"; key: string; label: string; count: number }
	| { type: "task"; key: string; task: ArchivedTaskSummary; meta: string };

/**
 * Archive page (`/kanban/$projectSlug/archive`).
 *
 * Layout (calm by design): a quiet header (title + counter), one search
 * field, then the framed list. The whole page is bounded and centered
 * (max-w-4xl) so lines stay readable on wide screens.
 *
 * Daily-use shortcuts:
 * - "/" focuses the search, Enter opens the first result;
 * - Esc clears the search first, then leaves the page (onExit);
 * - the search resets every time the page mounts.
 */
export function ArchivePage({
	projectName,
	tasks,
	isLoading = false,
	onRestore,
	onRestoreSettled,
	onOpenTask,
	selectedTaskId,
	onExit,
}: Props) {
	const { t, i18n } = useTranslation();
	const [q, setQ] = useState("");
	const scrollRef = useRef<HTMLDivElement>(null);
	const searchRef = useRef<HTMLInputElement>(null);
	const rootRef = useRef<HTMLElement>(null);

	// Per-row restore lifecycle. Keyed by task id so two rows can restore
	// at once while each one stays locked to a single click.
	const [restoreState, setRestoreState] = useState<
		Record<string, Exclude<RestoreState, "idle">>
	>({});

	const setRowRestoreState = (
		taskId: string,
		state?: Exclude<RestoreState, "idle">,
	) => {
		setRestoreState((prev) => {
			if (!state) {
				if (!(taskId in prev)) return prev;
				const next = { ...prev };
				delete next[taskId];
				return next;
			}
			return { ...prev, [taskId]: state };
		});
	};

	// One click per row: ignore any click while this row's restore is running.
	// The row also disables its button, this is the second line of defence.
	const handleRestore = async (taskId: string) => {
		if (restoreState[taskId]) return;
		setRowRestoreState(taskId, "pending");
		const ok = await onRestore(taskId);
		if (!ok) {
			// Failed: restoreTask already logged it — quietly return to idle.
			setRowRestoreState(taskId);
			return;
		}
		// Confirmed: the skeleton's circle turns into a ✓ for a beat, and only
		// then refresh the caches — the user always reads the confirmation
		// before the row leaves. setTimeout (not await) so the refresh still
		// fires if the panel was closed meanwhile.
		setRowRestoreState(taskId, "restored");
		setTimeout(() => {
			onRestoreSettled();
			setRowRestoreState(taskId);
		}, RESTORE_FEEDBACK_MS);
	};

	// Desktop: focus the search right away. Touch: don't pop the keyboard.
	useEffect(() => {
		if (window.matchMedia("(pointer: fine)").matches) {
			searchRef.current?.focus();
		}
	}, []);

	const query = q.trim().toLowerCase();

	// Search filter, newest first.
	const filtered = useMemo(
		() =>
			tasks
				.filter((task) => !query || task.title.toLowerCase().includes(query))
				.sort(
					(a, b) =>
						new Date(b.archivedAt).getTime() - new Date(a.archivedAt).getTime(),
				),
		[tasks, query],
	);

	// Flat list [header, task, task, header, task...] so one renderer
	// (and one virtualizer) handles everything.
	const items = useMemo<Item[]>(() => {
		const todayStart = startOfDay(new Date());
		const groups: {
			key: string;
			label: string;
			tasks: ArchivedTaskSummary[];
		}[] = [];

		for (const task of filtered) {
			const date = new Date(task.archivedAt);
			const { key, kind } = groupOf(date, todayStart);
			let group = groups.find((g) => g.key === key);
			if (!group) {
				const label =
					kind === "today"
						? t("archive.group.today")
						: kind === "yesterday"
							? t("archive.group.yesterday")
							: kind === "week"
								? t("archive.group.last7Days")
								: date.toLocaleDateString(i18n.language, {
										month: "long",
										year: "numeric",
									});
				group = { key, label, tasks: [] };
				groups.push(group);
			}
			group.tasks.push(task);
		}

		return groups.flatMap((g) => [
			{
				type: "header" as const,
				key: `h-${g.key}`,
				label: g.label,
				count: g.tasks.length,
			},
			...g.tasks.map((task) => ({
				type: "task" as const,
				key: task.id,
				task,
				meta: formatMeta(new Date(task.archivedAt), i18n.language),
			})),
		]);
	}, [filtered, t, i18n.language]);

	const shouldVirtualize = items.length > VIRTUALIZE_ABOVE;
	const virtualizer = useVirtualizer({
		count: shouldVirtualize ? items.length : 0,
		getScrollElement: () => scrollRef.current,
		estimateSize: (i) =>
			items[i]?.type === "header" ? HEADER_HEIGHT : ROW_HEIGHT,
		getItemKey: (i) => items[i]?.key ?? i,
		overscan: 8,
	});

	const renderItem = (item: Item) =>
		item.type === "header" ? (
			<GroupHeader label={item.label} count={item.count} />
		) : (
			<ArchiveRow
				task={item.task}
				meta={item.meta}
				query={query}
				selected={item.task.id === selectedTaskId}
				restoreState={restoreState[item.task.id] ?? "idle"}
				onOpen={onOpenTask}
				onRestore={handleRestore}
			/>
		);

	const updateQuery = useCallback((value: string) => {
		setQ(value);
		scrollRef.current?.scrollTo({ top: 0 });
	}, []);
	const resetFilters = () => {
		updateQuery("");
		searchRef.current?.focus();
	};

	// Esc and "/" work from anywhere the page owns: focus inside the
	// section, or on <body> after a click on empty space. Anything else
	// (task dialog, sidebar menus) lives in another layer — its own Esc wins.
	// Esc: clear the search first, then leave the page (onExit).
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			const inPage =
				e.target === document.body ||
				rootRef.current?.contains(e.target as Node);
			if (!inPage) return;
			if (e.key === "Escape") {
				if (q) updateQuery("");
				else onExit?.();
			} else if (e.key === "/") {
				const target = e.target as HTMLElement;
				const typing =
					target.tagName === "INPUT" ||
					target.tagName === "TEXTAREA" ||
					target.isContentEditable;
				if (!typing) {
					e.preventDefault();
					searchRef.current?.focus();
				}
			}
		};
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	}, [q, onExit, updateQuery]);

	const hasTasks = tasks.length > 0;

	return (
		<section
			ref={rootRef}
			aria-label={t("archive.title")}
			aria-describedby="archive-desc"
			className="h-full w-full"
		>
			<p id="archive-desc" className="sr-only">
				{t("archive.panelDesc", { projectName: projectName ?? "" })}
			</p>

			{/* Bounded and centered: readable line lengths on any screen,
			    calm margins instead of borders between zones. */}
			<div className="mx-auto flex h-full w-full max-w-4xl flex-col gap-3 p-4 md:gap-4 md:p-6">
				{/* ── Header: title + counter ── */}
				<header className="flex shrink-0 flex-col">
					<div className="flex items-center gap-2">
						{/* Back: the obvious exit for anyone who doesn't think
						    about Esc or the breadcrumb. */}
						{onExit && (
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								onClick={onExit}
								aria-label={t("archive.back")}
								title={t("archive.back")}
								className="shrink-0 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:size-9"
							>
								<ArrowLeft className="size-4" aria-hidden="true" />
							</Button>
						)}
						<h1 className="truncate text-sm font-semibold tracking-tight text-foreground">
							{t("archive.title")}
						</h1>
						<span
							aria-live="polite"
							className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground"
						>
							{filtered.length}
						</span>
					</div>
					{projectName && (
						<p className="mt-1 truncate text-xs text-muted-foreground">
							{projectName}
						</p>
					)}
				</header>

				{/* ── Search: one field, full width ── */}
				<div className="relative shrink-0">
					<Search
						className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground"
						aria-hidden="true"
					/>
					<Input
						ref={searchRef}
						id="archive-search"
						type="text"
						autoComplete="off"
						placeholder={t("archive.searchPlaceholder")}
						value={q}
						onChange={(e) => updateQuery(e.target.value)}
						onKeyDown={(e) => {
							// Enter = open the first result (fast path for daily use).
							if (e.key === "Enter" && onOpenTask) {
								const first = filtered[0];
								if (first) onOpenTask(first.id);
							}
						}}
						aria-label={t("archive.searchLabel")}
						className="h-10 rounded-xl border-transparent bg-muted pl-10 pr-9 text-foreground placeholder:text-muted-foreground focus:border-border-subtle"
					/>
					{q ? (
						<button
							type="button"
							onClick={() => {
								updateQuery("");
								searchRef.current?.focus();
							}}
							aria-label={t("archive.clearSearch")}
							className="absolute right-2.5 top-2.5 grid size-5 max-md:size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						>
							<X className="size-3.5" aria-hidden="true" />
						</button>
					) : (
						<kbd className="pointer-events-none absolute right-2.5 top-3 hidden rounded border border-border-subtle bg-background px-1.5 text-[10px] font-medium leading-4 text-muted-foreground [@media(pointer:fine)]:block">
							/
						</kbd>
					)}
				</div>

				{/* ── List: one frame, no inner chrome. The scroll container
				      keeps its ref, so the virtualizer is untouched. */}
				<div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border-subtle bg-background/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
					<section
						ref={scrollRef}
						aria-label={t("archive.title")}
						aria-busy={isLoading}
						// scrollbar-thin: the standard project scrollbar — it only
						// shows up when the tasks overflow the visible height.
						className="flex-1 overflow-y-auto overscroll-contain py-1 scrollbar-thin"
					>
						{isLoading ? (
							<ArchiveListSkeleton label={t("common.loading")} />
						) : items.length ? (
							shouldVirtualize ? (
								<div
									className="relative w-full"
									style={{ height: virtualizer.getTotalSize() }}
								>
									{virtualizer.getVirtualItems().map((row) => {
										const item = items[row.index];
										if (!item) return null;
										return (
											<div
												key={item.key}
												style={{
													position: "absolute",
													top: 0,
													left: 0,
													width: "100%",
													transform: `translateY(${row.start}px)`,
												}}
											>
												{renderItem(item)}
											</div>
										);
									})}
								</div>
							) : (
								<div>
									{items.map((item) => (
										<div key={item.key}>{renderItem(item)}</div>
									))}
								</div>
							)
						) : (
							// Empty states: nothing archived yet vs. nothing matches the filters.
							<div className="flex h-full min-h-[240px] flex-col items-center justify-center px-6 text-center">
								<div className="rounded-full bg-muted p-3.5">
									{hasTasks ? (
										<SearchX
											className="size-5 text-muted-foreground"
											aria-hidden="true"
										/>
									) : (
										<Archive
											className="size-5 text-muted-foreground"
											aria-hidden="true"
										/>
									)}
								</div>
								<p className="mt-3 text-sm font-medium text-foreground">
									{hasTasks
										? t("archive.noResultsTitle")
										: t("archive.emptyTitle")}
								</p>
								<p className="mt-1 max-w-[240px] text-xs leading-relaxed text-muted-foreground">
									{hasTasks
										? t("archive.noResultsDesc")
										: t("archive.emptyDesc")}
								</p>
								{hasTasks && (
									<Button
										type="button"
										variant="ghost"
										size="sm"
										onClick={resetFilters}
										className="mt-3 text-xs"
									>
										{t("archive.resetFilters")}
									</Button>
								)}
							</div>
						)}
					</section>
				</div>
			</div>
		</section>
	);
}
