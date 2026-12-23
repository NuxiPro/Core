import { Link } from "@tanstack/react-router";
import { IconCodeberg } from "./svg-icon";
import { useTranslation } from "../i18n";

const CODEBERG_URL = "https://codeberg.org/NuxiPro/NuxiPro-Page";
const CLOUD_URL = "https://app.nuxipro.com";

/* Style commun des liens du centre */
const pill =
  "text-[13px] font-medium text-[var(--color-body)] hover:text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)] border border-[var(--color-border)] transition-colors duration-150 px-3 py-1.5 rounded-lg";

export function Navbar() {
  const { t } = useTranslation();

  return (
    <nav className="sticky top-0 z-50 w-full bg-[var(--color-surface-card)]/95 backdrop-blur-md border-b border-[var(--color-border)]">
      <div className="max-w-7xl mx-auto px-6 sm:px-8 py-3 flex items-center">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2.5">
          <img src="/icon.svg" alt="" width="29" height="28" className="h-7 w-auto block" />
          <img
            src="/text23.svg"
            alt="NuxiPro"
            width="67"
            height="18"
            className="h-4.5 w-auto block"
          />
          <span className="text-[10px] font-semibold text-[var(--color-primary)] bg-[var(--color-accent)] px-2 py-0.5 rounded-full tracking-wide uppercase">
            {t("nav.beta")}
          </span>
        </Link>

        {/* Liens centraux */}
        <div className="flex-1 flex justify-center items-center gap-1">
          <Link to="/contact" className={pill}>
            {t("nav.contact")}
          </Link>

          <Link to="/faq" className={pill}>
            {t("nav.faq")}
          </Link>

          <span
            aria-hidden="true"
            className="hidden md:block w-px h-4 bg-[var(--color-border)] mx-1.5"
          />

          <Link
            to="/docs/$"
            params={{ _splat: "getting-started/overview" }}
            className={`${pill} hidden md:inline-flex items-center gap-1`}
          >
            {t("nav.docs")}
          </Link>

          <Link to="/blog" className={`${pill} hidden md:inline-flex items-center gap-1`}>
            {t("nav.blog")}
          </Link>
        </div>

        {/* Boutons de droite */}
        <div className="flex items-center gap-1">
          <a
            href={CODEBERG_URL}
            target="_blank"
            rel="noopener noreferrer"
            title={t("nav.codeTitle")}
            aria-label={t("nav.codeTitle")}
            className="hidden h-9 items-center gap-2 rounded-lg bg-[var(--color-ink)] px-3 text-[12px] font-semibold text-[var(--color-primary-foreground)] transition-colors duration-150 hover:bg-[var(--color-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] md:inline-flex"
          >
            <span aria-hidden="true">
              <IconCodeberg className="h-4 w-4 rounded-sm" />
            </span>
            <span>{t("nav.codeberg")}</span>
          </a>

          <a href={CLOUD_URL} target="_blank" rel="noopener noreferrer" className={pill}>
            {t("nav.cloud")}
            <span className="ml-1.5 text-[9px] font-semibold text-[var(--color-primary)] bg-[var(--color-accent)] px-1.5 py-0.5 rounded-full tracking-wide uppercase align-middle">
              {t("nav.dev")}
            </span>
          </a>
        </div>
      </div>
    </nav>
  );
}
