import { db } from "@backend/src/drizzle/connection";
import { userSetting } from "@backend/src/drizzle/schemas";
import { createLogger } from "@backend/src/logique/logging/logger";
import type { AppEnv } from "@backend/src/types/app-env";
import type { RouteHandler } from "@hono/zod-openapi";
import type { updateSettingRoute } from "../setting.router";

const log = createLogger("Setting/update");

export const updateSetting: RouteHandler<
	typeof updateSettingRoute,
	AppEnv
> = async (c) => {
	const user = c.get("user");
	const body = c.req.valid("json");

	try {
		// Upsert: accounts whose seed failed have no row, and an UPDATE would
		// match nothing — the setting must end up real either way.
		const [update] = await db
			.insert(userSetting)
			.values({ userId: user.id, ...body })
			.onConflictDoUpdate({
				target: userSetting.userId,
				set: { ...body, updatedAt: new Date() },
			})
			.returning();

		if (!update) throw new Error("user_setting row could not be written");
		return c.json(update, 200);
	} catch (err) {
		log.error("[update setting] Error", err);
		return c.json({ message: "Internal server error" }, 500);
	}
};
