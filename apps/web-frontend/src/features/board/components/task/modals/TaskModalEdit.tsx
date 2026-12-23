import type { ColumnId } from "@packages/shared/config/index";
import { COLUMN_IDS } from "@packages/shared/config/index-frontend";
import type { TaskModalEditProps } from "@packages/shared/types/components";
import type { PriorityLabel } from "@packages/shared/types/task/priority-level";
import type { Task } from "@packages/shared/types/task/task";
import { ArrowRight, FileText } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { DatePicker } from "@/src/layout/components/ui/date-picker";
import { DialogTitle } from "@/src/layout/components/ui/dialog";
import { CONTENT_MAX, TITLE_MAX } from "@/src/shared/lib/constants";
import { sanitizeHtml } from "@/src/shared/utils/sanitize";
import { PrioritySelect } from "../card/priority";
import { useTaskForm } from "../hooks/useTaskForm";
import { LazyTipTapEditorWithSuspense } from "../md-editor/lazy-tiptap-editor";
import { TaskDialogShell } from "./TaskDialogShell";

// Due dates are day-precision: noon UTC survives ±12h timezones without day-shift.
const toUTCNoonISO = (d: Date | undefined): string | null => {
	if (!d) return null;
	return new Date(
		Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12),
	).toISOString();
};

function TaskDetailsSkeleton({ label }: { label: string }) {
	const bar = "animate-pulse rounded bg-skeleton";

	return (
		<div
			role="status"
			aria-busy="true"
			aria-label={label}
			className="space-y-4 px-5 pt-4 pb-5"
		>
			<div className={`${bar} h-11 w-full rounded-xl`} />
			<div className="flex gap-2">
				<div className={`${bar} h-8 w-20`} />
				<div className={`${bar} h-8 w-28`} />
			</div>
			<div className="min-h-[200px] overflow-hidden rounded-lg border border-border bg-card">
				<div className={`${bar} h-10 rounded-none border-b border-border`} />
				<div className="space-y-3 px-4 py-4">
					<div className={`${bar} h-3 w-11/12`} />
					<div className={`${bar} h-3 w-4/5`} />
					<div className={`${bar} h-3 w-3/5`} />
				</div>
			</div>
		</div>
	);
}

// Column picker, touch twin of drag & drop (native <select> = the phone's
// own picker, keyboard/screen-reader support for free).
// value = column the task is in; onChange = column picked by the user.
function MoveToColumn({
	value,
	onChange,
}: {
	value: ColumnId;
	onChange: (colId: ColumnId) => void;
}) {
	const { t } = useTranslation();

	return (
		// Hidden from md up: on desktop drag & drop already covers this.
		<div className="hidden max-md:flex items-center gap-1.5">
			<ArrowRight
				className="size-3.5 shrink-0 text-muted-foreground"
				aria-hidden="true"
			/>
			<select
				aria-label={t("task.moveTo")}
				value={value}
				onChange={(e) => {
					// e.target.value is a string: keep only the known column ids.
					const colId = COLUMN_IDS.find((id) => id === e.target.value);
					if (colId) onChange(colId);
				}}
				className="cursor-pointer rounded-xl border border-border-subtle bg-card px-2.5 py-1.5 max-md:py-2.5 text-[13px] font-medium text-foreground shadow-sm transition-all duration-300 ease-spring hover:border-border-column focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 dark:border-border dark:hover:border-border-subtle"
			>
				{COLUMN_IDS.map((colId) => (
					<option key={colId} value={colId}>
						{t(`column.title.${colId}`)}
					</option>
				))}
			</select>
		</div>
	);
}

function DescriptionField({
	description,
	setDescription,
}: {
	description: string;
	setDescription: (v: string) => void;
}) {
	const { t } = useTranslation();
	const showCounter = description.length > CONTENT_MAX - 200;

	return (
		<div className="flex-1 min-h-0 px-5 pt-3 pb-4 flex flex-col gap-1.5">
			<div className="flex h-8 items-center justify-between">
				<div className="flex items-center gap-2 text-sm font-semibold text-foreground">
					<FileText
						className="h-4 w-4 shrink-0 text-muted-foreground"
						aria-hidden="true"
					/>
					{t("task.descriptionName")}
				</div>
				{showCounter && (
					<span className="text-xs font-mono tabular-nums text-muted-foreground">
						{description.length}/{CONTENT_MAX}
					</span>
				)}
			</div>
			<fieldset className="ml-6 min-w-0 flex flex-col rounded-lg border border-border bg-card focus-within:border-primary/50 focus-within:ring-4 focus-within:ring-primary/10 transition-all duration-300">
				<LazyTipTapEditorWithSuspense
					value={description}
					onChange={(v) =>
						setDescription(sanitizeHtml(v).slice(0, CONTENT_MAX))
					}
				/>
			</fieldset>
		</div>
	);
}

export function TaskModalEdit({
	task,
	onClose,
	onUpdate,
	onMove,
}: TaskModalEditProps) {
	const { t } = useTranslation();
	const handleUpdate = onUpdate
		? (
				id: Task["id"],
				u: {
					title: string;
					description: string;
					priority?: PriorityLabel;
					dueDate?: string | null;
				},
			) =>
				onUpdate(id, {
					...u,
					description: sanitizeHtml(u.description),
				}) as Promise<void>
		: undefined;
	const {
		title,
		setTitle,
		description,
		setDescription,
		priority,
		setPriority,
		dueDate,
		setDueDate,
		handleSave,
		error,
	} = useTaskForm(task, handleUpdate);

	const [isOpen, setIsOpen] = useState(true);
	const isClosing = useRef(false);
	const handleClose = useCallback(() => {
		if (isClosing.current) return;
		isClosing.current = true;
		void handleSave();
		setIsOpen(false);
	}, [handleSave]);
	const handleOpenChange = useCallback(
		(open: boolean) => {
			if (!open) handleClose();
		},
		[handleClose],
	);
	const finishClose = useCallback(() => onClose(), [onClose]);
	const colTitle = task ? t(`column.title.${task.colId}`) : "";

	// Same payload as a drop on the target column → reuses the board's
	// optimistic move (splice + rollback + archive). colId = picked column.
	const handleMoveTo = useCallback(
		(colId: ColumnId) => {
			if (!task || !onMove) return;
			void onMove({
				taskId: task.id, // task being moved
				colId, // destination column
				overTaskId: null, // null = append at the end of that column
				insertBefore: false, // ignored while overTaskId is null
			}).catch(() => {
				// Failed: the optimistic move already rolled back.
			});
		},
		[task, onMove],
	);

	useEffect(() => {
		if (!task) return;
		const h = (e: KeyboardEvent) => {
			if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
				e.preventDefault();
				handleClose();
			}
		};
		document.addEventListener("keydown", h);
		return () => document.removeEventListener("keydown", h);
	}, [task, handleClose]);

	const badge = (
		<span className="inline-flex items-center gap-1.5 text-xs font-medium bg-primary/10 text-primary rounded-full px-2.5 py-1">
			<span className="size-1.5 rounded-full bg-primary" aria-hidden />
			{colTitle}
		</span>
	);

	// Résumé du board en attendant le détail : modale ouverte, zéro action.
	// Fermer = annule, aucune sauvegarde possible.
	// Discriminant : le détail complet expose toujours `description`.
	if (task && !("description" in task)) {
		return (
			<TaskDialogShell
				open={isOpen}
				onOpenChange={handleOpenChange}
				maxW="max-w-[640px] sm:max-w-[720px]"
				badge={badge}
				closeLabel={t("task.close")}
				onCloseAutoFocus={finishClose}
				className="flex flex-col max-h-[85dvh]"
			>
				<DialogTitle className="sr-only">{task.title}</DialogTitle>
				<TaskDetailsSkeleton label={t("common.loading")} />
			</TaskDialogShell>
		);
	}

	return (
		<TaskDialogShell
			open={isOpen}
			onOpenChange={handleOpenChange}
			maxW="max-w-[640px] sm:max-w-[720px]"
			badge={badge}
			closeLabel={t("task.close")}
			onCloseAutoFocus={finishClose}
			className="flex flex-col max-h-[85dvh]"
		>
			<DialogTitle className="sr-only">
				{title || t("task.taskDetails")}
			</DialogTitle>

			<div className="flex-1 flex min-h-0 flex-col overflow-y-auto">
				<div className="px-5 pt-4">
					<label htmlFor="edit-task-title" className="sr-only">
						{t("task.titlePlaceholder")}
					</label>
					<input
						id="edit-task-title"
						value={title}
						onChange={(e) => setTitle(e.target.value.slice(0, TITLE_MAX))}
						placeholder={t("task.titlePlaceholder")}
						className="w-full bg-background border border-border rounded-xl px-3.5 py-3 text-[15px] font-medium leading-5 text-foreground placeholder:text-text-muted-hard outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all duration-300 ease-spring"
					/>
					<div className="mt-1.5 flex items-center justify-between">
						{title.length > TITLE_MAX - 40 && (
							<span
								className={`text-xs font-mono tabular-nums ${title.length >= TITLE_MAX ? "text-destructive" : title.length > TITLE_MAX - 20 ? "text-amber-600" : "text-muted-foreground"}`}
							>
								{title.length}/{TITLE_MAX}
							</span>
						)}
					</div>
				</div>

				<div className="px-5 pt-2.5 flex flex-wrap items-center gap-1.5">
					<PrioritySelect
						value={priority}
						onValueChange={setPriority}
						compact
					/>
					<DatePicker
						date={dueDate ? new Date(dueDate) : undefined}
						onSelect={(d) => setDueDate(toUTCNoonISO(d))}
						placeholder={t("task.selectDate")}
						triggerClassName="h-8 max-md:h-10 w-auto text-[13px] rounded-xl"
					/>
					{task && onMove && (
						<MoveToColumn value={task.colId} onChange={handleMoveTo} />
					)}
				</div>

				<DescriptionField
					description={description}
					setDescription={setDescription}
				/>
				{error && (
					<div className="mx-5 mb-4 p-2.5 bg-destructive/10 border border-destructive/20 rounded-xl">
						<p className="text-xs font-medium text-destructive" role="alert">
							{error}
						</p>
					</div>
				)}
			</div>
		</TaskDialogShell>
	);
}
