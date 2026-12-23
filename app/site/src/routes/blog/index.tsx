import { createFileRoute, Link } from "@tanstack/react-router";
import { allPosts } from "content-collections";
import { localize, useTranslation } from "../../i18n";

export const Route = createFileRoute("/blog/")({
  component: BlogIndex,
});

const CATEGORY_KEYS = ["release", "decision", "tech"] as const;
const MAX_POSTS_PER_CATEGORY = 3;

function timeOf(post?: { published?: string }) {
  return post?.published ? new Date(post.published).getTime() : 0;
}

function BlogIndex() {
  const { t, locale } = useTranslation();

  /* Fixed order, sorted newest -> oldest, empty categories hidden. */
  const grouped = CATEGORY_KEYS.map((key) => ({
    key,
    posts: localize(allPosts, locale)
      .filter((p) => p.category === key)
      .sort((a, b) => timeOf(b) - timeOf(a))
      .slice(0, MAX_POSTS_PER_CATEGORY),
  })).filter((cat) => cat.posts.length > 0);

  return (
    <div className="blog-index">
      <h1 className="blog-index-title">{t("blog.title")}</h1>
      <p className="blog-index-subtitle">{t("blog.subtitle")}</p>

      {grouped.length === 0 && (
        <p className="blog-index-empty">{t("blog.empty")}</p>
      )}

      {grouped.map((cat) => (
        <section key={cat.key} className="blog-index-section">
          <h2 className="blog-index-category">
            {t(`blog.categories.${cat.key}`)}
          </h2>
          <div className="blog-index-list">
            {cat.posts.map((post) => (
              <Link
                key={post._meta.path}
                to="/blog/$slug"
                params={{ slug: post.slug }}
                className="blog-index-item"
              >
                <span className="blog-index-item-title">{post.title}</span>
                <span className="blog-index-item-meta">
                  {post.published && (
                    <span className="blog-index-item-date">
                      {post.published}
                    </span>
                  )}
                  <svg
                    aria-hidden="true"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className="blog-index-item-chevron"
                  >
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
