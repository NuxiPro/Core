import { z } from "@hono/zod-openapi";

export const GetSetting = z.object({
	theme: z.enum(["light", "dark"]),
	// emailNotifications: z.boolean(),
	language: z.enum(["fr", "en"]),
	// archiveMode: z.enum(["instant", "time"]),
	// archiveDelayDays: z.number().int().min(1).max(90).nullable(),
});

export const ErrorResponse = z.object({ message: z.string() });

export const patchSetting = GetSetting.partial();
