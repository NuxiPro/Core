import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { MailIcon } from "@/src/layout/components/ui/auth-icons";
import { BrandLogo } from "@/src/layout/components/ui/BrandLogo";
import { CURRENT_YEAR } from "@/src/shared/lib/constants";

export const Route = createFileRoute("/_auth/verify-email")({
	component: RouteComponent,
});

function RouteComponent() {
	const { t } = useTranslation();
	const search = useSearch({ strict: false }) as { email?: string };
	const email = search?.email ?? "";

	return (
		<div className="dark w-full h-full min-h-dvh flex flex-col items-center bg-background text-foreground font-sans selection:bg-primary/30 px-4 pt-[calc(2rem_+_env(safe-area-inset-top))] pb-[calc(2rem_+_env(safe-area-inset-bottom))] overflow-y-auto">
			{/* my-auto: never clip the top when the mobile keyboard shrinks the viewport */}
			<div className="my-auto w-full auth-column space-y-8">
				{/* Brand + Icône */}
				<div className="text-center animate-fade-in-up space-y-4">
					<BrandLogo />
					<div className="mx-auto flex items-center justify-center size-16 rounded-2xl bg-card border border-border">
						<MailIcon className="text-muted-foreground" />
					</div>
				</div>

				{/* Message */}
				<div className="space-y-3 text-center animate-fade-in-up animate-delay-75">
					<h1 className="text-xl font-semibold text-foreground">
						{t("auth.verifyEmailTitle")}
					</h1>
					<p className="text-sm text-muted-foreground leading-relaxed">
						{t("auth.verifyEmailDescription")}
					</p>
					{email && (
						<p className="max-w-full break-all text-sm font-medium text-foreground bg-card border border-border rounded-lg px-3 py-2 inline-block">
							{email}
						</p>
					)}
				</div>

				{/* Instructions */}
				<div className="space-y-3 animate-fade-in-up animate-delay-150">
					<p className="text-xs text-muted-foreground text-center">
						{t("auth.verifyEmailCheckSpam")}
					</p>
				</div>

				{/* Liens */}
				<div className="space-y-3 text-center animate-fade-in-up animate-delay-200">
					<Link
						to="/login"
						className="inline-flex min-h-11 items-center justify-center px-3 text-sm text-foreground font-medium underline underline-offset-4 hover:text-muted-foreground transition-colors duration-300"
					>
						{t("auth.verifyEmailGoToLogin")}
					</Link>
				</div>

				{/* Footer inside the centered block: keeps the desktop group centered */}
				<div className="mt-8 pb-2 text-center text-xs text-text-muted-hard">
					&copy; {CURRENT_YEAR} {t("brand.name")}. {t("brand.tagline")}
				</div>
			</div>
		</div>
	);
}
