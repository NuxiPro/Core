import type { TaskSummary } from "@packages/shared/types/task/task";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { moveTaskMock } = vi.hoisted(() => ({ moveTaskMock: vi.fn() }));

vi.mock("../../api/tasks", () => ({ moveTask: moveTaskMock }));

import type { BoardData } from "../../types/board";
import { useReorderTask } from "../useReorderTask";

const projectId = "01990000-0000-7000-8000-000000000001";

// Fresh client per test — module-level so Wrapper stays a plain component.
let queryClient: QueryClient;

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

const makeTask = (id: string, colId: TaskSummary["colId"]): TaskSummary => ({
  id,
  projectId,
  title: `Task ${id}`,
  colId,
  createdAt: "2026-01-01T00:00:00.000Z",
  positionString: "a0",
});

const makeBoard = (tasks: TaskSummary[]): BoardData => ({
  id: projectId,
  name: "Project",
  prefix: "PRJ",
  description: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  tasks,
});

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});

describe("useReorderTask", () => {
  it("keeps the task on the board for the exit animation, then removes it when the server archived it", async () => {
    const task = makeTask("task-1", "todo");
    queryClient.setQueryData(["board", projectId], makeBoard([task]));
    queryClient.setQueryData(["archived", projectId], []);
    let resolveMove!: (result: { success: boolean; archived: boolean }) => void;
    moveTaskMock.mockReturnValue(
      new Promise((resolve) => {
        resolveMove = resolve;
      }),
    );

    const { result } = renderHook(() => useReorderTask(projectId), {
      wrapper: Wrapper,
    });

    const movePromise = result.current.moveTask({
      taskId: task.id,
      colId: "Done",
      overTaskId: null,
      insertBefore: false,
    });

    // Archive feedback starts immediately while the server request is pending.
    await waitFor(() => {
      expect(result.current.archivingIds).toContain(task.id);
    });
    const during = queryClient.getQueryData<BoardData>(["board", projectId]);
    expect(during?.tasks?.find((t) => t.id === task.id)?.colId).toBe("Done");
    expect(moveTaskMock).toHaveBeenCalledOnce();

    resolveMove({ success: true, archived: true });
    await movePromise;

    // The archive button pulse confirms the server accepted the archive.
    await waitFor(() => {
      expect(result.current.isArchivePulsing).toBe(true);
    });

    // Removal is delayed on purpose (750ms) — give the timer room to run.
    await waitFor(
      () => {
        const board = queryClient.getQueryData<BoardData>(["board", projectId]);
        expect(board?.tasks?.some((t) => t.id === task.id)).toBe(false);
      },
      { timeout: 2000 },
    );
    expect(result.current.archivingIds).not.toContain(task.id);
    expect(
      queryClient.getQueryState(["archived", projectId])?.isInvalidated,
      ).toBe(true);
  });

  it("does not optimistically archive when the user's mode is time-based", async () => {
    const task = makeTask("task-1", "todo");
    queryClient.setQueryData(["board", projectId], makeBoard([task]));
    queryClient.setQueryData(["settings"], { archiveMode: "time" });
    moveTaskMock.mockResolvedValue({
      success: true,
      archived: false,
      newPosition: "a1",
    });

    const { result } = renderHook(() => useReorderTask(projectId), {
      wrapper: Wrapper,
    });

    await result.current.moveTask({
      taskId: task.id,
      colId: "Done",
      overTaskId: null,
      insertBefore: false,
    });

    expect(result.current.archivingIds).not.toContain(task.id);
    expect(
      queryClient
        .getQueryData<BoardData>(["board", projectId])
        ?.tasks?.find((item) => item.id === task.id)?.colId,
    ).toBe("Done");
  });

  it("rolls back the immediate archive animation if the server rejects the move", async () => {
    const task = makeTask("task-1", "todo");
    queryClient.setQueryData(["board", projectId], makeBoard([task]));
    moveTaskMock.mockRejectedValue(new Error("network error"));

    const { result } = renderHook(() => useReorderTask(projectId), {
      wrapper: Wrapper,
    });

    await expect(
      result.current.moveTask({
        taskId: task.id,
        colId: "Done",
        overTaskId: null,
        insertBefore: false,
      }),
    ).rejects.toThrow("network error");

    expect(result.current.archivingIds).not.toContain(task.id);
    expect(
      queryClient
        .getQueryData<BoardData>(["board", projectId])
        ?.tasks?.find((item) => item.id === task.id)?.colId,
    ).toBe("todo");
  });

  it("keeps the task and applies the server position when it was only moved", async () => {
    const task = makeTask("task-1", "todo");
    const other = makeTask("task-2", "In_Progress");
    queryClient.setQueryData(["board", projectId], makeBoard([task, other]));
    queryClient.setQueryData(["archived", projectId], []);
    moveTaskMock.mockResolvedValue({
      success: true,
      archived: false,
      newPosition: "a1",
    });

    const { result } = renderHook(() => useReorderTask(projectId), {
      wrapper: Wrapper,
    });

    await result.current.moveTask({
      taskId: task.id,
      colId: "In_Progress",
      overTaskId: other.id,
      insertBefore: true,
    });

    await waitFor(() => {
      const board = queryClient.getQueryData<BoardData>(["board", projectId]);
      const moved = board?.tasks?.find((t) => t.id === task.id);
      expect(moved?.colId).toBe("In_Progress");
      expect(moved?.positionString).toBe("a1");
    });
    // A plain move must not pulse the archive button.
    expect(result.current.isArchivePulsing).toBe(false);
    expect(
      queryClient.getQueryState(["archived", projectId])?.isInvalidated,
    ).toBe(false);
  });
});
