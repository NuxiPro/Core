import { createFileRoute, notFound } from "@tanstack/react-router";
import { MDXContent } from "@content-collections/mdx/react";
import { allPosts } from "content-collections";
import { pickLocalized, useTranslation } from "../../i18n";

export const Route = createFileRoute("/blog/$slug")({
  loader: ({ params }) => {
    const versions = allPosts.filter((p) => p.slug === params.slug);
    if (versions.length === 0) throw notFound();
    return versions;
  },
  component: BlogPostPage,
});

function BlogPostPage() {
  const { t, locale } = useTranslation();
  const post = pickLocalized(Route.useLoaderData(), locale);
  if (!post) return null;

  return (
    <article className="blog-article">
      <div className="blog-article-meta">
        <span className="blog-article-category">
          {t(`blog.categories.${post.category}`)}
        </span>
        {post.published && (
          <span className="blog-article-date">{post.published}</span>
        )}
      </div>

      <h1 className="blog-article-title">{post.title}</h1>

      <div className="blog-article-body">
        <MDXContent code={post.mdx} />
      </div>
    </article>
  );
}
