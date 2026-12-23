import { Link, useLocation } from "@tanstack/react-router";
import { Fragment } from "react";
import { useProjects } from "@/src/features/board/hooks/useProjects";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@/src/layout/components/ui/breadcrumb";
import { slugify } from "@/src/shared/utils/utils";

export function AppBreadcrumb() {
	const { pathname } = useLocation();
	const { projects } = useProjects();

	const parts = pathname.split("/").filter(Boolean);
	if (!parts.length) return null;

	// The URL only holds the project slug — resolve it to the real project
	// name so the breadcrumb always matches the sidebar (same source, same casing).
	const nameBySlug = new Map<string, string>();
	for (const project of projects) {
		nameBySlug.set(project.slug, project.name);
		nameBySlug.set(slugify(project.name), project.name);
	}

	return (
		<Breadcrumb className="min-w-0 flex-1">
			<BreadcrumbList className="flex-nowrap whitespace-nowrap overflow-hidden">
				{parts.map((part, i) => {
					const isLast = i === parts.length - 1;
					const to = `/${parts.slice(0, i + 1).join("/")}`;
					// Exact stored name for projects; URL label for the rest.
					const projectName = nameBySlug.get(part);
					const label = projectName ?? part.replace(/-/g, " ");
					return (
						<Fragment key={to}>
							<BreadcrumbItem className="min-w-0">
								{isLast ? (
									<BreadcrumbPage
										className={`${projectName ? "" : "capitalize"} truncate`}
									>
										{label}
									</BreadcrumbPage>
								) : (
									<BreadcrumbLink asChild className="truncate">
										<Link
											to={to}
											className={projectName ? undefined : "capitalize"}
										>
											{label}
										</Link>
									</BreadcrumbLink>
								)}
							</BreadcrumbItem>
							{!isLast && <BreadcrumbSeparator className="shrink-0" />}
						</Fragment>
					);
				})}
			</BreadcrumbList>
		</Breadcrumb>
	);
}
