import { createFileRoute, Outlet, Link } from "@tanstack/react-router";
import { allLegals } from "content-collections";
import { Navbar } from "../components/Navbar";
import { localize, useTranslation } from "../i18n";
import "../styles/docs-blog.css";

export const Route = createFileRoute("/legal-center")({
  component: LegalCenterLayout,
});

const LEGAL_ROUTES = {
  privacy: "/legal-center/privacy",
  terms: "/legal-center/terms",
  notices: "/legal-center/notices",
} as const;

type LegalSlug = keyof typeof LEGAL_ROUTES;

function LegalCenterLayout() {
  const { t, locale } = useTranslation();
  const legals = localize(allLegals, locale);

  return (
    <>
      <Navbar />
      <div className="docs-layout">
        <aside className="docs-sidebar">
          <span className="docs-sidebar-title">{t("legal.center.title")}</span>
          {legals.map((doc) => {
            const to = LEGAL_ROUTES[doc.slug as LegalSlug];
            if (!to) return null;
            return (
              <Link
                key={doc.slug}
                to={to}
                className="docs-tree-child"
                activeProps={{ "data-active": "true" }}
              >
                {doc.title}
              </Link>
            );
          })}
        </aside>

        <main className="docs-content">
          <Outlet />
        </main>
      </div>
    </>
  );
}
