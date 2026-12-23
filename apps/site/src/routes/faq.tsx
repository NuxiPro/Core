import { createFileRoute, Link } from "@tanstack/react-router";
import { useId, useMemo, useState } from "react";
import { Navbar } from "../components/Navbar";
import { ChevronDownIcon } from "../components/svg-icon";
import { buildBreadcrumbSchema, createPageHead, SITE_URL } from "../config/seo";
import { useTranslation } from "../i18n";

const FAQ_TITLE = "NuxiPro FAQ — Personal Kanban & Automatic Task Archiving";
const FAQ_DESCRIPTION =
  "Answers about personal Kanban, automatic archiving of completed tasks, the free limited-time demo, and the full version coming soon.";
const FAQ_URL = `${SITE_URL}/faq/`;

const FAQ_COUNT = 10;

const breadcrumbSchema = buildBreadcrumbSchema([
  { name: "Home", url: `${SITE_URL}/` },
  { name: "FAQ", url: FAQ_URL },
]);

export const Route = createFileRoute("/faq")({
  head: () =>
    createPageHead({
      title: FAQ_TITLE,
      description: FAQ_DESCRIPTION,
      url: FAQ_URL,
      jsonLd: [breadcrumbSchema],
    }),
  component: FAQPage,
});

type FaqItemProps = {
  id: string;
  question: string;
  answer: string;
  isOpen: boolean;
  onToggle: () => void;
};

function FaqItem({ id, question, answer, isOpen, onToggle }: FaqItemProps) {
  const buttonId = `${id}-button`;
  const panelId = `${id}-panel`;

  return (
    <div className="border-b border-[var(--color-border)]">
      <h2>
        <button
          id={buttonId}
          type="button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={onToggle}
          className="group flex w-full items-center justify-between gap-4 py-5 text-left text-[15px] font-medium text-[var(--color-ink)] hover:text-[var(--color-primary)] transition-colors duration-300 ease-out active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] rounded-sm"
        >
          <span
            className={`transition-transform duration-300 ease-out motion-reduce:transition-none ${
              isOpen ? "translate-x-1" : "translate-x-0"
            }`}
          >
            {question}
          </span>
          <ChevronDownIcon
            aria-hidden="true"
            className={`shrink-0 text-[var(--color-body)] transition-transform duration-300 ease-out motion-reduce:transition-none ${
              isOpen ? "rotate-180 scale-110" : "scale-100"
            }`}
          />
        </button>
      </h2>

      <section
        id={panelId}
        aria-labelledby={buttonId}
        className={`grid transition-[grid-template-rows,visibility] duration-300 ease-out motion-reduce:transition-none ${
          isOpen ? "visible grid-rows-[1fr]" : "invisible grid-rows-[0fr]"
        }`}
      >
        <div className="overflow-hidden">
          <div className="pb-5 text-[14px] leading-[1.8] text-[var(--color-body)] whitespace-pre-line">
            {answer}
          </div>
        </div>
      </section>
    </div>
  );
}

function FAQPage() {
  const { t } = useTranslation();
  const baseId = useId();
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs = useMemo(
    () =>
      Array.from({ length: FAQ_COUNT }, (_, i) => {
        const qKey = `faq.q${i + 1}`;
        const aKey = `faq.a${i + 1}`;
        return { q: t(qKey), a: t(aKey), qKey, aKey };
      }).filter(({ q, a, qKey, aKey }) => Boolean(q) && Boolean(a) && q !== qKey && a !== aKey),
    [t],
  );

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] font-body">
      <Navbar />

      <main className="max-w-[640px] mx-auto px-6 pt-10 pb-16">
        <Link
          to="/"
          className="group inline-flex items-center gap-1 text-[var(--color-body)] hover:text-[var(--color-ink)] text-sm transition-all duration-300 ease-out hover:gap-2 active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100"
        >
          <span
            aria-hidden="true"
            className="transition-transform duration-300 ease-out group-hover:-translate-x-1 motion-reduce:transition-none"
          >
            &larr;
          </span>
          {t("legal.back")}
        </Link>

        <h1 className="font-heading text-[28px] font-normal mt-[60px] mb-10">{t("faq.title")}</h1>

        <section aria-label={t("nav.faq")}>
          {faqs.map(({ q, a, qKey }, i) => (
            <FaqItem
              key={qKey}
              id={`${baseId}-faq-${i}`}
              question={q}
              answer={a}
              isOpen={openIndex === i}
              onToggle={() => setOpenIndex((current) => (current === i ? null : i))}
            />
          ))}
        </section>
      </main>
    </div>
  );
}
