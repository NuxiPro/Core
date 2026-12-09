import type { ArchivedTaskSummary } from "@packages/shared/types/task/task";

// Period chips. To add a new period later, add one line here.
export const PERIOD_OPTIONS = [
	{ value: "all", labelKey: "archive.allDates" },
	{ value: "7d", labelKey: "archive.last7Days" },
	{ value: "month", labelKey: "archive.thisMonth" },
] as const;

export type Period = (typeof PERIOD_OPTIONS)[number]["value"];

const DAY = 86_400_000;

export const startOfDay = (d: Date) =>
	new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

// True when the task matches the selected period.
export function matchPeriod(task: ArchivedTaskSummary, period: Period) {
	if (period === "all") return true;
	const date = new Date(task.archivedAt);
	if (period === "7d") return Date.now() - date.getTime() < 7 * DAY;
	const now = new Date();
	return (
		date.getMonth() === now.getMonth() &&
		date.getFullYear() === now.getFullYear()
	);
}

export type GroupKind = "today" | "yesterday" | "week" | "month";

// Which bucket a task falls into ("Today", "Yesterday", "Last 7 days", "November 2026"...).
export function groupOf(date: Date, todayStart: number) {
	const diff = Math.round((todayStart - startOfDay(date)) / DAY);
	if (diff <= 0) return { key: "today", kind: "today" as GroupKind };
	if (diff === 1) return { key: "yesterday", kind: "yesterday" as GroupKind };
	if (diff < 7) return { key: "week", kind: "week" as GroupKind };
	return {
		key: `m-${date.getFullYear()}-${date.getMonth()}`,
		kind: "month" as GroupKind,
	};
}

// Short right-hand meta: time for today/yesterday, otherwise a compact date.
export function formatMeta(date: Date, kind: GroupKind, language: string) {
	if (kind === "today" || kind === "yesterday") {
		return date.toLocaleTimeString(language, {
			hour: "2-digit",
			minute: "2-digit",
		});
	}
	if (kind === "week") {
		return date.toLocaleDateString(language, {
			weekday: "short",
			day: "numeric",
			month: "short",
		});
	}
	return date.toLocaleDateString(language, { day: "numeric", month: "short" });
}
