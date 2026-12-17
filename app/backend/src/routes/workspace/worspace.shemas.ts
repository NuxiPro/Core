import { z } from "@hono/zod-openapi";

export const createWorkspaceSchema = z.object({
	name: z
		.string()
		.trim()
		.min(1, "Name is required")
		.max(30, "Workspace name must not exceed 30 characters")
    .transform((val) => val.replace(/\u0000/g, "")),
});

export const WorkspaceReponse = z.object({
	id: z.uuid({ version: "v7" }),
	name: z.string(),
	createdAt: z.string(),
});
