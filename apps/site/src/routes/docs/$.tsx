import { MDXContent } from "@content-collections/mdx/react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { pickLocalized, useTranslation } from "../../i18n";

export const Route = createFileRoute("/docs/$")({
  /* The import is dynamic on purpose: `content-collections` holds every
     document as Markdown, and a static import would drag all of it into the
     entry chunk that every page of the site downloads. */
  loader: async ({ params }) => {
    const { allDocs } = await import("content-collections");
    const path = params._splat ?? "";
    const versions = allDocs.filter((d) => d.slug === path);
    if (versions.length === 0) throw notFound();
    return versions;
  },
  component: DocPage,
});

function DocPage() {
  const { locale } = useTranslation();
  const doc = pickLocalized(Route.useLoaderData(), locale);
  if (!doc) return null;

  return (
    <article>
      <h1>{doc.title}</h1>
      <MDXContent
        code={doc.mdx}
        components={{
          a: ({ href, children, ...props }) => {
            if (typeof href === "string") {
              if (href.startsWith("/")) {
                return (
                  <Link to={href} {...props}>
                    {children}
                  </Link>
                );
              }
              // Repo-style relative link to a markdown file: resolve it against
              // this doc's path so it works on the site and in the repository.
              const md = href.match(/^([^#]*?)\.md(#.*)?$/);
              if (md && /^\.\.?\//.test(md[1])) {
                const parts = doc.slug.split("/").slice(0, -1);
                for (const seg of md[1].split("/")) {
                  if (seg === "." || seg === "") continue;
                  if (seg === "..") parts.pop();
                  else parts.push(seg);
                }
                if (parts.length > 0 && parts[0] !== "..") {
                  return (
                    <Link to={`/docs/${parts.join("/")}${md[2] ?? ""}`} {...props}>
                      {children}
                    </Link>
                  );
                }
              }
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
