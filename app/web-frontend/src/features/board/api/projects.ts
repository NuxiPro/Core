import type {
  CreateProjectInput,
  Project,
} from "@packages/shared/types/project/projects";

export type { Project } from "@packages/shared/types/project/projects";

import { handleResponse } from "@/src/shared/api/handleResponse";
import { client } from "@/src/shared/lib/client";

export async function getProjects(): Promise<Project[]> {
  const response = await client.api.v1.projects.$get();

  return await handleResponse<Project[]>(
    response,
    "Failed to load projects",
    "projects/list",
  );
}

export async function createProject(
  data: CreateProjectInput,
): Promise<Project> {
  const response = await client.api.v1.projects.newProjects.$post({
    json: data,
  });

  return await handleResponse<Project>(
    response,
    "Failed to create project",
    "projects/create-project",
  );
}
