import { createFileRoute, Outlet, Link, useLocation } from "@tanstack/react-router";
import { allPosts } from "content-collections";
import { useEffect, useMemo, useState } from "react";
import { Navbar } from "../components/Navbar";
import { localize, useTranslation } from "../i18n";
import "@/styles.css";

export const Route = createFileRoute("/blog")({
  component: BlogLayout,
});

/* Fixed display order: release first, then decision, then tech. */
const CATEGORY_KEYS = ["release", "decision", "tech"] as const;
const MAX_SIDEBAR_POSTS = 5;

function timeOf(post?: { published?: string }) {
  return post?.published ? new Date(post.published).getTime() : 0;
}

function BlogLayout() {
  const { t, locale } = useTranslation();
  const location = useLocation();

  const [sidebarOpen, setSidebarOpen] = useState(() => {
    if (typeof window === "undefined") return true;
    return window.matchMedia("(min-width: 769px)").matches;
  });

  const [openCategory, setOpenCategory] = useState<string | null>(null);

  const sortedPosts = useMemo(
    () => [...localize(allPosts, locale)].sort((a, b) => timeOf(b) - timeOf(a)),
    [locale],
  );

  const activeSlug = location.pathname.startsWith("/blog/")
    ? location.pathname.slice("/blog/".length)
    : null;
  const activePost = activeSlug ? sortedPosts.find((p) => p.slug === activeSlug) : null;

  /* Fixed category order, posts sorted newest -> oldest.
     Empty categories are hidden from the sidebar. */
  const categories = useMemo(() => {
    const map: Record<string, typeof allPosts> = {};
    for (const key of CATEGORY_KEYS) map[key] = [];
    for (const post of sortedPosts) {
      if (map[post.category]) map[post.category].push(post);
    }
    return CATEGORY_KEYS.map((key) => ({ key, posts: map[key] })).filter(
      (cat) => cat.posts.length > 0,
    );
  }, [sortedPosts]);

  useEffect(() => {
    if (activePost) {
      setOpenCategory(activePost.category);
    }
  }, [activePost?.category]);

  /* Default open: first non-empty category in fixed order (release > decision > tech). */
  const defaultCategory = categories[0]?.key ?? null;
  const effectiveOpenCategory =
    openCategory === "_none" ? null : (openCategory ?? activePost?.category ?? defaultCategory);

  return (
    <>
      <Navbar />
      <div className={`blog-layout ${sidebarOpen ? "" : "blog-layout--closed"}`}>
        <main className="blog-content">
          <Outlet />
        </main>

        <aside className="blog-sidebar" data-open={sidebarOpen}>
          <div className="blog-sidebar-header">
            <button
              className="blog-sidebar-toggle"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label={sidebarOpen ? t("blog.closeNav") : t("blog.openNav")}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          </div>

          <div className="blog-categories">
            {categories.length === 0 && (
              <span className="blog-category-empty">{t("blog.empty")}</span>
            )}
            {categories.map(({ key, posts }) => {
              const isOpen = effectiveOpenCategory === key;
              const visible = posts.slice(0, MAX_SIDEBAR_POSTS);

              return (
                <div key={key} className="blog-category">
                  <button
                    type="button"
                    className="blog-category-toggle"
                    aria-expanded={isOpen}
                    onClick={() => setOpenCategory(isOpen ? "_none" : key)}
                  >
                    <span className="blog-category-label">{t(`blog.categories.${key}`)}</span>
                    <span className="blog-category-chevron" data-open={isOpen}>
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                    </span>
                  </button>

                  {isOpen && (
                    <div className="blog-category-posts">
                      {visible.map((post) => (
                        <Link
                          key={post._meta.path}
                          to="/blog/$slug"
                          params={{ slug: post.slug }}
                          className="blog-sidebar-item"
                          activeProps={{ "data-active": "true" } as any}
                        >
                          <span className="blog-sidebar-item-title">{post.title}</span>
                          {post.published && (
                            <span className="blog-sidebar-item-date">{post.published}</span>
                          )}
                        </Link>
                      ))}
                      {posts.length > MAX_SIDEBAR_POSTS && (
                        <Link to="/blog" className="blog-category-more">
                          +{posts.length - MAX_SIDEBAR_POSTS} {t("blog.more")}
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>
      </div>

      {!sidebarOpen && (
        <button
          className="blog-sidebar-reopen"
          onClick={() => setSidebarOpen(true)}
          aria-label={t("blog.openNav")}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>
      )}

      <button
        className="blog-drawer-trigger"
        onClick={() => setSidebarOpen(true)}
        aria-label={t("blog.openNav")}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <line x1="3" y1="6" x2="21" y2="6" />
          <line x1="3" y1="12" x2="21" y2="12" />
          <line x1="3" y1="18" x2="21" y2="18" />
        </svg>
      </button>
    </>
  );
}
