import { useLocation, useNavigate } from "@tanstack/react-router";
import {
  BuildingIcon,
  Check,
  ChevronDown,
  Plus,
  RefreshCw,
} from "lucide-react";
import type { ComponentProps } from "react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useProjects } from "@/src/features/board/hooks/useProjects";
import { useWorkspaceSelection } from "@/src/features/board/WorkspaceSelectionProvider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/src/layout/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
} from "@/src/layout/components/ui/sidebar";
import { Skeleton } from "@/src/layout/components/ui/skeleton";
import { useAuth } from "@/src/shared/hooks/useAuth";
import { findProjectBySlug } from "@/src/shared/utils/utils";
import { NavProjects } from "./nav-projects";
import { NavUser } from "./nav-user";
import { NewProjectDialog } from "./new-project-dialog";
import { NewWorkspaceDialog } from "./new-workspace-dialog";

export function AppSidebar({ ...props }: ComponentProps<typeof Sidebar>) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { projects, isLoading, isError: projectsError } = useProjects();
  const {
    workspaces,
    workspacesLoading,
    workspacesError,
    currentWorkspace,
    selectWorkspace: setCurrentWorkspace,
  } = useWorkspaceSelection();
  const [createWorkspaceOpen, setCreateWorkspaceOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const slugMatch = location.pathname.match(/\/kanban\/([^/]+)/);
  const slug = slugMatch?.[1] ?? "";
  const matchedProject = findProjectBySlug(projects, slug);
  const activeProjectId = matchedProject?.id;

  const visibleProjects = currentWorkspace
    ? projects.filter((project) => project.workspaceId === currentWorkspace.id)
    : [];

  const selectWorkspace = (workspaceId: string) => {
    if (workspaceId === currentWorkspace?.id) return;

    setCurrentWorkspace(workspaceId);

    const firstProject = projects.find(
      (project) => project.workspaceId === workspaceId,
    );
    if (firstProject) {
      navigate({
        to: "/kanban/$projectSlug",
        params: { projectSlug: firstProject.slug },
        replace: true,
      });
    } else {
      navigate({ to: "/kanban", replace: true });
    }
  };

  const userData = user || {
    name: t("sidebar.defaultUserName"),
    email: t("sidebar.defaultUserEmail"),
    avatar: "",
  };

  return (
    <Sidebar variant="inset" className="z-1" {...props}>
      <SidebarContent className="bg-sidebar">
        {/* ZONE HAUTE — sélecteur workspace, hauteur fixe */}
        <SidebarHeader className="shrink-0 p-3 pb-0">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                disabled={workspacesLoading}
                aria-busy={workspacesLoading}
                aria-label={
                  workspacesLoading
                    ? t("common.loading")
                    : (currentWorkspace?.name ?? t("sidebar.noWorkspace"))
                }
                className="flex h-10 w-full cursor-pointer items-center gap-2 rounded-lg border border-border-subtle bg-sidebar px-3 text-left transition-colors hover:border-primary/40 hover:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
              >
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-sidebar-foreground">
                  {workspacesLoading ? (
                    <Skeleton className="h-3.5 w-24 rounded-sm motion-reduce:animate-none" />
                  ) : (
                    (currentWorkspace?.name ?? t("sidebar.noWorkspace"))
                  )}
                </span>
                <ChevronDown className="size-3.5 shrink-0 text-sidebar-foreground" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" sideOffset={4} className="w-56">
              {workspaces.map((workspace) => (
                <DropdownMenuItem
                  key={workspace.id}
                  className="flex cursor-pointer items-center gap-2"
                  onSelect={() => selectWorkspace(workspace.id)}
                >
                  <BuildingIcon className="size-3.5 text-muted-foreground" />
                  <span className="flex-1 truncate">{workspace.name}</span>
                  {workspace.id === currentWorkspace?.id && (
                    <Check className="size-3.5 text-primary" />
                  )}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => setCreateWorkspaceOpen(true)}
                className="flex cursor-pointer items-center gap-2"
              >
                <Plus className="size-3.5 text-muted-foreground" />
                <span>{t("sidebar.newWorkspace")}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <NewWorkspaceDialog
            open={createWorkspaceOpen}
            onOpenChange={setCreateWorkspaceOpen}
            onCreated={(workspace) => selectWorkspace(workspace.id)}
          />
        </SidebarHeader>

        {/* ZONE CENTRALE — scroll interne, ne pousse jamais le footer */}
        <div className="px-5 pt-2.5" aria-hidden>
          <div className="h-px bg-gradient-to-r from-transparent via-border to-transparent" />
        </div>
        <div className="flex min-h-0 flex-1 flex-col px-3 pt-3">
          <div className="flex shrink-0 items-center justify-between px-2.5 pb-1">
            <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              {t("sidebar.projects")}
            </span>
            <NewProjectDialog
              workspaceId={currentWorkspace?.id}
              trigger={
                <button
                  type="button"
                  className="rounded p-0.5 cursor-pointer transition-colors hover:bg-sidebar-accent"
                  aria-label={t("sidebar.newProject")}
                >
                  <Plus
                    className="size-3.5 text-muted-foreground hover:text-sidebar-foreground"
                    aria-hidden
                  />
                </button>
              }
            />
          </div>
          <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto pb-2">
            <NavProjects
              projects={visibleProjects}
              isLoading={isLoading}
              isError={projectsError}
              activeProjectId={activeProjectId}
            />
          </div>
        </div>

        {/* ZONE BASSE — profil, toujours visible */}
        <div className="mt-auto shrink-0 px-5 pt-2.5" aria-hidden>
          <div className="h-px bg-gradient-to-r from-transparent via-border to-transparent" />
        </div>
        <div className="p-3">
          <NavUser user={userData} />
        </div>
        {(workspacesError || projectsError) && (
          <div
            role="alert"
            className="fixed bottom-4 right-4 z-[100] w-[min(92vw,420px)] rounded-xl border border-border-subtle bg-surface-card/95 p-3 shadow-lg backdrop-blur-md"
          >
            <p className="text-sm font-medium text-text-primary">
              {t("sidebar.loadErrorTitle")}
            </p>
            <p className="mt-1 text-xs leading-5 text-text-label">
              {t("sidebar.loadErrorDescription")}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              {t("sidebar.refreshPage")}
            </button>
          </div>
        )}
      </SidebarContent>
    </Sidebar>
  );
}
