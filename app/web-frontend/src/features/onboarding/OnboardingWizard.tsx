/** Create the user's first project with instant archiving as the default behavior. */

// biome-ignore-all lint/suspicious/noConsole: Report a non-blocking setup failure during development.
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	createProject,
	type Project,
} from "@/src/features/board/api/projects";
import { getWorkspaces } from "@/src/features/board/api/workspaces";
import { ProjectStep } from "@/src/features/onboarding/steps/ProjectStep";
import { patchSettings } from "@/src/features/settings/api/settings";

type WizardStep = "project" | "loading";

export function OnboardingWizard() {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const { t } = useTranslation();
	const animFrameRef = useRef<number>(0);

	const [step, setStep] = useState<WizardStep>("project");
	const [progress, setProgress] = useState(0);
	const [projectName, setProjectName] = useState("");

	// Show progress while the project request is in flight.
	useEffect(() => {
		if (step !== "loading") return;

		const startTime = Date.now();
		const duration = 600;
		const target = 85;

		const animate = () => {
			const elapsed = Date.now() - startTime;
			const raw = Math.min(elapsed / duration, 1);
			const eased = 1 - (1 - raw) ** 3;
			setProgress(eased * target);

			if (raw < 1) {
				animFrameRef.current = requestAnimationFrame(animate);
			}
		};

		animFrameRef.current = requestAnimationFrame(animate);
		return () => cancelAnimationFrame(animFrameRef.current);
	}, [step]);

	const handleCreate = async (name: string) => {
		setProjectName(name);
		setStep("loading");

		try {
			// Every account boots with one seeded workspace ("My Workspace") —
			// a project must live in one, so grab its id first. First wins:
			// the seed guarantees a single workspace at this point.
			const workspaces = await getWorkspaces();
			const workspace = workspaces[0];
			if (!workspace) throw new Error("No workspace available");

			const project = await createProject({
				name,
				workspaceId: workspace.id,
			});

			queryClient.setQueryData<Project[]>(["projects"], (old) => [
				...(old ?? []),
				project,
			]);

			// The server default is instant; persist it without delaying navigation.
			void patchSettings({ archiveMode: "instant" }).catch(() => {
				if (import.meta.env.DEV) {
					console.warn("Failed to save archive mode preference");
				}
			});

			cancelAnimationFrame(animFrameRef.current);
			navigate({ to: "/kanban" });
		} catch {
			cancelAnimationFrame(animFrameRef.current);
			setProgress(0);
			// Keep the entered name if project creation fails.
			setStep("project");
		}
	};

	return (
		<div className="h-full w-full bg-surface-root flex items-center justify-center">
			{/* Project setup */}
			{step === "project" && (
				<div
					key="project"
					className="w-full animate-[fadeIn_0.35s_ease-out_forwards]"
				>
					<ProjectStep
						initialName={projectName}
						onSubmit={handleCreate}
						isSubmitting={false}
					/>
				</div>
			)}
			{step === "loading" && (
				<div
					key="loading"
					className="flex flex-col items-center justify-center h-full w-full px-6 animate-[fadeIn_0.35s_ease-out_forwards]"
				>
					<div className="max-w-md w-full mx-auto space-y-8 text-center">
						{/* Progress bar */}
						<div className="mx-auto">
							<div className="mx-auto h-1 w-48 bg-border-subtle rounded-full overflow-hidden">
								<div
									className="h-full bg-text-primary rounded-full transition-[width] duration-100"
									style={{ width: `${progress}%` }}
								/>
							</div>
						</div>

						{/* Project name */}
						<div className="relative h-12">
							<h1 className="text-2xl font-semibold tracking-tight text-text-primary absolute inset-0">
								{t("onboarding.creatingProject", { name: projectName })}
							</h1>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
