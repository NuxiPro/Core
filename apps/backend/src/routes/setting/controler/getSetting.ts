import { db } from "@backend/src/drizzle/connection";
import { userSetting } from "@backend/src/drizzle/schemas";
import { StepDefaultSettings } from "@backend/src/logique/InitUserAccount/01-ensure-default-data";
import { createLogger } from "@backend/src/logique/logging/logger";
import type { AppEnv } from "@backend/src/types/app-env";
import type { RouteHandler } from "@hono/zod-openapi";
import { eq } from "drizzle-orm";
import type { getSettingRoute } from "../setting.router";

const log = createLogger("Setting/GetSetting");

const selectSetting = (userId: string) =>
	db
		.select({
			theme: userSetting.theme,
			// emailNotifications: userSetting.emailNotifications,
			language: userSetting.language,
			// archiveMode: userSetting.archiveMode, // this feature is not ready
			// archiveDelayDays: userSetting.archiveDelayDays,
		})
		.from(userSetting)
		.where(eq(userSetting.userId, userId))
		.limit(1);

/**
 * Handler du contrôleur — pattern kaneo : le contrôleur exporte une fonction,
 * l'instance est créée une seule fois par le module (routes/setting/index.ts).
 */
export const getSettingHandler: RouteHandler<
	typeof getSettingRoute,
	AppEnv
> = async (c) => {
	const user = c.get("user");
	try {
		let [rows] = await selectSetting(user.id);

		if (!rows) {
			// The account seed runs once, at creation, and may have failed: create
			// the row now so the setting exists for real (idempotent insert).
			await StepDefaultSettings({
				id: user.id,
				language: c.req.header("accept-language")?.startsWith("fr")
					? "fr"
					: "en",
			});
			[rows] = await selectSetting(user.id);
		}

		if (!rows) throw new Error("user_setting row could not be created");
		return c.json(rows, 200);
	} catch (err) {
		log.error("[Get setting] Error", err);
		return c.json({ message: "Internal server error" }, 500);
	}
};
