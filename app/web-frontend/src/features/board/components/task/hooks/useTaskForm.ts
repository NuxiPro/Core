import type { PriorityLabel } from "@packages/shared/types/task/priority-level";
import type {
  ArchivedTask,
  ArchivedTaskSummary,
  Task,
  TaskSummary,
} from "@packages/shared/types/task/task";
import { useEffect, useState } from "react";
import { useAsyncHandler } from "@/src/shared/hooks/useAsyncHandler";

// Hook pour gérer l'état du formulaire et la logique de sauvegarde avec gestion d'erreur
// `ArchivedTaskSummary` = the light list row: no priority/dueDate/description
// yet, the form only runs once the full detail has arrived.
export function useTaskForm(
  task: Task | TaskSummary | ArchivedTask | ArchivedTaskSummary | null,
  onUpdate?: (
    id: string,
    updates: {
      title: string;
      description: string;
      priority?: PriorityLabel;
      dueDate?: string | null;
    },
  ) => Promise<void>,
) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<PriorityLabel>("none");
  const [dueDate, setDueDate] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { isSaving, handle } = useAsyncHandler({
    onError: (msg) => {
      setError(msg);
    },
  });

  // Sync once the selected task detail arrives; do not reset edits on ordinary renders.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only ID/detail readiness should reset the form.
  useEffect(() => {
    if (task && "description" in task) {
      setTitle(task.title);
      setDescription(task.description ?? "");
      setPriority(task.priority ?? "none");
      setDueDate(task.dueDate ?? null);
      setError(null);
    }
  }, [task?.id, task && "description" in task]);

  const handleSave = () => {
    if (!task || !onUpdate || !("description" in task)) return;
    const taskDescription =
      "description" in task ? (task.description ?? "") : "";
    const hasChanged =
      title !== task.title ||
      description !== taskDescription ||
      priority !== (task.priority ?? "none") ||
      dueDate !== (task.dueDate ?? null);
    if (!hasChanged) return;
    setError(null);
    return handle(() =>
      onUpdate(task.id, { title, description, priority, dueDate }),
    );
  };

  return {
    title,
    setTitle,
    description,
    setDescription,
    priority,
    setPriority,
    dueDate,
    setDueDate,
    handleSave,
    isSaving,
    error,
  };
}
