import { ExternalLink } from "lucide-react";
import { trackClick } from "../hooks/useSectionTracking";
import { useTranslation } from "../i18n";

interface FooterLink {
  label: string;
  href: string;
  event: string;
  external?: boolean;
  /* Temporarily hidden links: kept in code so they can be re-enabled by flipping LEGAL_PDFS_ENABLED. */
  hidden?: boolean;
}

/* Toggle to re-enable the notices page + PDF links once legal docs are ready. */
const LEGAL_PDFS_ENABLED = false;

/* Three columns: Product, Resources, Legal.
   Legal shows the Legal Center hub while notices and PDFs are disabled. */
const FOOTER_GROUPS: { title: string; links: FooterLink[] }[] = [
  {
    title: "footer.project",
    links: [
      {
        label: "footer.core",
        href: "https://app.nuxipro.com",
        event: "footer-core",
        external: true,
      },
      {
        label: "footer.demo",
        href: "https://demo.nuxipro.com",
        event: "footer-demo",
        external: true,
      },
    ],
  },
  {
    title: "footer.resources",
    links: [
      {
        label: "footer.blog",
        href: "/blog",
        event: "footer-blog",
      },
      {
        label: "footer.docs",
        href: "/docs",
        event: "footer-docs",
      },
      {
        label: "footer.productHunt",
        href: "https://www.producthunt.com/products/nuxipro",
        event: "footer-ph",
        external: true,
      },
    ],
  },
  {
    title: "footer.legal.title",
    links: [
      {
        label: "footer.legalCenter",
        href: "/legal-center",
        event: "footer-legal-center",
      },
      {
        label: "legal.notices.title",
        href: "/legal-center/notices",
        event: "footer-notices",
      },
      {
        label: "legal.privacy.title",
        href: "/legal/privacy.pdf",
        event: "footer-privacy",
        hidden: !LEGAL_PDFS_ENABLED,
      },
      {
        label: "legal.cgu.title",
        href: "/legal/terms.pdf",
        event: "footer-terms",
        hidden: !LEGAL_PDFS_ENABLED,
      },
    ],
  },
];

export function Footer() {
  const { t } = useTranslation();

  return (
    <footer className="relative z-10 border-t border-[var(--color-border)] bg-[var(--color-canvas)]">
      <div className="mx-auto max-w-6xl px-6 sm:px-8">
        <div className="grid grid-cols-2 gap-x-8 gap-y-10 py-12 sm:py-14 lg:grid-cols-4 lg:gap-x-10">
          {/* Brand block */}
          <div className="col-span-2 flex flex-col items-start lg:col-span-1">
            <a
              href="/"
              aria-label={t("footer.home")}
              className="inline-flex items-center gap-2.5 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-primary)]"
            >
              <img src="/icon.svg" alt="" width="29" height="28" className="h-7 w-auto" />
              <img
                src="/text23.svg"
                alt="NuxiPro"
                width="67"
                height="18"
                className="h-4.5 w-auto"
              />
            </a>
            <p className="mt-4 max-w-xs text-[15px] leading-relaxed text-[var(--color-body)]">
              {t("footer.tagline")}
            </p>
            <a
              href="https://codeberg.org/NuxiPro/Core"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackClick("footer-codeberg-core")}
              className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] px-4 py-2 text-sm font-medium text-[var(--color-ink)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]"
            >
              <span>{t("footer.orgButton")}</span>
              <ExternalLink
                aria-hidden="true"
                className="h-3.5 w-3.5 text-[var(--color-text-label)]"
              />
            </a>
          </div>

          {/* Navigation columns */}
          <nav
            aria-label={t("footer.navigation")}
            className="col-span-2 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 sm:gap-x-8 lg:col-span-3"
          >
            {FOOTER_GROUPS.map(({ title, links }) => (
              <section key={title}>
                <h2 className="mb-4 text-xs font-semibold tracking-[0.1em] text-[var(--color-text-label)] uppercase">
                  {t(title)}
                </h2>
                <ul className="flex flex-col gap-2.5">
                  {links
                    .filter((link) => !link.hidden)
                    .map(({ label, href, event, external }) => (
                      <li key={href}>
                        {/* PDFs open inline in the browser: no target, no rel */}
                        <a
                          href={href}
                          target={external ? "_blank" : undefined}
                          rel={external ? "noopener noreferrer" : undefined}
                          onClick={() => trackClick(event)}
                          className="group inline-flex min-h-7 items-center gap-1.5 rounded-sm text-[14px] leading-5 text-[var(--color-body)] transition-colors hover:text-[var(--color-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]"
                        >
                          <span>{t(label)}</span>
                          {external && (
                            <ExternalLink
                              aria-hidden="true"
                              className="h-3 w-3 shrink-0 text-[var(--color-text-label)] opacity-60 transition-opacity group-hover:opacity-100"
                            />
                          )}
                        </a>
                      </li>
                    ))}
                </ul>
              </section>
            ))}
          </nav>
        </div>

        {/* Closing line */}
        <div className="border-t border-[var(--color-border)] py-5">
          <p className="text-[13px] leading-relaxed text-[var(--color-text-label)]">
            {t("footer.copyright")}
          </p>
        </div>
      </div>
    </footer>
  );
}
