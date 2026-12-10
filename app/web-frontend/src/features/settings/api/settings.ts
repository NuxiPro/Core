import { z } from "zod";
import { handleResponse } from "@/src/shared/api/handleResponse";
import { client } from "@/src/shared/lib/client";
import {
	ARCHIVE_MODES,
	LANGUAGES,
	THEMES,
	type UserSettings,
	type UserSettingsPatch,
} from "../types";

export * from "../types";

/** Défauts de dernier recours si le serveur est indisponible. Le serveur reste prioritaire via useSyncLanguage. */
const DEFAULT_SETTINGS: UserSettings = {
	theme: "system",
	emailNotifications: false,
	language: "en",
	archiveMode: "instant",
	archiveDelayDays: null,
};

/** GET /getSettings */
export const getSettings = async (): Promise<UserSettings> => {
	const res = await client.api.v1.setting.getSettings.$get();
	// Body vide éventuel → UserSettings | null (null = benin, pas de log)
	const parsed = await handleResponse<UserSettings | null>(
		res,
		"Failed to load settings",
		"setting/get",
		SettingsSchema,
	);
	return parsed ?? DEFAULT_SETTINGS;
};

/** PATCH /patchSettings */
export const patchSettings = async (
	patch: UserSettingsPatch,
): Promise<null> => {
	// Sanitize : ce qui part sur le réseau est strictement limité aux clés connues
	const clean = SettingsPatchSchema.parse(patch);
	const res = await client.api.v1.setting.patchSettings.$patch({ json: clean });
	// La réponse du PATCH n'est pas consumée : le cache est re-synchronisé
	// par invalidation (un seul GET dans le sillage du PATCH).
	return handleResponse<null>(
		res,
		"Failed to update settings",
		"setting/patch",
	);
};

/**
 * Schémas de la frontière réseau — le patch épouse le contrat backend
 * (theme = enum DB light|dark ; archive non exposée, en développement).
 * Réponse : `strictObject` — clé inconnue = rejetée, pas de donnée fantôme.
 * Patch : `.partial()` de zod = strip des clés inconnues → payload whitelisté.
 */
const SettingsSchema = z.strictObject({
	theme: z.enum(THEMES),
	// Not sent by the API yet (feature blocked server-side): optional so
	// the current response parses while older payloads still validate.
	emailNotifications: z.boolean().optional(),
	language: z.enum(LANGUAGES),
	// Not exposed by the API yet (feature in development): optional so the
	// current 3-field response parses while older payloads still validate.
	archiveMode: z.enum(ARCHIVE_MODES).optional(),
	archiveDelayDays: z.number().int().min(1).max(90).nullable().optional(),
});

const SettingsPatchSchema = z
	.object({
		// Mirror the API contract: only concrete themes reach the wire
		// ("system" is resolved by useTheme before this call).
		theme: z.enum(["light", "dark"]),
		// Email notifications disabled until the feature ships (blocked
		// server-side too) — never sent from the client.
		// emailNotifications: z.boolean(),
		language: z.enum(LANGUAGES),
	})
	.partial();
