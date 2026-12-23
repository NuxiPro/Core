import type { MiddlewareHandler } from "hono";
import { createLogger } from "@backend/src/logique/logging/logger";

// Production runs at minLevel ERROR, which hides every auth-flow signal —
// that is why "my magic link says expired" was undiagnosable. This logger
// opts back into INFO for this one route only; the global level stays put.
const log = createLogger("magic-link", "INFO");

const VERIFY_PATH_SUFFIX = "/magic-link/verify";

// Anti-flood: a scanner replaying the same URL must not bury the real click.
// Keyed on what the attempt looks like, so a distinct actor still logs.
const WINDOW_MS = 60_000;
const REPORT_EVERY = 10;
const MAX_KEYS = 200;

const attempts = new Map<string, { count: number; resetAt: number }>();

function sweep(now: number): void {
	if (attempts.size <= MAX_KEYS) return;
	for (const [key, entry] of attempts) {
		if (now > entry.resetAt) attempts.delete(key);
	}
}

// Coarse client label. Used to tell a mail/security scanner apart from the
// human who asked for the link — that distinction is the whole diagnosis.
const BOTS: Array<[RegExp, string]> = [
	[/gmail/i, "gmail"],
	[/googlebot|google-preview/i, "googlebot"],
	[/applebot/i, "applebot"],
	[/outlook|exchange|msnbot/i, "outlook"],
	[/proofpoint/i, "proofpoint"],
	[/mimecast/i, "mimecast"],
	[/symantec|barracuda|messagelabs|mandant/i, "mail-scanner"],
	[/curl|wget|python|go-http-client|axios|node/i, "script"],
	[/bot|crawler|spider|preview|fetch|scanner/i, "bot"],
];

const BROWSERS: Array<[RegExp, string]> = [
	[/edg\//i, "edge"],
	[/firefox\//i, "firefox"],
	[/chrome\//i, "chrome"],
	[/safari\//i, "safari"],
];

function clientLabel(ua: string | undefined): string {
	if (!ua) return "unknown";
	for (const [re, name] of BOTS) if (re.test(ua)) return name;
	for (const [re, name] of BROWSERS) if (re.test(ua)) return name;
	return "other";
}

// Only ever an uppercase identifier (INVALID_TOKEN, EXPIRED_TOKEN, …).
// Never the URL: it could carry data we do not want in the log pipeline.
function outcomeOf(status: number, location: string | null): string {
	if (status >= 400) return "HTTP_ERROR";
	if (status >= 300 && !location) return "REDIRECT_NO_TARGET";
	try {
		const err = new URL(location as string).searchParams.get("error");
		if (!err) return "OK";
		const code = err.toUpperCase().replace(/[^A-Z0-9_]/g, "");
		return code.slice(0, 40) || "OK";
	} catch {
		return "REDIRECT_UNPARSABLE";
	}
}

/**
 * One concise line per magic-link verification attempt.
 *
 * Deliberately excluded: the token, the query string, the cookie, the email
 * and the IP (the codebase treats IP as personal data — see security-alert).
 * What is kept is enough to answer "who burned my link": outcome, status,
 * client label, whether a token was supplied, and latency.
 */
export function magicLinkVerifyLogger(): MiddlewareHandler {
	return async (c, next) => {
		if (!c.req.path.endsWith(VERIFY_PATH_SUFFIX)) return next();

		const start = Date.now();
		await next();

		const status = c.res.status;
		const outcome = outcomeOf(status, c.res.headers.get("location"));
		const now = Date.now();
		sweep(now);

		// `token` is read only as a boolean; its value never leaves this scope.
		const hadToken = c.req.query("token") ? "yes" : "no";
		const client = clientLabel(c.req.header("user-agent"));
		const key = `${outcome}|${status}|${client}`;

		const entry = attempts.get(key);
		if (!entry || now > entry.resetAt) {
			attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
			log.info(
				`verify ${outcome} status=${status} client=${client} supplied=${hadToken} ms=${now - start}`,
				{ outcome, status, client, hadToken, ms: now - start },
			);
			return;
		}

		entry.count += 1;
		// Report the pile-up in tens, not per request: visible, not spammy.
		if (entry.count % REPORT_EVERY === 0) {
			log.info(
				`verify ${outcome} status=${status} client=${client} +${entry.count} identical attempts in ${WINDOW_MS / 1000}s (suppressed)`,
				{ outcome, status, client, suppressed: entry.count },
			);		}
	};
}
