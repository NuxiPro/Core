import { archiveModule } from "@backend/src/routes/archive/index";
import { kanbanModule } from "@backend/src/routes/kanban/index";
import { OpenAPIHono } from "@hono/zod-openapi";
import * as Sentry from "@sentry/bun";
import type { Context } from "hono";
import { compress } from "hono/compress";
import { cors } from "hono/cors";
import { csrf } from "hono/csrf";
import { defineMiddleware } from "hono/handler";
import { HTTPException } from "hono/http-exception";
import { secureHeaders } from "hono/secure-headers";
import { auth } from "./auth";
import { apiRateLimit } from "./lib/rate-limiting/api-rate-limit";
import { magicLinkVerifyLogger } from "./lib/magic-link-verify-logger";
import { securityAlert } from "./lib/security-alert";
import { createLogger, httpLogger } from "./logique/logging/logger";
import { projectsModule } from "./routes/projects";
import { settingModule } from "./routes/setting";
import { workspaceModule } from "./routes/workspace";
import type { AppEnv } from "./types/app-env";

export type { AppEnv };

const errorLog = createLogger("http/error");
const isProduction = process.env.NODE_ENV === "production";

const allowedOrigin = process.env.FRONTEND_URL_ALLOWED;
if (!allowedOrigin) {
	throw new Error("FRONTEND_URL_ALLOWED is not defined in .env");
}

const frontendUrl = allowedOrigin.split(",")[0];

// Post-auth landing redirects (paths mirror the frontend router).
const authRedirect = (path: string) => (c: Context) => {
	const url = new URL(path, frontendUrl);
	const error = c.req.query("error");
	if (error) url.searchParams.set("error", error);
	return c.redirect(url.toString());
};

export const authGuard = defineMiddleware<AppEnv>(async (c, next) => {
	const session = await auth.api.getSession({ headers: c.req.raw.headers });

	if (!session?.user) {
		return c.json({ error: "Unauthorized" }, 401);
	}

	if (!session.user.emailVerified) {
		return c.json({ error: "Email not verified" }, 403);
	}

	c.set("user", session.user);
	c.set("session", session.session);
	await next();
});

const app = new OpenAPIHono<AppEnv>({
	defaultHook: (result, c) => {
		if (!result.success) {
			return c.json({ error: "Invalid data" }, 400);
		}
	},
})

	// Liveness probe for the Docker HEALTHCHECK — registered before the
	// middleware chain so the 30s probe skips logs, CORS and CSRF.
	.get("/health", (c) => c.json({ status: "ok" }))

	/**
	 * These elements are deprecated — do not modify directly!
	 */
	// Redirects after Better Auth email verification → frontend.
	// Single handler factory: paths mirror the frontend router.
	.get("/login", authRedirect("/login"))
	.get("/onboarding", authRedirect("/onboarding"))
	.get("/", authRedirect("/"))
	.basePath("/api/v1")
	.use("*", httpLogger())
	.use("*", securityAlert())
	.use("*", magicLinkVerifyLogger())
	.use(
		"*",
		cors({
			origin: allowedOrigin,
			allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
			allowHeaders: ["Content-Type", "Authorization", "X-User-Language"],
			exposeHeaders: [
				"X-RateLimit-Limit",
				"X-RateLimit-Remaining",
				"X-RateLimit-Reset",
				"Retry-After",
			],
			credentials: true,
			maxAge: 86400,
		}),
	)
	.use("*", secureHeaders())
	.use(
		"*",
		csrf({
			origin: allowedOrigin,
		}),
	)
	.use("*", compress())
	// In production, hide Zod error details
	.onError((err, c) => {
		if (err instanceof HTTPException) {
			if (err.status >= 500) {
				if (isProduction) {
					Sentry.captureException(err);
				} else {
					errorLog.error("HTTP server error", err);
				}
			}
			return err.getResponse();
		}

		// Handle schema validation failures safely
		if (err.message?.includes("ZodError")) {
			return c.json({ error: "Invalid data" }, 400);
		}

		// Keep detailed errors in local logs; send them to Bugsink only in production.
		if (isProduction) {
			Sentry.captureException(err);
		} else {
			errorLog.error("Unhandled server error", err);
		}
		return c.json({ error: "Internal error" }, 500);
	})
	// Session auth — centralized guard on business route
	.use("/setting/*", authGuard)
	.use("/kanban/*", authGuard)
	.use("/projects/*", authGuard)
	.use("/workspaces/*", authGuard)
	.use("/archive/*", authGuard)

	// Per-user quota on business routes (after guard: user is known)
	.use("/setting/*", apiRateLimit())
	.use("/kanban/*", apiRateLimit())
	.use("/projects/*", apiRateLimit())
	.use("/workspaces/*", apiRateLimit())
	.use("/archive/*", apiRateLimit())
	// Better Auth handler
	.all("/auth/*", (c) => auth.handler(c.req.raw))

	// 7. Business routes
	.route("/kanban", kanbanModule)
	.route("/projects", projectsModule)
	.route("/workspaces", workspaceModule)
	.route("/setting", settingModule)
	.route("/archive", archiveModule);

export type AppType = typeof app;
export default app;
