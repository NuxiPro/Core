import type { ColumnConfig, ColumnId } from "../../config/index";
import type { CreateTaskInput, Task, TaskSummary } from "../task/task";

// Reusable handlers — DRY
export type TaskId = Task["id"];
export type TaskUpdateHandler = (
  taskId: TaskId,
  updates: Partial<Task>,
) => Promise<unknown>;
export type TaskDeleteHandler = (taskId: TaskId) => void;
export type TaskSelectHandler = (taskId: TaskId) => void;
// Move = the drag & drop payload, also usable from the task modal.
export type TaskMoveHandler = (variables: {
  taskId: TaskId; // task to move
  colId: ColumnId; // target column
  overTaskId: string | null; // neighbour to insert against; null = end of column
  insertBefore: boolean; // true = before the neighbour, false = after it
}) => Promise<unknown>;

// Colonnes
export interface ColumnHeaderProps {
  cfg: ColumnConfig;
  tasks: TaskSummary[];
  onAddTask?: (() => void) | undefined;
}

export interface TaskColumnProps {
  cfg: ColumnConfig;
  colId: ColumnId;
  tasks: TaskSummary[];
  onAdd: (data: CreateTaskInput) => void;
  onUpdate?: TaskUpdateHandler | undefined;
  onDelete: TaskDeleteHandler;
  onMove?: TaskMoveHandler | undefined;
  isLoading?: boolean | undefined;
  prefix?: string | undefined;
  activeTaskId?: TaskId | null | undefined;
  // Ids of tasks currently playing their archive exit animation
  // (instant archive mode — the card leaves after the animation ends).
  archivingTaskIds?: readonly string[] | undefined;
  // true for a few beats right after a task was archived — pulses the
  // Done column's archive button.
  archivePulse?: boolean | undefined;
}

// Cartes
export interface TaskCardProps {
  task: TaskSummary;
  onDelete: TaskDeleteHandler;
}

export interface TaskCardExtendedProps extends TaskCardProps {
  isSelected?: boolean | undefined;
  onOpenDetail?: TaskSelectHandler | undefined;
  isOverlay?: boolean | undefined;
  activeTaskId?: string | null | undefined;
  // True while the card plays its "filing away" animation after being
  // archived — it is about to leave the board, not be deleted.
  isArchiving?: boolean | undefined;
}

export interface UseTaskCardActionsParams {
  task: TaskSummary;
  onDelete: TaskDeleteHandler;
  onOpenDetail?: TaskSelectHandler | undefined;
}

export interface BoardScrollContainerProps {
  children: unknown;
  showArrows?: boolean | undefined;
}

export interface TaskListProps {
  colId: ColumnId;
  isLoading?: boolean | undefined;
  tasks: TaskSummary[];
  selectedTaskId: string | null;
  onSelectTask: TaskSelectHandler;
  onDeleteTask: TaskDeleteHandler;
  activeTaskId?: string | null | undefined;
  // Ids of tasks currently playing their archive exit animation.
  archivingTaskIds?: readonly string[] | undefined;
}

// Modals
export interface TaskModalCreateProps {
  colId: ColumnId;
  columnTitle: string;
  prefix?: string | undefined;
  onAdd: (data: CreateTaskInput) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export interface TaskModalEditProps {
  task: Task | TaskSummary | null;
  onClose: () => void;
  onUpdate?: TaskUpdateHandler | undefined;
  // Optional: absent in the archive dialog, where a task cannot be moved.
  onMove?: TaskMoveHandler | undefined;
}

export type TaskModalProps =
  | ({ mode: "create" } & TaskModalCreateProps)
  | ({ mode: "edit" } & TaskModalEditProps);

export interface EmptyStateProps {
  icon?: unknown;
  title: string;
  description?: string;
  action?: unknown;
}
