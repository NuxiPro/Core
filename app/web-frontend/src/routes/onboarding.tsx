/**
 * /onboarding Route
 *
 * Page d'onboarding — wizard multi-étapes pour créer le premier projet.
 */

import { createFileRoute, redirect } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { resolveSession } from "@/src/shared/lib/auth-guard";
import { getProjects } from "../features/board/api/projects";

// Start the chunk fetch now, not on first render: routeTree.gen.ts imports
// this module statically, so the download runs while #root-loader still
// covers the screen. Without it the wizard loads after the overlay fades.
const wizardChunk = import("../features/onboarding/OnboardingWizard").then(
	(m) => ({ default: m.OnboardingWizard }),
);

const OnboardingWizard = lazy(() => wizardChunk);

export const Route = createFileRoute("/onboarding")({
	validateSearch: (search: Record<string, unknown>) => ({
		error: typeof search.error === "string" ? search.error : undefined,
	}),
	loader: async ({ location }) => {
		const queryString = location.href.split("?", 2)[1]?.split("#", 1)[0] ?? "";
		const error = new URLSearchParams(queryString).get("error");

		// Expired or invalid magic link: dedicated feedback page.
		// Carry the code through — otherwise /link-expired can only guess.
		if (error) {
			throw redirect({ to: "/link-expired", search: { error } });
		}
		const session = await resolveSession();
		if (!session) {
			throw redirect({ to: "/login" });
		}

		// Already has a project → nothing to onboard. PROJECTS (not
		// workspaces): the seed always creates one, so a workspace check
		// would redirect every new account straight to the board.
		const projects = await getProjects();
		if (projects.length > 0) {
			throw redirect({ to: "/kanban" });
		}

		return { session };
	},
	component: OnboardingPage,
});

function OnboardingPage() {
	return (
		<Suspense
			fallback={
				<div className="min-h-screen bg-surface-root flex items-center justify-center">
					<div className="text-sm text-text-label">loading...</div>
				</div>
			}
		>
			<OnboardingWizard />
		</Suspense>
	);
}
