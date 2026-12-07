import type { Task, TaskSummary } from "@packages/shared/types/task/task";
import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { useTaskForm } from "../hooks/useTaskForm";

const summary: TaskSummary = {
  id: "task-42",
  title: "Initial title",
  colId: "In_Progress",
  projectId: "project-1",
  positionString: "a0",
  createdAt: "2026-06-01T10:00:00Z",
};

const detail: Task = {
  ...summary,
  description: "Initial description",
  userId: "user-1",
};

describe("useTaskForm", () => {
  it("hydrates the form when a summary becomes a task detail without remounting", async () => {
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    const { result, rerender } = renderHook(
      ({ task }: { task: Task | TaskSummary }) => useTaskForm(task, onUpdate),
      { initialProps: { task: summary } },
    );

    rerender({ task: detail });

    await waitFor(() => {
      expect(result.current.title).toBe(detail.title);
      expect(result.current.description).toBe(detail.description);
    });

    act(() => result.current.setTitle("Edited title"));
    rerender({ task: { ...detail, title: "Updated server title" } });

    expect(result.current.title).toBe("Edited title");
  });
});
