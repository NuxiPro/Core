const DAY = 86_400_000;

export const startOfDay = (d: Date) =>
	new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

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

// Right-hand meta: always "date · time", in the same shape on every row.
// Predictable formatting = nothing to re-learn while scanning the list.
export function formatMeta(date: Date, language: string) {
	const day = date.toLocaleDateString(language, {
		day: "numeric",
		month: "short",
	});
	const time = date.toLocaleTimeString(language, {
		hour: "2-digit",
		minute: "2-digit",
	});
	return `${day} · ${time}`;
}
