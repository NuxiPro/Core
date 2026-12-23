import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Navbar } from "../components/Navbar";
import { MailIcon } from "../components/svg-icon";
import {
  buildBreadcrumbSchema,
  createPageHead,
  ORG_EMAIL,
  SITE_NAME,
  SITE_URL,
  WEBSITE_ID,
} from "../config/seo";
import { useTranslation } from "../i18n";

const TITLE = "Contact NuxiPro — Support & Feedback";
const DESCRIPTION =
  "Contact Sébastien Babas about NuxiPro, report a bug, or share feedback by email or X.";
const PAGE_URL = `${SITE_URL}/contact/`;

const CONTACT_EMAIL = ORG_EMAIL;

const contactPageSchema = {
  "@context": "https://schema.org",
  "@type": "ContactPage",
  name: TITLE,
  description: DESCRIPTION,
  url: PAGE_URL,
  isPartOf: { "@type": "WebSite", "@id": WEBSITE_ID, name: SITE_NAME, url: SITE_URL },
};

const breadcrumbSchema = buildBreadcrumbSchema([
  { name: "Home", url: `${SITE_URL}/` },
  { name: "Contact", url: PAGE_URL },
]);

const ICON_BOX_BASE =
  "w-10 h-10 rounded-lg bg-[var(--color-accent)] flex items-center justify-center text-[var(--color-primary)] flex-shrink-0";

export const Route = createFileRoute("/contact")({
  head: () =>
    createPageHead({
      title: TITLE,
      description: DESCRIPTION,
      url: PAGE_URL,
      jsonLd: [contactPageSchema, breadcrumbSchema],
    }),
  component: ContactPage,
});

type ContactCardProps = {
  href: string;
  external?: boolean;
  icon: ReactNode;
  iconBoxClassName?: string;
  label: string;
  value: string;
};

function ContactCard({
  href,
  external = false,
  icon,
  iconBoxClassName = "",
  label,
  value,
}: ContactCardProps) {
  const externalProps = external ? { target: "_blank", rel: "noopener noreferrer" } : {};

  return (
    <a
      href={href}
      {...externalProps}
      className="flex items-center gap-3 p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-card)] hover:bg-[var(--color-surface-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
    >
      <div aria-hidden="true" className={`${ICON_BOX_BASE} ${iconBoxClassName}`}>
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-[14px] font-medium text-[var(--color-ink)]">{label}</div>
        <div className="text-[13px] text-[var(--color-text-label)] break-words">{value}</div>
      </div>
    </a>
  );
}

function ContactPage() {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] font-body">
      <Navbar />

      <main className="max-w-lg mx-auto py-16 px-4">
        <div className="text-center mb-10">
          <h1 className="text-2xl font-heading font-semibold tracking-tight mb-2">
            {t("contact.title")}
          </h1>
          <p className="text-[15px] text-[var(--color-body)]">{t("contact.subtitle")}</p>
        </div>

        <div className="space-y-4">
          <ContactCard
            href={`mailto:${CONTACT_EMAIL}`}
            icon={<MailIcon />}
            label={t("contact.email")}
            value={t("contact.emailValue")}
          />
        </div>

        <div className="mt-10 text-center">
          <Link
            to="/"
            className="text-[13px] text-[var(--color-body)] hover:text-[var(--color-ink)] transition-colors"
          >
            {t("contact.back")}
          </Link>
        </div>
      </main>
    </div>
  );
}
