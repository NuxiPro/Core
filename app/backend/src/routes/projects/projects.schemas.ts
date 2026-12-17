import { z } from "@hono/zod-openapi";
import { COLUMN_IDS } from "@packages/shared/config/index-frontend";

export const createProjetInput = z.object({
	name: z
		.string()
		.trim()
		.min(1, { message: "At least 1 character" })
		.max(30)
    .transform((val) => val.replace(/\u0000/g, "")),
	description: z
    .string()
		.trim()
    .max(200, { message: "Description too long" })
		.transform((val) => val.replace(/\u0000/g, ""))
		.default(""),
	workspaceId: z.string(),
});

export const ProjetReponse = z.object({
	id: z.uuid({ version: "v7" }),
	name: z.string(),
	description: z.string().nullable(),
	slug: z.string(),
	createdAt: z.string(),
	workspaceId: z.uuid({ version: "v7" }),
});

export const projectIdParams = z.object({
	projectId: z.uuid({ version: "v7" }),
});

export const updateProjectInput = z
	.object({
		name: z.string().trim().min(1).max(30).optional(),
		description: z.string().trim().max(200).nullable().optional(),
	})
	.strict();

export const DeletedProject = z.object({
	id: z.uuid({ version: "v7", message: "Invalid ID: UUID format expected" }),
});

export const TaskSummaryResponse = z.object({
	id: z.uuid({ version: "v7" }),
	title: z.string().max(255),
	colId: z.enum(COLUMN_IDS),
	positionString: z.string(),
	createdAt: z.string(),
});

export const BoardResponse = z.object({
	id: z.uuid({ version: "v7" }),
	name: z.string(),
	slug: z.string(),
	description: z.string().nullable(),
	createdAt: z.string(),
	tasks: z.array(TaskSummaryResponse),
});

export const ErrorResponse = z.object({ message: z.string() });

export const ProjectListItem = z.object({
	id: z.string(),
	name: z.string(),
	slug: z.string(),
	description: z.string().nullable(),
	createdAt: z.string(),
	workspaceId: z.uuid({ version: "v7" }),
});
