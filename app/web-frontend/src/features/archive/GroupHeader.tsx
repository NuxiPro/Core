// Header height — shared with the list virtualizer in ArchiveSheet.
export const HEADER_HEIGHT = 36;

// Group header + premium separator (fading line under the label).
export function GroupHeader({
	label,
	count,
}: {
	label: string;
	count: number;
}) {
	return (
		<h3
			className="relative flex items-end gap-1.5 px-5 pb-2 text-xs font-medium text-muted-foreground first-letter:uppercase"
			style={{ height: HEADER_HEIGHT }}
		>
			{label}
			<span className="font-normal tabular-nums">{count}</span>
			<span
				aria-hidden="true"
				className="pointer-events-none absolute inset-x-4 bottom-0 h-px bg-gradient-to-r from-transparent via-border to-transparent"
			/>
		</h3>
	);
}
