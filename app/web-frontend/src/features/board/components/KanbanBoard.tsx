import { DndContext, DragOverlay } from "@dnd-kit/core";
import { COLUMNS, type ColumnId } from "@packages/shared/config/index";
import { COLUMN_IDS } from "@packages/shared/config/index-frontend";
import type { TaskSummary } from "@packages/shared/types/task/task";
import { useRouter } from "@tanstack/react-router";
import { useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { BoardScrollContainer } from "@/src/features/board/components/BoardScrollContainer";
import Column from "@/src/features/board/components/column/Column";
import { KanbanSkeleton } from "@/src/features/board/components/KanbanSkeleton";
import TaskCardView from "@/src/features/board/components/task/card/TaskCardView";
import { useProjects } from "@/src/features/board/hooks/useProjects";
import { useReorderTask } from "@/src/features/board/hooks/useReorderTask";
import { useTasks } from "@/src/features/board/hooks/useTasks";
import { Route } from "@/src/routes/_dashboard/kanban.$projectSlug";
import { findProjectBySlug } from "@/src/shared/utils/utils";
import { useKanbanDnd } from "../hooks/useKanbanDnd";

export function KanbanBoard() {
	const { projectSlug: slug } = Route.useParams();
	const navigate = Route.useNavigate();
	const router = useRouter();
	const { t } = useTranslation();
	const { projects, isLoading: isLoadingProjects } = useProjects();

	// Warm the archive route chunk when the user aims at the archive button
	// (hover/focus — the preload="intent" idea): the click then lands on an
	// already-loaded page. Without hover it still works — TanStack keeps the
	// board on screen until the chunk is ready.
	const preloadArchive = () => {
		void router.preloadRoute({
			to: "/kanban/$projectSlug/archive",
			params: { projectSlug: slug },
		});
	};

	const matchedProject = useMemo(
		() => findProjectBySlug(projects, slug),
		[projects, slug],
	);
	const projectId = matchedProject?.id ?? null;

	const { tasks, prefix, isLoading, addTask, updateTask, deleteTask } =
		useTasks(projectId);

	const { moveTask, archivingIds, isArchivePulsing } =
		useReorderTask(projectId);

	// Group by column, preserving cache order (optimistic splice + server order).
	// No re-sort here: sorting by positionString would cancel the local drop.
	const tasksByColumn = useMemo(() => {
		const grouped = {} as Record<ColumnId, TaskSummary[]>;
		for (const colId of COLUMN_IDS) grouped[colId] = [];
		for (const task of tasks) grouped[task.colId]?.push(task);
		return grouped;
	}, [tasks]);

	// Column titles are localized once, at the source: COLUMNS keeps the
	// English default, every header and modal below just shows cfg.title.
	const columns = useMemo(
		() =>
			COLUMN_IDS.map((id) => ({
				id,
				cfg: { ...COLUMNS[id], title: t(`column.title.${id}`) },
			})),
		[t],
	);

	const {
		activeTask,
		sensors,
		collisionDetection,
		handleDragStart,
		handleDragEnd,
		handleDragCancel,
	} = useKanbanDnd({
		tasksByColumn,
		onMoveTask: moveTask,
	});

	useEffect(() => {
		if (isLoadingProjects || projects.length === 0 || matchedProject) return;
		const first = projects[0];
		navigate({
			to: "/kanban/$projectSlug",
			params: { projectSlug: first.slug },
			replace: true,
		});
	}, [isLoadingProjects, projects, matchedProject, navigate]);

	if (isLoadingProjects) {
		return <KanbanSkeleton />;
	}

	if (!projectId) return null;

	return (
		<div className="h-full min-h-0 w-full bg-[radial-gradient(ellipse_at_top,var(--tw-gradient-stops))] from-primary/5 via-surface-workspace to-surface-workspace">
			<BoardScrollContainer showArrows>
				<DndContext
					sensors={sensors}
					collisionDetection={collisionDetection}
					onDragStart={handleDragStart}
					onDragEnd={handleDragEnd}
					onDragCancel={handleDragCancel}
				>
					{columns.map(({ id, cfg }) => (
						<div
							key={id}
							className="shrink-0 h-full min-h-0 snap-start w-[85vw] sm:w-[340px] lg:flex-1 lg:w-auto lg:min-w-[280px] transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform"
						>
							<Column
								cfg={cfg}
								colId={id as ColumnId}
								tasks={tasksByColumn[id]}
								prefix={prefix}
								onAdd={addTask}
								onUpdate={updateTask}
								onDelete={deleteTask}
								onMove={moveTask}
								isLoading={isLoading}
								activeTaskId={activeTask?.id ?? null}
								archivingTaskIds={archivingIds}
								archivePulse={isArchivePulsing}
								onArchiveOpen={() =>
									navigate({
										to: "/kanban/$projectSlug/archive",
										params: { projectSlug: slug },
									})
								}
								onArchivePreload={preloadArchive}
							/>
						</div>
					))}
					<DragOverlay dropAnimation={null}>
						{activeTask ? (
							<TaskCardView task={activeTask} isOverlay onDelete={() => {}} />
						) : null}
					</DragOverlay>
				</DndContext>
			</BoardScrollContainer>
		</div>
	);
}
