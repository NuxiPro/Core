import { useTranslation } from "react-i18next";
import { CheckIcon } from "@/src/layout/components/ui/auth-icons";

export function MagicLinkSent({
	email,
	onBack,
}: {
	email?: string;
	onBack?: () => void;
}) {
	const { t } = useTranslation();

	return (
		<div className="rounded-lg border border-border bg-card px-4 py-6 text-center">
			<div className="relative mx-auto size-10">
				<span className="auth-success-ring absolute inset-0 rounded-full border-2 border-primary/50" />
				<div className="auth-success-badge flex size-full items-center justify-center rounded-full bg-primary/15">
					<CheckIcon
						className="size-5 text-primary"
						title={t("auth.magicLinkSent")}
						titleId="magic-link-title"
					/>
				</div>
			</div>

			<p className="mt-3 text-base font-semibold text-foreground">
				{t("auth.magicLinkSent")}
			</p>
			<p className="mt-1 text-sm text-muted-foreground">
				{t("auth.checkInbox")}
			</p>

			{email && (
				<p className="mx-auto mt-4 inline-block max-w-full break-all rounded bg-muted px-3 py-1.5 text-sm font-medium text-foreground">
					{email}
				</p>
			)}

			{/* Standard mailto: — the OS picks the mail client */}
			<a
				href="mailto:"
				className="mt-4 flex h-11 w-full items-center justify-center rounded-lg bg-primary text-sm font-medium text-primary-foreground hover:bg-primary-hover active:scale-[0.98]"
			>
				{t("auth.openInbox")}
			</a>

			{onBack && (
				<button
					type="button"
					onClick={onBack}
					className="mt-2 h-11 w-full rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
				>
					{t("auth.changeEmail")}
				</button>
			)}

			<p className="mt-3 text-xs text-muted-foreground">
				{t("auth.verifyEmailCheckSpam")}
			</p>
		</div>
	);
}
