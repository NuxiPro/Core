import { useTranslation } from "react-i18next";
import { CheckIcon } from "@/src/layout/components/ui/auth-icons";

export function MagicLinkSent({ email }: { email?: string }) {
  const { t } = useTranslation();

  return (
    <div className="rounded-lg border border-border bg-card px-4 py-5 text-center">
      <div className="mx-auto mb-3 flex size-10 items-center justify-center rounded-full bg-primary/15">
        <CheckIcon
          className="text-primary"
          title={t("auth.magicLinkSent")}
          titleId="magic-link-title"
        />
      </div>
      <p className="text-sm font-medium text-foreground">
        {t("auth.magicLinkSent")}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        {t("auth.checkInbox")}
      </p>
      {email && (
        <p className="mt-3 break-all text-sm font-medium text-foreground">
          {email}
        </p>
      )}
    </div>
  );
}
