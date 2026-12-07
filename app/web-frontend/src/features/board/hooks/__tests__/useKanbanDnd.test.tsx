import type { DragEndEvent, DragStartEvent } from "@dnd-kit/core";
import type { ColumnId } from "@packages/shared/config";
import type { TaskSummary } from "@packages/shared/types/task/task";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { useKanbanDnd } from "../useKanbanDnd";

describe("useKanbanDnd", () => {
  it("does not send an optimistic task ID to the move API", async () => {
    const task: TaskSummary = {
      id: "temp-1796570850659-gxl4",
      projectId: "project-1",
      title: "Pending task",
      colId: "todo",
      createdAt: "2026-01-01T00:00:00.000Z",
      positionString: "a0",
    };
    const tasksByColumn = {
      todo: [task],
      In_Progress: [],
      Done: [],
    } satisfies Record<ColumnId, TaskSummary[]>;
    const onMoveTask = vi.fn();
    const { result } = renderHook(() =>
      useKanbanDnd({ tasksByColumn, onMoveTask }),
    );

    act(() => {
      result.current.handleDragStart({
        active: { id: task.id },
      } as DragStartEvent);
    });

    await act(async () => {
      await result.current.handleDragEnd({
        active: { id: task.id },
        over: { id: "Done" },
      } as DragEndEvent);
    });

    expect(onMoveTask).not.toHaveBeenCalled();
    expect(result.current.activeTask).toBeNull();
  });
});
