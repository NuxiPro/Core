import { useTranslation } from "react-i18next";
import {
	isLanguage,
	type Language,
} from "@/src/features/settings/api/settings";
import { useTheme } from "@/src/shared/hooks/useTheme";

interface GeneralTabProps {
	language: string;
	setLanguage: (v: Language) => void;
	// Email notifications disabled until the feature ships (also blocked
	// server-side). Keep the wiring for when it returns.
	// emailNotifications: boolean;
	// setEmailNotifications: (v: boolean) => void;
}

/**
 * Onglet « Général » — tout est à mise à jour directe (langue, thème,
 * notifications) : application en temps réel, aucun bouton Save.
 */
export function GeneralTab({
	language,
	setLanguage,
	// emailNotifications,
	// setEmailNotifications,
}: GeneralTabProps) {
	const { theme, setTheme } = useTheme();
	const { t } = useTranslation();

	return (
		<div className="space-y-4">
			{/* Carte Préférences */}
			<section
				className="bg-[var(--surface-card)] border border-[var(--border)] rounded-xl p-4 space-y-4"
				aria-label={t("settings.general.preferences")}
			>
				{/* Langue */}
				<div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 md:gap-0 py-3 border-b border-[var(--border)]/40 first:pt-0 last:pb-0">
					<div className="space-y-0.5 pr-4">
						<h4
							className="text-sm font-medium text-[var(--text-primary)]"
							id="settings-language-label"
						>
							{t("settings.general.language")}
						</h4>
						<p className="text-xs text-[var(--text-label)]">
							{t("settings.general.languageDesc")}
						</p>
					</div>
					<select
						aria-labelledby="settings-language-label"
						value={language}
						onChange={(e) =>
							isLanguage(e.target.value) && setLanguage(e.target.value)
						}
						className="w-full md:w-48 bg-[var(--dialog-input-bg)] border border-[var(--dialog-input-border)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 hover:border-[var(--border-subtle)] transition-colors"
					>
						<option value="fr">{t("common.french")}</option>
						<option value="en">{t("common.english")}</option>
					</select>
				</div>

				{/* Thème */}
				<div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 md:gap-0 py-3 border-b border-[var(--border)]/40 first:pt-0 last:pb-0">
					<div className="space-y-0.5 pr-4">
						<h4 className="text-sm font-medium text-[var(--text-primary)]">
							{t("settings.general.theme")}
						</h4>
						<p className="text-xs text-[var(--text-label)]">
							{t("settings.general.themeDesc")}
						</p>
					</div>
					<div className="grid grid-cols-3 gap-2 w-full md:w-64">
						{(["light", "dark", "system"] as const).map((value) => (
							<button
								key={value}
								type="button"
								onClick={() => setTheme(value)}
								className={`relative p-2 rounded-lg border transition-colors duration-150 text-left ${
									theme === value
										? "border-primary bg-primary/5"
										: "border-[var(--border)] hover:border-[var(--border-subtle)]"
								}`}
							>
								<div
									className={
										value === "light"
											? "w-full h-7 rounded bg-zinc-100 border border-zinc-300 mb-1.5"
											: value === "dark"
												? "w-full h-7 rounded bg-zinc-950 border border-zinc-800 mb-1.5"
												: "w-full h-7 rounded bg-gradient-to-r from-zinc-100 to-zinc-950 border border-zinc-600 mb-1.5"
									}
								/>
								<p className="text-xs font-medium text-[var(--text-primary)]">
									{t(`settings.general.${value}`)}
								</p>
								{theme === value && (
									<div className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary" />
								)}
							</button>
						))}
					</div>
				</div>
			</section>

			{/* Carte Notifications — disabled: feature not ready yet.
			    The API call is commented out in useSettings and the server
			    blocks the field too. Restore when email notifications ship. */}
			{/*
			<section
				className="bg-[var(--surface-card)] border border-[var(--border)] rounded-xl p-4 space-y-4"
				aria-label={t("settings.general.notifications")}
			>
				<div className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
					<div className="space-y-0.5 pr-4">
						<h4 className="text-sm font-medium text-[var(--text-primary)]">
							{t("settings.general.emailNotifications")}
						</h4>
						<p className="text-xs text-[var(--text-label)]">
							{t("settings.general.emailNotificationsDesc")}
						</p>
					</div>
					<button
						type="button"
						role="switch"
						aria-checked={emailNotifications}
						aria-label={t("settings.general.emailNotifications")}
						onClick={() => setEmailNotifications(!emailNotifications)}
						className={`relative h-5 w-9 shrink-0 rounded-full border border-transparent transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface-card)] ${
							emailNotifications
								? "bg-primary"
								: "bg-[var(--border)] dark:bg-surface-hover dark:border-border-subtle"
						}`}
					>
						<span
							className={`absolute left-0.5 top-0.5 size-4 rounded-full transition-[transform,background-color] duration-150 ${
								emailNotifications
									? "translate-x-4 bg-white dark:bg-primary-foreground"
									: "translate-x-0 bg-white dark:bg-foreground"
							}`}
						/>
					</button>
				</div>
			</section>
			*/}
		</div>
	);
}
