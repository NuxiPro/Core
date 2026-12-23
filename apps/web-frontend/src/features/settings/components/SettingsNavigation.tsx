import { Settings } from "lucide-react";
import { useTranslation } from "react-i18next";

export type SettingsTab = "general" | "profile" | "archiving";

const NAV_ITEMS: Array<{
	id: SettingsTab;
	labelKey: string;
	iconTitle: string;
	path: string;
	// Auto-archiving ships with the archive server work: the tab stays
	// visible but disabled, so users see it's coming (in development).
	soon?: boolean;
}> = [
	{
		id: "general",
		labelKey: "settings.tabs.general",
		iconTitle: "Icône général",
		path: "M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4",
	},
	{
		id: "profile",
		labelKey: "settings.tabs.account",
		iconTitle: "Icône compte",
		path: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z",
	},
	{
		id: "archiving",
		labelKey: "settings.tabs.archiving",
		iconTitle: "Icône archivage",
		path: "M5 8h14M5 8a2 2 0 01-2-2V5a2 2 0 012-2h14a2 2 0 012 2v1a2 2 0 012 2M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4",
		soon: true,
	},
];

export function SettingsNavigation({
	activeTab,
	onTabChange,
}: {
	activeTab: SettingsTab;
	onTabChange: (tab: SettingsTab) => void;
}) {
	const { t } = useTranslation();

	return (
		<aside className="hidden md:block w-56 shrink-0 border-r border-[var(--border)] p-3 space-y-1">
			{/* En-tête de section */}
			<div className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[var(--text-label)] uppercase tracking-wider">
				<Settings className="size-3.5 shrink-0" />
				<span className="truncate">{t("settings.title")}</span>
			</div>

			{/* Items de navigation */}
			{NAV_ITEMS.map((item) => {
				const isActive = activeTab === item.id;
				return (
					<button
						key={item.id}
						type="button"
						data-tab={item.id}
						disabled={item.soon}
						onClick={() => onTabChange(item.id)}
						className={`flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg border-l-2 transition-all duration-150 ${
							item.soon
								? "border-transparent text-[var(--text-label)] opacity-60 cursor-not-allowed"
								: isActive
									? "bg-[var(--surface-hover)] text-primary border-primary"
									: "bg-transparent text-[var(--text-label)] border-transparent hover:bg-[var(--surface-hover)]/80 hover:text-[var(--text-primary)]"
						}`}
					>
						<svg
							className="w-4 h-4 shrink-0"
							fill="none"
							stroke="currentColor"
							viewBox="0 0 24 24"
						>
							<title>{item.iconTitle}</title>
							<path
								strokeLinecap="round"
								strokeLinejoin="round"
								strokeWidth="2"
								d={item.path}
							/>
						</svg>
						<span className="truncate">{t(item.labelKey)}</span>
						{/* Badge = "in development" — reuses the existing key,
						    no new i18n string. */}
						{item.soon && (
							<span className="ml-auto shrink-0 rounded-full bg-[var(--surface-hover)] px-1.5 py-0.5 text-[9px] font-medium tracking-wide text-[var(--text-label)]">
								{t("settings.archiving.timeModeStatus")}
							</span>
						)}
					</button>
				);
			})}
		</aside>
	);
}

// Mobile counterpart of the side nav: below md the 224px sidebar would leave
// the content panel about 100px wide, so the same tabs become a horizontal
// strip. From md up the side nav is rendered unchanged.
export function SettingsTabBar({
	activeTab,
	onTabChange,
}: {
	activeTab: SettingsTab;
	onTabChange: (tab: SettingsTab) => void;
}) {
	const { t } = useTranslation();

	return (
		<div className="md:hidden shrink-0 flex gap-1 overflow-x-auto border-b border-[var(--border)] py-1.5 pl-2 pr-10">
			{NAV_ITEMS.map((item) => {
				const isActive = activeTab === item.id;
				return (
					<button
						key={item.id}
						type="button"
						data-tab={item.id}
						disabled={item.soon}
						onClick={() => onTabChange(item.id)}
						className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg border-b-2 px-3 py-3 text-sm font-medium transition-all duration-150 ${
							item.soon
								? "border-transparent text-[var(--text-label)] opacity-60 cursor-not-allowed"
								: isActive
									? "bg-[var(--surface-hover)] text-primary border-primary"
									: "border-transparent text-[var(--text-label)] hover:bg-[var(--surface-hover)]/80 hover:text-[var(--text-primary)]"
						}`}
					>
						<svg
							className="size-3.5 shrink-0"
							fill="none"
							stroke="currentColor"
							viewBox="0 0 24 24"
						>
							<title>{item.iconTitle}</title>
							<path
								strokeLinecap="round"
								strokeLinejoin="round"
								strokeWidth="2"
								d={item.path}
							/>
						</svg>
						<span>{t(item.labelKey)}</span>
						{item.soon && (
							<span className="shrink-0 rounded-full bg-[var(--surface-hover)] px-1.5 py-0.5 text-[9px] font-medium tracking-wide text-[var(--text-label)]">
								{t("settings.archiving.timeModeStatus")}
							</span>
						)}
					</button>
				);
			})}
		</div>
	);
}
