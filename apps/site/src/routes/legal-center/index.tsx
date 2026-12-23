import { createFileRoute, Link } from "@tanstack/react-router";
import { allLegals } from "content-collections";
import { localize, useTranslation } from "../../i18n";

export const Route = createFileRoute("/legal-center/")({
  component: LegalHub,
});

const LEGAL_ROUTES = {
  privacy: "/legal-center/privacy",
  terms: "/legal-center/terms",
  notices: "/legal-center/notices",
} as const;

type LegalSlug = keyof typeof LEGAL_ROUTES;

function LegalHub() {
  const { t, locale } = useTranslation();
  const legals = localize(allLegals, locale);

  return (
    <div>
      <h1>{t("legal.center.title")}</h1>
      <p>{t("legal.center.subtitle")}</p>
      <ul className="blog-index-list" style={{ marginTop: "2rem" }}>
        {legals.map((doc) => {
          const to = LEGAL_ROUTES[doc.slug as LegalSlug];
          if (!to) return null;
          return (
            <li key={doc.slug}>
              <Link to={to} className="blog-index-item">
                <span className="blog-index-item-title">{doc.title}</span>
                <span className="blog-index-item-meta">
                  <span className="blog-index-item-chevron">→</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
