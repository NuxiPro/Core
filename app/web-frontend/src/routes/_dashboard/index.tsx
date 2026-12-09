import { createFileRoute, redirect } from "@tanstack/react-router";
import { getProjects } from "@/src/features/board/api/projects";

export const Route = createFileRoute("/_dashboard/")({
	loader: async () => {
		// Gate on PROJECTS, not workspaces: every account boots with the
		// seeded "My Workspace", so a workspace check would always skip
		// onboarding. No localStorage — the server is the source of truth,
		// identical on every browser and impossible to clear by accident.
		const projects = await getProjects();
		if (!projects || projects.length === 0) {
			throw redirect({
				to: "/onboarding",
				search: { error: undefined },
			});
		}

		// Redirige vers /kanban → KanbanIndex utilise useProjects() (cache React Query)
		throw redirect({ to: "/kanban" });
	},
	component: () => null,
});
