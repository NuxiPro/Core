import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { allDocs } from "content-collections";
import { type ReactNode, useMemo, useRef, useState } from "react";
import { Navbar } from "../components/Navbar";
import { useScrollTopOnNavigate } from "../hooks/useScrollTopOnNavigate";
import { localize, useTranslation } from "../i18n";
import "@/styles.css";

export const Route = createFileRoute("/docs")({
  component: DocsLayout,
});

type Doc = (typeof allDocs)[number];

type TreeNode =
  { kind: "doc"; doc: Doc } | { kind: "folder"; name: string; path: string; children: TreeNode[] };

/* Group docs into a nested tree: folders follow the slug segments
   (reference/backend/auth → reference → backend → auth). */
function buildTree(docs: Doc[]): TreeNode[] {
  const roots: TreeNode[] = [];
  for (const doc of docs) {
    const parts = doc.slug.split("/");
    let level = roots;
    let folderPath = "";
    for (const seg of parts.slice(0, -1)) {
      folderPath = folderPath ? `${folderPath}/${seg}` : seg;
      let folder = level.find(
        (n): n is Extract<TreeNode, { kind: "folder" }> =>
          n.kind === "folder" && n.path === folderPath,
      );
      if (!folder) {
        folder = { kind: "folder", name: seg, path: folderPath, children: [] };
        level.push(folder);
      }
      level = folder.children;
    }
    level.push({ kind: "doc", doc });
  }
  return roots;
}

function DocsLayout() {
  const { t, locale } = useTranslation();

  /* Top level: only one folder open at a time ("_none" = all closed). */
  const [openFolder, setOpenFolder] = useState<string | null>(null);
  /* Nested folders: an open set, all expanded by default. */
  const [openSub, setOpenSub] = useState<Set<string>>(new Set());

  /* Build the tree from docs matching the current locale.
     Missing translations fall back to en (source of truth). */
  const tree = useMemo(() => buildTree(localize(allDocs, locale)), [locale]);

  /* Open the first available folder on first render. */
  const firstFolder =
    tree.find((n): n is Extract<TreeNode, { kind: "folder" }> => n.kind === "folder")?.path ??
    "_root";
  const effectiveOpenFolder = openFolder ?? firstFolder;

  const toggleSub = (path: string) =>
    setOpenSub((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });

  const renderNodes = (nodes: TreeNode[], depth: number): ReactNode =>
    nodes.map((node) => {
      if (node.kind === "doc") {
        return (
          <Link
            key={node.doc._meta.path}
            to="/docs/$"
            params={{ _splat: node.doc.slug }}
            className="docs-tree-child"
            activeProps={{ "data-active": "true" }}
          >
            {node.doc.title || node.doc.slug}
          </Link>
        );
      }

      const isOpen = depth === 0 ? effectiveOpenFolder === node.path : openSub.has(node.path);

      return (
        <div key={node.path} className="docs-tree-folder">
          <button
            type="button"
            className="docs-tree-parent"
            data-active={isOpen}
            onClick={() =>
              depth === 0 ? setOpenFolder(isOpen ? "_none" : node.path) : toggleSub(node.path)
            }
          >
            <span>{node.name}</span>
            <span className="docs-tree-chevron" data-open={isOpen}>
              <svg
                width="14"
                height="14"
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
            <div className="docs-tree-children">{renderNodes(node.children, depth + 1)}</div>
          )}
        </div>
      );
    });

  const scrollRef = useRef<HTMLDivElement>(null);
  useScrollTopOnNavigate(scrollRef);

  return (
    <div className="app-shell">
      <Navbar />

      <div className="docs-layout app-layout">
        <aside className="docs-sidebar">
          <span className="docs-sidebar-title">{t("docs.title")}</span>
          {renderNodes(tree, 0)}
        </aside>

        {/* Scroll column: the page content moves, the sidebar next to it does not. */}
        <div className="app-scroll" ref={scrollRef}>
          <main className="docs-content">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
