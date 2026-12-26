import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { allLegals } from "content-collections";
import { useRef } from "react";
import { Navbar } from "../components/Navbar";
import { useScrollTopOnNavigate } from "../hooks/useScrollTopOnNavigate";
import { localize, useTranslation } from "../i18n";
// The style domains are already imported by styles.css, which the root route
// loads on every page. Importing them here too would ship a second copy.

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

  const scrollRef = useRef<HTMLDivElement>(null);
  useScrollTopOnNavigate(scrollRef);

  return (
    <div className="app-shell">
      <Navbar />

      <div className="docs-layout app-layout">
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

        {/* Scroll column: it fills the grid cell so the scrollbar runs along
            the whole column. `.legal-content` turns it into a full-width card
            whose prose stays capped at a readable measure. */}
        <div className="app-scroll" ref={scrollRef}>
          <main className="docs-content legal-content">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
