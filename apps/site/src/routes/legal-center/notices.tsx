import { createFileRoute, Link } from "@tanstack/react-router";
import { MDXContent } from "@content-collections/mdx/react";
import { allLegals } from "content-collections";
import { pickLocalized, useTranslation } from "../../i18n";

export const Route = createFileRoute("/legal-center/notices")({
  component: NoticesPage,
});

function NoticesPage() {
  const { locale } = useTranslation();
  const doc = pickLocalized(
    allLegals.filter((d) => d.slug === "notices"),
    locale,
  );
  if (!doc) return null;

  return (
    <article>
      <h1>{doc.title}</h1>
      <MDXContent
        code={doc.mdx}
        components={{
          a: ({ href, children, ...props }) => {
            if (typeof href === "string" && href.startsWith("/")) {
              return (
                <Link to={href} {...props}>
                  {children}
                </Link>
              );
            }
            return (
              <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
                {children}
              </a>
            );
          },
        }}
      />
    </article>
  );
}
