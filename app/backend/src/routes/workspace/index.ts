import { createOpenAPIHono } from "@backend/src/openapi";
import { createWorkspaceHandler } from "./controler/CreateWorkspace";
import { getWorkspaceHandler } from "./controler/getWorkspace";
import { listWorkspacesHandler } from "./controler/list-workspace";
import {
	createWorkspaceRoute,
	getWorkspaceRoute,
	listWorkspacesRoute,
} from "./workspace.router";

export const workspaceModule = createOpenAPIHono()
	.openapi(createWorkspaceRoute, createWorkspaceHandler)
	.openapi(getWorkspaceRoute, getWorkspaceHandler)
	.openapi(listWorkspacesRoute, listWorkspacesHandler);
