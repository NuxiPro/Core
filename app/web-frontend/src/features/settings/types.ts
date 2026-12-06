export const LANGUAGES = ["fr", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

export const ARCHIVE_MODES = ["instant", "time"] as const;
export type ArchiveMode = (typeof ARCHIVE_MODES)[number];

export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];

export type UserSettings = {
  theme: Theme;
  emailNotifications: boolean;
  language: Language;
  archiveMode: ArchiveMode;
  archiveDelayDays: number | null;
};

export type UserSettingsPatch = Partial<UserSettings>;

export const isLanguage = (value: string): value is Language =>
  LANGUAGES.includes(value as Language);

export const isTheme = (value: string): value is Theme =>
  THEMES.includes(value as Theme);
