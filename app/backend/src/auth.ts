import { sendEmail } from "@backend/utils/PlunkEmail/magic-link";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { addOAuthServerContext, createAuthMiddleware } from "better-auth/api";
import { admin, lastLoginMethod, magicLink } from "better-auth/plugins";
import { db } from "./drizzle/connection/index";
import * as schema from "./drizzle/schemas/index";
import { RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS } from "./lib/rate-limiting/rate-limit-config";
import { toLang } from "./logique/InitUserAccount/01-ensure-default-settings";
import { seedAccountDefaults } from "./logique/InitUserAccount/seed";
import {
  getUserLanguage,
  resolveSeedLanguage,
  stashSignUpLanguage,
} from "./logique/InitUserAccount/user-language";
import { createLogger } from "./logique/logging/logger";

const log = createLogger("auth");

export const auth = betterAuth({
  // OAuth sign-in starts as an XHR: the UI-language header IS available here
  // (authClient sends it on every call), but NOT on the provider callback
  // (browser navigation). Park it in the server-only OAuth state slot —
  // the client cannot write serverContext — so user.create.after can read
  // it back after the redirect. Same relay idea as the magic-link stash.
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-in/social") return;
      await addOAuthServerContext({
        language: toLang(ctx.headers?.get("x-user-language")),
      });
    }),
  },
  databaseHooks: {
    user: {
      create: {
        after: async (
          user: { id: string; email: string },
          hookCtx?: unknown,
        ) => {
          try {
            // In which language is a new account born? One call — the rules
            // (magic-link stash → OAuth state → fallback) live in
            // user-language.ts.
            const { language, source } = await resolveSeedLanguage(
              user.email,
              hookCtx,
            );
            await seedAccountDefaults({
              id: user.id,
              email: user.email,
              language,
              languageSource: source,
            });
          } catch (err) {
            // Safety net: a failed seed never blocks the sign-in.
            // Honest gap: this hook runs once (account creation) only, and
            // the insert is onConflictDoNothing — a failed seed is NEVER
            // retried. The account then lives on the frontend defaults
            // (settings GET finds no row) until settings get written.
            log.error("[UserInit] Account seeding failed", err);
          }
        },
      },
      additionalFields: {
        name: {
          type: "string",
          required: false,
        },
        role: { type: "string", defaultValue: "user", input: false },
      },
    },
  },
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: process.env.FRONTEND_URL_ALLOWED?.split(",") ?? [],
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  emailVerification: {
    expiresIn: 3600,
    autoSignInAfterVerification: true,
    callbackURL: "/onboarding",
    sendOnSignUp: true,
  },
  account: {
    encryptOAuthTokens: true,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    cookieCache: {
      enabled: true,
      maxAge: 10 * 60,
      strategy: "jwe",
    }
  },
  plugins: [
    magicLink({
      // Magic links are valid 15 minutes only.
      expiresIn: 900,
      storeToken: "hashed",
      sendMagicLink: async ({ email, url }, ctx) => {
        // 1. Header de la requête (aucune dépendance base → testable unitairement)
        const headerLang = toLang(
          ctx?.request?.headers?.get("x-user-language") ?? null,
        );
        log.debug(`[Debug Lang] header received : ${headerLang}`);
        // 2. Langue déjà persistée (1er envoi → null → on retombe sur le header)
        const lang = (await getUserLanguage(email)) ?? headerLang;

        // 3. Store the first language so account creation can restore it.
        if (!ctx?.context) {
          log.error("Cannot persist signup language: auth context is missing");
          throw new Error("Missing auth context");
        }

        const existing =
          await ctx.context.internalAdapter.findUserByEmail(email);
        log.debug("Magic link language resolved", {
          language: lang,
          existingUser: Boolean(existing),
        });

        if (!existing) {
          await stashSignUpLanguage(email, lang, ctx.context.internalAdapter);
        }

        if (process.env.NODE_ENV === "development") {
          log.devMagicLink(url);
          return;
        }
        await sendEmail(email, url, lang);
      },
    }),
    admin(),
    lastLoginMethod(),
  ],
  rateLimit: {
    enabled: true,
    // better-auth window is in seconds.
    window: RATE_LIMIT_WINDOW_MS / 1000,
    max: RATE_LIMIT_MAX,
    customRules: {
      // Tighten email-sending routes: anti-spam on magic links.
      "/sign-in/magic-link": { window: 60, max: 5 },
    },
  },
  advanced: {
    useSecureCookies: true,
    ipAddress: {
      ipAddressHeaders: ["x-forwarded-for"],
      trustedProxies: [],
    },
  },
  socialProviders: {
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          },
        }
      : {}),
    ...(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET
      ? {
          github: {
            clientId: process.env.GITHUB_CLIENT_ID,
            clientSecret: process.env.GITHUB_CLIENT_SECRET,
          },
        }
      : {}),
  },
});
