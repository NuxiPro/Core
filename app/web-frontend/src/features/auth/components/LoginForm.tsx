// biome-ignore-all lint/suspicious/noConsole: Social sign-in failures are reported only during development.
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { RateLimitBanner } from "@/src/layout/components/animation/rate-limit-banner";
import { GitHubIcon, GoogleIcon } from "@/src/layout/components/ui/auth-icons";
import { BrandLogo } from "@/src/layout/components/ui/BrandLogo";
import { Button } from "@/src/layout/components/ui/button";
import { Input } from "@/src/layout/components/ui/input";
import { LastUsedBadge } from "@/src/layout/components/ui/last-used-badge";
import { authClient } from "@/src/shared/lib/client";
import {
  createLoginSchema,
  type LoginFields,
} from "@/src/shared/lib/schemas/auth-schemas";
import { requestMagicLink } from "../api/auth";
import { MagicLinkSent } from "./MagicLinkSent";

const SOCIAL_BUTTON =
  "h-11 rounded-lg bg-card text-card-foreground hover:bg-accent border border-border active:scale-[0.98] focus-visible:ring-1 focus-visible:ring-ring";

const INPUT =
  "h-11 rounded-lg bg-card border-border pl-3 pr-24 text-base sm:text-sm text-foreground placeholder:text-muted-foreground/50 focus-visible:ring-1 focus-visible:ring-ring";

export default function LoginForm() {
  const { t } = useTranslation();
  const router = useRouter();
  const loginSchema = useMemo(
    () =>
      createLoginSchema({
        emailRequired: t("errors.emailRequired"),
        emailInvalid: t("errors.emailInvalid"),
        emailTooLong: t("errors.emailTooLong"),
      }),
    [t],
  );
  const [showSent, setShowSent] = useState(false);
  const [sentEmail, setSentEmail] = useState("");
  // Last used entry method (google, github, email) or null on first visit.
  const [lastUsed] = useState(() => authClient.getLastUsedLoginMethod());
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<LoginFields>({ resolver: zodResolver(loginSchema) });

  const handleSocial = async (provider: "google" | "github") => {
    clearErrors("root");
    try {
      const { error } = await authClient.signIn.social({
        provider,
        callbackURL: `${window.location.origin}/onboarding`,
      });
      if (error) {
        setError("root", { message: t("errors.socialSignInFailed") });
        if (import.meta.env.DEV) {
          console.error(`Social sign-in failed: ${provider}`);
        }
      }
    } catch {
      setError("root", { message: t("errors.socialSignInFailed") });
      if (import.meta.env.DEV) {
        console.error(`Social sign-in failed: ${provider}`);
      }
    }
  };

  const onSubmit = async (data: LoginFields) => {
    clearErrors("root");
    try {
      const { error } = await requestMagicLink(data.email);
      if (error) {
        if ("code" in error && error.code === "EMAIL_NOT_VERIFIED") {
          router.navigate({
            to: "/verify-email",
            search: { email: data.email },
          });
          return;
        }
        setError("root", { message: t("errors.magicLinkRequestFailed") });
        return;
      }

      setSentEmail(data.email);
      setShowSent(true);
    } catch {
      setError("root", { message: t("errors.magicLinkRequestFailed") });
    }
  };

  return (
    <div className="dark relative flex h-full min-h-dvh w-full flex-col overflow-y-auto bg-background font-sans text-foreground selection:bg-primary/30">
      {isSubmitting && (
        <div className="fixed inset-x-0 top-0 z-[60] h-[2px] bg-border">
          <div className="auth-loading-bar h-full w-full bg-gradient-to-r from-transparent via-primary/60 to-transparent" />
        </div>
      )}

      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <div className="w-full max-w-[340px]">
          <header className="mb-6 flex flex-col items-center gap-4 text-center">
            <BrandLogo />
            <h1 className="text-xl font-medium tracking-tight text-foreground">
              {t("auth.loginTitle", { name: t("brand.name") })}
            </h1>
          </header>

          {showSent ? (
            <MagicLinkSent email={sentEmail} />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  className={SOCIAL_BUTTON}
                  aria-label={t("auth.continueWithGoogle")}
                  onClick={() => handleSocial("google")}
                >
                  <GoogleIcon className="size-[18px]" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className={SOCIAL_BUTTON}
                  aria-label={t("auth.continueWithGitHub")}
                  onClick={() => handleSocial("github")}
                >
                  <GitHubIcon className="size-[18px]" />
                </Button>
              </div>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-border" />
                <span className="text-xs text-muted-foreground">
                  {t("auth.or")}
                </span>
                <div className="h-px flex-1 bg-border" />
              </div>

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
                <RateLimitBanner />
                <div className="relative">
                  <Input
                    id="email"
                    type="email"
                    autoFocus
                    aria-label={t("auth.emailAddress")}
                    placeholder={t("auth.emailPlaceholder")}
                    autoComplete="email"
                    className={INPUT}
                    {...register("email")}
                  />
                  {lastUsed &&
                    lastUsed !== "google" &&
                    lastUsed !== "github" && (
                      <LastUsedBadge label={t("auth.lastUsed")} />
                    )}
                </div>
                {errors.email && (
                  <p className="text-sm font-medium text-destructive">
                    {errors.email.message}
                  </p>
                )}
                {errors.root && (
                  <p className="text-sm font-medium text-destructive text-center">
                    {errors.root.message}
                  </p>
                )}
                <Button
                  type="submit"
                  className="h-11 w-full rounded-lg bg-primary text-sm font-medium text-primary-foreground hover:bg-primary-hover active:scale-[0.98]"
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? t("auth.sendingMagicLink")
                    : t("auth.sendMagicLink")}
                </Button>
              </form>
            </>
          )}
        </div>
      </main>

      <footer className="px-4 pb-6 pt-3 text-center text-xs text-muted-foreground">
        {t("auth.legalPrefix")}{" "}
        <a
          href="https://nuxipro.com/legal-center/cgu"
          className="underline underline-offset-2 hover:text-foreground"
        >
          {t("auth.terms")}
        </a>{" "}
        {t("auth.legalConjunction")}{" "}
        <a
          href="https://nuxipro.com/legal-center/privacy"
          className="underline underline-offset-2 hover:text-foreground"
        >
          {t("auth.privacyPolicy")}
        </a>
        .
      </footer>
    </div>
  );
}
