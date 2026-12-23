/**
 * /p Route (layout)
 *
 * Route parente — rend le child route via <Outlet />.
 * Le redirect /p → /p/{slug} est dans p.index.tsx.
 */

import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_dashboard/p")({
	component: KanbanLayout,
});

function KanbanLayout() {
	return <Outlet />;
}
