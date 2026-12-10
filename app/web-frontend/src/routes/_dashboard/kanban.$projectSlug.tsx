/**
 * /kanban/$projectSlug Route
 *
 * Route dynamique — le slug encode le nom du projet.
 * Ex: /kanban/marketing-q3-a671
 */

import { createFileRoute, Outlet, useMatches } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { KanbanSkeleton } from "@/src/features/board/components/KanbanSkeleton";

const KanbanBoard = lazy(() =>
	import("../../features/board/components/KanbanBoard").then((m) => ({
		default: m.KanbanBoard,
	})),
);

export const Route = createFileRoute("/_dashboard/kanban/$projectSlug")({
	component: KanbanRoute,
});

function KanbanRoute() {
	// /settings et /archive sont des pages pleines écran : elles remplacent
	// le board (qui remonte depuis son cache quand on en revient).
	const matches = useMatches();
	const isFullPageOpen = matches.some(
		(match) =>
			match.routeId === "/_dashboard/kanban/$projectSlug/settings" ||
			match.routeId === "/_dashboard/kanban/$projectSlug/archive",
	);

	return (
		<>
			{!isFullPageOpen && (
				<Suspense fallback={<KanbanSkeleton />}>
					<KanbanBoard />
				</Suspense>
			)}
			<Outlet />
		</>
	);
}
