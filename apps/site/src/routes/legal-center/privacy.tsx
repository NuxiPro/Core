import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { LegalBrief } from "../../components/legal-brief";
import { LegalSection } from "../../components/legal-section";
import { LegalCenterBack } from "../../components/svg-icon";
import { createPageHead, SITE_NAME, SITE_URL } from "../../config/seo";
import { useTranslation } from "../../i18n";

const TITLE = "Privacy Policy - NuxiPro";
const DESCRIPTION = "How we collect, use, and protect your personal data.";
const URL = `${SITE_URL}/legal-center/privacy/`;

export const Route = createFileRoute("/legal-center/privacy")({
  head: () =>
    createPageHead({
      title: TITLE,
      description: DESCRIPTION,
      url: URL,
    }),
  component: PrivacyPage,
});

function PrivacyPage() {
  const { t } = useTranslation();
  const [active, setActive] = useState("landing");
  useEffect(() => {
    const ids = ["landing", "demo"];
    const obs = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(e.target.id);
        }),
      { rootMargin: "-35% 0px -55% 0px", threshold: 0 },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, []);

  const schema = {
    "@context": "https://schema.org",
    "@type": "PrivacyPolicy",
    name: TITLE,
    description: DESCRIPTION,
    url: URL,
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_URL },
    inLanguage: "en",
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
      { "@type": "ListItem", position: 2, name: "Legal Center", item: `${SITE_URL}/legal-center/` },
      { "@type": "ListItem", position: 3, name: "Privacy Policy", item: URL },
    ],
  } as const;

  return (
    <>
      <script type="application/ld+json">{JSON.stringify(schema).replace(/</g, "\\u003c")}</script>
      <script type="application/ld+json">
        {JSON.stringify(breadcrumbSchema).replace(/</g, "\\u003c")}
      </script>
      <div className="flex gap-12">
        <div className="flex-1 max-w-2xl min-w-0">
          <div className="mb-8">
            <Link
              to="/legal-center"
              className="inline-flex items-center gap-1.5 text-[13px] text-[var(--color-body)] hover:text-[var(--color-ink)] mb-4 transition-colors"
            >
              <LegalCenterBack />
              {t("legal.center.title")}
            </Link>
            <h1 className="text-2xl font-heading font-semibold tracking-tight mb-2">
              {t("legal.privacy.title")}
            </h1>
            <p className="text-[13px] text-[var(--color-text-label)]">
              {t("legal.center.lastUpdated")} : {t("legal.center.dates.privacy")}
            </p>
          </div>

          <p className="text-[15px] text-[var(--color-body)] leading-relaxed mb-5">
            {t("legal.privacy.intro")}
          </p>

          <LegalBrief
            items={[
              t("legal.privacy.inshort.s1"),
              t("legal.privacy.inshort.s2"),
              t("legal.privacy.inshort.s3"),
              t("legal.privacy.inshort.s4"),
              t("legal.privacy.inshort.s5"),
            ]}
          />

          <nav className="flex lg:hidden gap-2 mb-8">
            <a
              href="#landing"
              className={`rounded-full border px-3.5 py-1.5 text-[13px] transition-colors ${active === "landing" ? "bg-[var(--color-primary)] text-[var(--color-primary-foreground)] border-[var(--color-primary)] shadow-sm font-medium" : "bg-[var(--color-surface-card)] border-[var(--color-border)] text-[var(--color-body)] hover:text-[var(--color-ink)]"}`}
            >
              {t("legal.privacy.landingPage.title")}
            </a>
            <a
              href="#demo"
              className={`rounded-full border px-3.5 py-1.5 text-[13px] transition-colors ${active === "demo" ? "bg-[var(--color-primary)] text-[var(--color-primary-foreground)] border-[var(--color-primary)] shadow-sm font-medium" : "bg-[var(--color-surface-card)] border-[var(--color-border)] text-[var(--color-body)] hover:text-[var(--color-ink)]"}`}
            >
              {t("legal.privacy.demo.title")}
            </a>
          </nav>

          <div className="space-y-12">
            <section id="landing" className="space-y-8 scroll-mt-24">
              <h2 className="text-xl font-heading font-semibold tracking-tight">
                {t("legal.privacy.landingPage.title")}
              </h2>
              <p className="text-[14px] text-[var(--color-body)] leading-relaxed">
                {t("legal.privacy.landingPage.intro")}
              </p>

              <LegalSection title={t("legal.privacy.landingPage.tools.title")}>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>{t("legal.privacy.landingPage.tools.cloudflare")}</li>
                  <li>{t("legal.privacy.landingPage.tools.posthog")}</li>
                </ul>
              </LegalSection>

              <LegalSection title={t("legal.privacy.landingPage.tools.measures.title")}>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>{t("legal.privacy.landingPage.tools.measures.sections")}</li>
                  <li>{t("legal.privacy.landingPage.tools.measures.cta")}</li>
                </ul>
              </LegalSection>

              <LegalSection title={t("legal.privacy.landingPage.tools.recording.title")}>
                <p>{t("legal.privacy.landingPage.tools.recording.text")}</p>
              </LegalSection>

              <LegalSection title={t("legal.privacy.landingPage.optout.title")}>
                <p>{t("legal.privacy.landingPage.optout.text")}</p>
              </LegalSection>
            </section>

            <section id="demo" className="space-y-8 scroll-mt-24">
              <h2 className="text-xl font-heading font-semibold tracking-tight">
                {t("legal.privacy.demo.title")}
              </h2>
              <p className="text-[14px] text-[var(--color-body)] leading-relaxed">
                {t("legal.privacy.demo.intro")}
              </p>

              <ul className="list-disc pl-5 space-y-1.5 text-[14px] text-[var(--color-body)] leading-relaxed">
                <li>{t("legal.privacy.demo.points.s1")}</li>
                <li>{t("legal.privacy.demo.points.s2")}</li>
                <li>{t("legal.privacy.demo.points.s3")}</li>
                <li>{t("legal.privacy.demo.points.s4")}</li>
              </ul>

              <LegalSection title={t("legal.privacy.demo.clause.title")}>
                <p>{t("legal.privacy.demo.clause.text")}</p>
              </LegalSection>
            </section>

            <section className="space-y-8 pt-8 border-t border-[var(--color-border)]">
              <LegalSection title={t("legal.privacy.noSell.title")}>
                <p>{t("legal.privacy.noSell.text")}</p>
              </LegalSection>

              <LegalSection title={t("legal.privacy.rights.title")}>
                <p>{t("legal.privacy.rights.text")}</p>
              </LegalSection>
            </section>
          </div>
        </div>

        <aside className="hidden lg:block w-[200px] shrink-0">
          <nav className="sticky top-24 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)]/60 backdrop-blur p-5">
            <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[var(--color-text-label)] mb-4">
              Sommaire
            </p>
            <ul className="space-y-1 text-[13px] leading-none">
              <li>
                <a
                  href="#landing"
                  className={`flex items-center gap-2.5 rounded-lg px-2 py-2 transition-colors ${active === "landing" ? "bg-[var(--color-surface-card)] text-[var(--color-ink)] font-medium shadow-sm border border-[var(--color-border)]" : "text-[var(--color-body)] hover:text-[var(--color-ink)]"}`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full shrink-0 transition-colors ${active === "landing" ? "bg-[var(--color-primary)]" : "bg-[var(--color-primary)]/50"}`}
                  />
                  {t("legal.privacy.landingPage.title")}
                </a>
              </li>
              <li>
                <a
                  href="#demo"
                  className={`flex items-center gap-2.5 rounded-lg px-2 py-2 transition-colors ${active === "demo" ? "bg-[var(--color-surface-card)] text-[var(--color-ink)] font-medium shadow-sm border border-[var(--color-border)]" : "text-[var(--color-body)] hover:text-[var(--color-ink)]"}`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full shrink-0 transition-colors ${active === "demo" ? "bg-[var(--color-primary)]" : "bg-[var(--color-primary)]/50"}`}
                  />
                  {t("legal.privacy.demo.title")}
                </a>
              </li>
            </ul>
          </nav>
        </aside>
      </div>
    </>
  );
}
