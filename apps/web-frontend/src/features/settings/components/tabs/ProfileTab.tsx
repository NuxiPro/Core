import { useTranslation } from "react-i18next";
import {
	Avatar,
	AvatarFallback,
	AvatarImage,
} from "@/src/layout/components/ui/avatar";
import { UserIcon } from "@/src/layout/components/ui/user-icon";

interface ProfileTabProps {
	user: { name: string; email: string; avatar: string } | null;
	isOAuth: boolean;
	email: string;
	setEmail: (v: string) => void;
}

/**
 * Onglet « Compte & Sécurité » — identité + e-mail (validation manuelle via
 * le footer sticky de la modale) + statut de sécurité (lecture seule).
 */
export function ProfileTab({
	user,
	isOAuth,
	email,
	setEmail,
}: ProfileTabProps) {
	const { t } = useTranslation();

	// Données serveur uniquement — aucun placeholder inventé.
	const displayName = user?.name?.trim() || user?.email || "";

	return (
		<div className="space-y-4">
			{/* Carte Compte — identité */}
			<section
				className="bg-[var(--surface-card)] border border-[var(--border)] rounded-xl p-4 space-y-4"
				aria-label={t("settings.profile.label")}
			>
				<div className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
					{/* Same avatar as the sidebar: session photo, else the same
					    UserIcon fallback. The ring is pure box-shadow — no layout
					    shift, OAuth crop untouched (object-cover). */}
					<Avatar className="h-10 w-10 rounded-full shrink-0 ring-1 ring-border-subtle ring-offset-2 ring-offset-[var(--surface-card)]">
						<AvatarImage
							src={user?.avatar}
							alt={displayName}
							className="rounded-full"
						/>
						<AvatarFallback className="rounded-full bg-secondary">
							<UserIcon className="size-8 text-[var(--text-primary)]" />
						</AvatarFallback>
					</Avatar>
					<div className="min-w-0 space-y-0.5">
						<p className="text-sm font-medium text-[var(--text-primary)] truncate">
							{displayName}
						</p>
						{/* Email only when it isn't already the title (with no
						    name the title IS the email — no duplicate line). */}
						{user?.email && user.email !== displayName && (
							<p className="text-xs text-[var(--text-label)] truncate">
								{user.email}
							</p>
						)}
						<span className="inline-block text-[11px] text-[var(--text-muted-hard)] font-mono">
							{isOAuth ? "OAuth" : "Email"}
						</span>
					</div>
				</div>
			</section>

			{/* Carte Informations — e-mail */}
			<section
				className="bg-[var(--surface-card)] border border-[var(--border)] rounded-xl p-4 space-y-4"
				aria-label={t("settings.profile.personalInfo")}
			>
				<div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 md:gap-0 py-3 first:pt-0 last:pb-0">
					<div className="space-y-0.5 pr-4">
						<label
							htmlFor="profile-email"
							className="text-sm font-medium text-[var(--text-primary)]"
						>
							{t("settings.profile.email")}
						</label>
						<p className="text-xs text-[var(--text-label)]">
							{t("settings.profile.emailDesc")}
						</p>
					</div>
					<input
						id="profile-email"
						type="email"
						value={email}
						onChange={(e) => setEmail(e.target.value)}
						className="w-full md:w-64 bg-[var(--dialog-input-bg)] border border-[var(--dialog-input-border)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 hover:border-[var(--border-subtle)] transition-colors"
					/>
				</div>
			</section>

			{/* Carte Sécurité — statut du compte (lecture seule) */}
			<section
				className="bg-[var(--surface-card)] border border-[var(--border)] rounded-xl p-4 space-y-4"
				aria-label={t("settings.security.accountSecurity")}
			>
				<div className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
					<div className="space-y-0.5 pr-4">
						<div className="flex flex-wrap items-center gap-2">
							<h4 className="text-sm font-medium text-[var(--text-primary)]">
								{t("settings.security.accountSecurity")}
							</h4>
							{/* Status pill: this section is still being built. */}
							<span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
								{t("common.inDevelopment")}
							</span>
						</div>
						{isOAuth ? (
							<p className="text-xs text-[var(--text-label)]">
								{t("settings.security.oauthAccount")} —{" "}
								{t("settings.security.oauthAccountDesc")}
							</p>
						) : (
							<p className="text-xs text-[var(--text-label)]">
								{t("settings.security.emailAccountDesc")}
							</p>
						)}
					</div>
				</div>
			</section>
		</div>
	);
}
