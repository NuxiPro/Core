import { createFileRoute, Link, Outlet, useLocation } from "@tanstack/react-router";
import { allPosts, type Post } from "content-collections";
import { useEffect, useMemo, useRef, useState } from "react";
import { Navbar } from "../components/Navbar";
import { useScrollTopOnNavigate } from "../hooks/useScrollTopOnNavigate";
import { localize, useTranslation } from "../i18n";
import "@/styles.css";

export const Route = createFileRoute("/blog")({
  component: BlogLayout,
});

/* Fixed display order: release first, then decision, then tech. */
const CATEGORY_KEYS = ["release", "decision", "tech"] as const;
/* The same union as `Post["category"]`, derived here so the sidebar order and
   the content schema can never drift apart silently. */
type CategoryKey = (typeof CATEGORY_KEYS)[number];
/* Sentinel stored in `openCategory` when the user closed every group: it has to
   be distinguishable from "nothing chosen yet" (null). */
const ALL_CLOSED = "_none";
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

  const [openCategory, setOpenCategory] = useState<CategoryKey | typeof ALL_CLOSED | null>(null);

  const sortedPosts = useMemo(
    () => [...localize(allPosts, locale)].sort((a, b) => timeOf(b) - timeOf(a)),
    [locale],
  );

  const activeSlug = location.pathname.startsWith("/blog/")
    ? location.pathname.slice("/blog/".length)
    : null;
  const activePost = activeSlug ? sortedPosts.find((p) => p.slug === activeSlug) : null;

  const scrollRef = useRef<HTMLDivElement>(null);
  useScrollTopOnNavigate(scrollRef);

  /* Fixed category order, posts sorted newest -> oldest.
     Empty categories are hidden from the sidebar. */
  const categories = useMemo(() => {
    const map = new Map<CategoryKey, Post[]>(CATEGORY_KEYS.map((key) => [key, [] as Post[]]));
    for (const post of sortedPosts) map.get(post.category)?.push(post);
    return CATEGORY_KEYS.map((key) => ({ key, posts: map.get(key) ?? [] })).filter(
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
    openCategory === ALL_CLOSED ? null : (openCategory ?? activePost?.category ?? defaultCategory);

  return (
    <div className="app-shell">
      <Navbar />

      <div className={`blog-layout app-layout${sidebarOpen ? "" : " blog-layout--closed"}`}>
        {/* Scroll column: it comes first in the DOM because the sidebar sits on the right. */}
        <div className="app-scroll" ref={scrollRef}>
          <main className="blog-content">
            <Outlet />
          </main>
        </div>

        <aside className="blog-sidebar" data-open={sidebarOpen}>
          <div className="blog-sidebar-header">
            <button
              type="button"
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
                    onClick={() => setOpenCategory(isOpen ? ALL_CLOSED : key)}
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
                          activeProps={{ "data-active": "true" }}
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
          type="button"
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
        type="button"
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
    </div>
  );
}
