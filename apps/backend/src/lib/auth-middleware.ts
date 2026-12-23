import type { AppEnv } from "@backend/src/types/app-env";
import { createMiddleware } from "hono/factory";
import { type Role, roles_center } from "../permissions";

export const requirePermission = (permission: Record<string, string[]>) =>
	createMiddleware<AppEnv>(async (c, next) => {
		const sessionUser = c.get("user");
		if (!sessionUser) {
			return c.json({ error: "Unauthorized" }, 401);
		}

		// The role comes from the DB session, so treat it as untrusted input:
		// an unknown value simply has no matching role and is denied.
		const userRole = roles_center[sessionUser.role as Role];
		if (!userRole?.authorize(permission).success) {
			return c.json({ error: "Access denied" }, 403);
		}

		await next();
	});
