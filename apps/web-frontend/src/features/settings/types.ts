export const LANGUAGES = ["fr", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

export const ARCHIVE_MODES = ["instant", "time"] as const;
export type ArchiveMode = (typeof ARCHIVE_MODES)[number];

export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];

export type UserSettings = {
	theme: Theme;
	// Optional: the API doesn't send it yet (feature blocked server-side).
	// `| undefined` explicit: required by exactOptionalPropertyTypes.
	emailNotifications?: boolean | undefined;
	language: Language;
	// Optional: the API doesn't expose them yet (feature in development).
	// `| undefined` explicit: required by exactOptionalPropertyTypes, since
	// zod's `.optional()` outputs `T | undefined`.
	archiveMode?: ArchiveMode | undefined;
	archiveDelayDays?: number | null | undefined;
};

export type UserSettingsPatch = Partial<UserSettings>;

export const isLanguage = (value: string): value is Language =>
	LANGUAGES.includes(value as Language);

export const isTheme = (value: string): value is Theme =>
	THEMES.includes(value as Theme);
