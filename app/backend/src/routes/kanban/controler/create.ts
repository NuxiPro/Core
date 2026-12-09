import { getColumnId } from "@backend/src/config/index";
import { db } from "@backend/src/drizzle/connection/index";
import {
	cardsTable,
	projectsTable,
} from "@backend/src/drizzle/schemas/workspace";
import { buildTask } from "@backend/src/logique/column/task";
import { createLogger } from "@backend/src/logique/logging/logger";
import type { AppEnv } from "@backend/src/types/app-env";
import type { RouteHandler } from "@hono/zod-openapi";
import { and, eq, max } from "drizzle-orm";
import type { createTaskRoute } from "../task.router";

const log = createLogger("kanban/create");

/**
 * Creates a task at the bottom of a column.
 *
 * Runs on the pool without an explicit transaction: the unique index
 * cards_userId_projectId_position_uniq rejects concurrent duplicates,
 * and the retry loop below re-reads the last position. 3 queries instead
 * of BEGIN/SELECT/INSERT/COMMIT, which matters against a remote database.
 */
export const createTaskHandler: RouteHandler<
	typeof createTaskRoute,
	AppEnv
> = async (c) => {
	const user = c.get("user");
	const projectId = c.req.param("projectId");
	const data = c.req.valid("json");

	try {
		// Two creates can read the same last position and build the same key.
		// The loser hits the unique index (23505) and retries with a fresh read.
		for (let attempt = 0; attempt < 3; attempt++) {
			try {
				// Ownership check: the project must exist and belong to the user.
				const [project] = await db
					.select({ id: projectsTable.id })
					.from(projectsTable)
					.where(
						and(
							eq(projectsTable.id, projectId),
							eq(projectsTable.userId, user.id),
						),
					);

				if (!project) {
					log.error("[create-task] Project not found", { projectId });
					return c.json({ message: "Project not found" }, 404);
				}

				// Highest key already used in the target column; null = empty column.
				const targetQuadrant = getColumnId(data.colId);
				const [last] = await db
					.select({ positionString: max(cardsTable.positionString) })
					.from(cardsTable)
					.where(
						and(
							eq(cardsTable.userId, user.id),
							eq(cardsTable.projectId, project.id),
							eq(cardsTable.quadrant, targetQuadrant),
						),
					);

				// buildTask derives the fractional key between `last` and the end.
				const builtTask = buildTask(
					data,
					project.id,
					last?.positionString ?? null,
					null,
				);

				await db.insert(cardsTable).values({
					id: builtTask.id,
					userId: user.id,
					projectId: project.id,
					title: builtTask.title,
					positionString: builtTask.positionString,
					quadrant: targetQuadrant,
					createdAt: new Date(builtTask.createdAt),
					updatedAt: new Date(builtTask.createdAt),
				});

				return c.json(builtTask, 201);
			} catch (err) {
				// Only unique violations are retryable; anything else bubbles up.
				// Drizzle nests the pg error, so inspect message and code at depth.
				const seen: string[] = [];
				let cur: unknown = err;
				for (let depth = 0; depth < 4 && cur; depth++) {
					if (cur instanceof Error) seen.push(cur.message);
					const code = (cur as { code?: unknown })?.code;
					if (typeof code === "string") seen.push(code);
					cur = (cur as { cause?: unknown })?.cause;
				}
				const isConflict = /23505|duplicate key|unique constraint/i.test(
					seen.join(" | "),
				);
				if (!isConflict) throw err;
				if (attempt === 2) throw err;
			}
		}

		// Unreachable: the loop only exits through a return or a throw.
		return c.json({ message: "Internal server error" }, 500);
	} catch (err) {
		log.error("[POST /newTask] DB error", {
			projectId,
			error: err instanceof Error ? err.message : String(err),
		});
		return c.json({ message: "Internal server error" }, 500);
	}
};
