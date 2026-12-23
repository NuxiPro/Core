import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { SITE_URL } from "../src/config/seo";

const ROOT = resolve(import.meta.dirname ?? ".", "..");
const ROUTES_DIR = join(ROOT, "src", "routes");
const CONTENT_DIRS = [
  { dir: join(ROOT, "content", "docs"), prefix: "/docs/" },
  { dir: join(ROOT, "content", "blog"), prefix: "/blog/" },
];

type Page = { loc: string };

// Lit le chemin declare dans createFileRoute('...').
// Retourne null si le fichier n'est pas une URL : __root, helper/test,
// layout pathless (_...) ou route dynamique ($...) non enumerable.
function routePathOf(file: string): string | null {
  const src = readFileSync(file, "utf-8");
  const match = src.match(/createFileRoute\(\s*["'`]([^"'`]+)["'`]\s*\)/);
  if (!match) return null;
  const segments = match[1].split("/").filter(Boolean);
  if (segments.some((s) => s.startsWith("_") || s.startsWith("$"))) return null;
  return `/${segments.join("/")}`;
}

// Toutes les URLs de src/routes, sans exception ni intervention.
export function collectRoutePages(): string[] {
  const paths = new Set<string>();
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!entry.name.endsWith(".tsx")) continue;
      const urlPath = routePathOf(full);
      if (!urlPath) continue;
      paths.add(urlPath);
    }
  };
  walk(ROUTES_DIR);
  return [...paths];
}

// Toutes les URLs generees par les fichiers .md / .mdx de content/.
// Le chemin relatif au dossier content/<collection> est l'URL sous le prefixe.
function collectContentPages(): string[] {
  const paths: string[] = [];
  const walk = (dir: string, prefix: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full, prefix);
        continue;
      }
      if (!/\.(md|mdx)$/.test(entry.name)) continue;
      // Chemin relatif au dossier content/<collection>, sans extension.
      const rel = relative(dir, full)
        .replace(/\.(md|mdx)$/, "")
        .split("\\")
        .join("/");
      paths.push(`${prefix}${rel}`);
    }
  };
  for (const { dir, prefix } of CONTENT_DIRS) {
    try {
      walk(dir, prefix);
    } catch {
      // Dossier absent : on ignore.
    }
  }
  return paths;
}

export function collectPages(): Page[] {
  const all = new Set<string>([
    ...collectRoutePages(),
    ...collectContentPages(),
  ]);
  return [...all]
    .map((urlPath) => {
      // Forme canonique : AVEC trailing slash (sauf "/").
      const canonicalPath = urlPath === "/" ? "/" : `${urlPath.replace(/\/$/, "")}/`;
      return { loc: `${SITE_URL}${canonicalPath}` };
    })
    .sort((a, b) => a.loc.localeCompare(b.loc));
}

export function buildSitemapXml(): string {
  const urls = collectPages()
    .map((p) => `  <url>\n    <loc>${p.loc}</loc>\n  </url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

if (import.meta.main) {
  mkdirSync(join(ROOT, "public"), { recursive: true });
  writeFileSync(join(ROOT, "public", "sitemap.xml"), buildSitemapXml());
  console.log(`[sitemap] public/sitemap.xml genere (${collectPages().length} URLs)`);
}
