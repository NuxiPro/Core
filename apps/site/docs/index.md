# NuxiPro — Documentation

## Table of Contents
1. [Presentation](#presentation)
2. [Features](#features)
3. [Architecture](#architecture)
4. [Project Structure](#project-structure)
5. [Routing](#routing)
6. [Blog & Docs (Content Collections)](#blog--docs-content-collections)
7. [Legal Center — Maintenance & PDFs](#legal-center--maintenance--pdfs)
8. [SEO / AEO / GEO](#seo--aeo--geo)
9. [i18n](#i18n)
10. [Cookie Consent & Analytics](#cookie-consent--analytics)
11. [CSS & Design Tokens](#css--design-tokens)
12. [Public Assets](#public-assets)
13. [Installation](#installation)
14. [Configuration](#configuration)
15. [Deployment](#deployment)
16. [Testing](#testing)
17. [Maintenance Guide](#maintenance-guide)
18. [Contribution](#contribution)

---

## Presentation

Minimalist personal Kanban. Principle: **completed tasks auto-archive**. Demo archives instantly (`localStorage`); Cloud (future) = instant or after X days (choice at sign-up).

This repo = **landing page + blog + docs** (centralized): showcase, marketing, blog build-in-public, documentation, legal, contact. Rendered server-side (SSR) via TanStack Start. Previously blog & docs lived on a separate Astro/Starlight platform (`center.nuxipro.com`) — they are now migrated into this app to simplify maintenance and keep one design system.

| Resource | URL |
|---|---|
| Website | https://nuxipro.com |
| Demo | https://demo.nuxipro.com |
| Cloud (dev) | https://app.nuxipro.com |
| Blog | https://nuxipro.com/blog |
| Docs | https://nuxipro.com/docs |
| Core repo (Codeberg) | https://codeberg.org/NuxiPro/Core |
| Page repo (Codeberg) | https://codeberg.org/NuxiPro/NuxiPro-page |
| Legacy center (Astro, being retired) | https://center.nuxipro.com |

Repos have been migrated from GitHub to **Codeberg** (souveraineté, éthique, hébergement européen). See blog post « Migration de GitHub vers Codeberg ».

---

## Features

- **SSR** — TanStack Start renders full HTML server-side, crawlers/AI read without JS
- **Kanban Demo** `src/components/KanbanDemo.tsx:1` — `requestAnimationFrame` + refs, Bezier drag, auto-archive, respects `prefers-reduced-motion`
- **Blog & Docs via Content Collections** — MDX files in `content/blog` and `content/docs`, compiled by `@content-collections/mdx` + `remark-gfm`
- **Bilingual FR/EN** — automatic via `navigator.languages` (first `fr`/`en` wins, otherwise `en`); no locale route segment; content localized by folder (`en/` subfolder = EN, root = FR)
- **SEO/AEO/GEO** — `createPageHead()` + full `@graph` JSON-LD per route + global, hreflang `en/fr/x-default`, `llms.txt`/`llms-full.txt`
- **Cookieless analytics** — PostHog EU via Worker proxy (`/nuxi-data/x`), cookieless server hash mode + Cloudflare Web Analytics
- **Legal PDFs** — Markdown sources in `legal/`, generated to `public/legal/*.pdf` at build (md-to-pdf + headless Chrome), git-committed artifacts
- **PWA** — `public/manifest.json`
- **Responsive** — mobile-first, desktop adaptive; docs tree sidebar / blog accordion sidebar with mobile drawers
- **Minimal & sovereign** — no heavy CMS, no database for content, files + git only

---

## Architecture

```
┌──────────────────────────────────────────────────────────┐
│      Cloudflare Workers Assets      │  wrangler.jsonc: assets ./dist/client
│  ┌───────────────────────────────┐   │  SSR: dist/server/server.js
│  │  SSR Server (server.ts)       │   │  → renders full HTML per request
│  │  __root.tsx → <html> shell    │   │  → HeadContent + Scripts
│  │  /nuxi-data/x/* → PostHog     │   │  → proxy eu.i.posthog.com
│  │  /api/subscribe → backend     │   │  → email subscription
│  └───────────────────────────────┘   │
│  ┌───────────────────────────────┐   │
│  │  Static Assets (dist/client)  │   │  ← includes /blog images, legal PDFs
│  └───────────────────────────────┘   │
└──────────────────────────────────────────────────────────┘
           │              │
     ┌─────┴─────┐  ┌─────┴─────┐
     │ React 19  │  │ PostHog   │
     │ SSR Start │  │ EU host   │
     └───────────┘  └───────────┘

Content layer (build-time):
content/docs|blog/*.mdx (FR)  ─┐
content/docs|blog/en/*.mdx (EN) ─┴─► content-collections.ts (compileMDX + remark-gfm)
                                     ─► allDocs[] / allPosts[] (locale, slug, mdx, summary, published)
                                     ─► routes /docs, /blog filter via localize()/pickLocalized()
```

Stack: `Bun 1.4.x` (`.bun-version`), `React 19.2`, `Vite 8.4`, `TanStack Start`, `TanStack Router` file-based, `Tailwind v4` (`@theme` in `styles.css`), `content-collections` + `@content-collections/mdx` + `@content-collections/vite` + `remark-gfm`, `md-to-pdf` (dev) for legal PDFs, `Biome 2.x`, `Vitest + jsdom`.

---

## Project Structure

```
content/
├── blog/                     # FR posts (source of truth)
│   ├── *.mdx                 # frontmatter: title, description?, date?, category
│   └── en/                   # EN translations (same relative paths / slugs)
├── docs/                     # FR docs
│   ├── getting-started/      # overview.mdx, test.mdx
│   ├── guides/               # text.mdx
│   └── en/                   # EN docs (same relative paths / slugs)

legal/                        # Legal document sources (Markdown, EN)
├── privacy.md                # → public/legal/privacy.pdf
└── terms.md                  # → public/legal/terms.pdf

public/
├── legal/                    # generated PDFs (committed artifacts)
├── blog/                     # blog images (e.g. Cloud-NuxiPro-picture.png)
├── sitemap.xml               # auto-generated at build (git-ignored)
└── ...

scripts/
├── build-legal.mjs           # mtime check + md-to-pdf → public/legal/*.pdf
└── generate-sitemap.ts       # routes + content/docs + content/blog → public/sitemap.xml

src/
├── main.tsx                  # StartClient → hydrateRoot (SSR entry)
├── router.tsx                # createTanStackRouter
├── routeTree.gen.ts          # AUTO-GENERATED — DO NOT EDIT
├── server.ts                 # SSR + PostHog proxy + subscribe endpoint
├── styles.css                # entry + site/landing styles (tokens @theme, base, CTA, animations)
├── styles/
│   ├── index.css             # domain layer: imports docs/blog/legal; shared shell + MDX prose
│   ├── docs.css              # docs domain: sidebar tree + article column (--docs-*)
│   ├── blog.css              # blog domain: layout, sidebars, index, article (--blog-*)
│   └── legal.css             # legal domain: reading card (--legal-*)
├── config/seo.ts             # SITE_URL, SITE_TITLE, createPageHead()
├── hooks/useSectionTracking.ts
├── i18n/
│   ├── index.tsx             # I18nProvider, detect(), lookup(), t(), localize(), pickLocalized()
│   ├── useTranslation.ts     # Locale = "en" | "fr"; I18nContextValue = { locale, t }
│   ├── en.json
│   └── fr.json               # strict key parity
├── components/
│   ├── Navbar.tsx            # internal links (/docs, /blog), Codeberg, Cloud
│   ├── Footer.tsx            # brand + Product/Resources/Legal (LEGAL_PDFS_ENABLED flag)
│   ├── KanbanDemo.tsx
│   ├── FadeIn.tsx
│   ├── legal.tsx             # shared legal page blocks (no wording: text lives in content/legal/)
│   └── svg-icon.tsx
└── routes/
    ├── __root.tsx            # SSR shell + global @graph JSON-LD
    ├── index.tsx             # / landing (responsive)
    ├── faq.tsx
    ├── contact.tsx
    ├── docs.tsx              # /docs layout: tree sidebar (one folder open)
    ├── docs/
    │   ├── $.tsx             # /docs/$ splat: pickLocalized + MDXContent
    │   └── index.tsx         # redirect → /docs/getting-started/overview
    ├── blog.tsx              # /blog layout: right accordion sidebar
    ├── blog/
    │   ├── $slug.tsx         # /blog/$slug: pickLocalized + MDXContent
    │   └── index.tsx         # /blog/ index by categories (capped)
    ├── legal-center.tsx      # layout (header + sidebar + Outlet)
    └── legal-center/
        ├── index.tsx         # hub (3 cards) — to be removed when merging
        ├── privacy.tsx       # to be removed (migrated to PDF)
        ├── cgu.tsx           # to be removed (migrated to PDF)
        ├── cookies.tsx       # to be removed
        └── notices.tsx       # kept: Mentions légales page
```

---

## Routing

File-based, `routeTree.gen.ts` auto-generated. SSR renders each route server-side.

| URL | File | Notes |
|---|---|---|
| `/` | `routes/index.tsx` | Landing (Hero + Pourquoi + Benefits + Waitlist + Footer) |
| `/faq` | `routes/faq.tsx` | FAQ accordion + FAQPage JSON-LD |
| `/contact` | `routes/contact.tsx` | ContactPage + Organization |
| `/docs` | `routes/docs.tsx` | Layout: tree sidebar (single open folder), `<Outlet/>`, `localize(allDocs, locale)` |
| `/docs/` | `routes/docs/index.tsx` | redirect → `/docs/$` `_splat: getting-started/overview` |
| `/docs/$` | `routes/docs/$.tsx` | Loader returns all versions for slug; component `pickLocalized(versions, locale)`; MDXContent; internal `<a>` → `<Link>` (typed, no `any`) |
| `/blog` | `routes/blog.tsx` | Layout: right sidebar accordion (fixed order release → decision → tech, max 5/category, empty hidden, auto-open active/default, sticky desktop + scroll, mobile drawer) |
| `/blog/` | `routes/blog/index.tsx` | Index by categories (fixed order, max 3/category, newest first, empty hidden) |
| `/blog/$slug` | `routes/blog/$slug.tsx` | Loader returns versions; `pickLocalized(versions, locale)`; MDXContent |
| `/legal-center` | `routes/legal-center.tsx` | Layout (to be simplified when PDFs take over) |
| `/legal-center/notices` | `routes/legal-center/notices.tsx` | Mentions légales (kept) |
| `/legal-center/privacy|cgu|cookies` | — | to remove (PDF replacements) |

Docs sidebar: parent = first path segment, child = rest; folders empty hidden; one folder open at a time (`openFolder`, `_none` = all closed); auto-open first non-empty folder.
Blog sidebar: category order is fixed (`CATEGORY_KEYS`), NOT sorted by latest date; posts inside category sorted date DESC; `MAX_SIDEBAR_POSTS = 5`; more link `+{N} {t("blog.more")}` → `/blog`.

Add route = create file in `src/routes/` + `bun run build` regenerates `routeTree.gen.ts` + `public/sitemap.xml` (auto via `scripts/generate-sitemap.ts`, never edit by hand).

---

## Blog & Docs (Content Collections)

### Configuration (`content-collections.ts`)

- Collections: `posts` (`content/blog`), `docs` (`content/docs`), include `**/*.{md,mdx}`.
- `resolveLocaleAndSlug(path)`: `en/` prefix → `locale: "en"`, `slug = path.slice(3)`; otherwise `locale: "fr"`, `slug = path`.
- `compileMDX(context, document, { remarkPlugins: [remarkGfm] })` — GFM enabled: tables, task lists, strikethrough, footnotes, autolinks. MDX also supports raw HTML (`<img ...>`).
- `transform` returns `{ ...document, mdx, locale, slug, summary: document.description, published: document.date }`.
- `defineConfig({ content: [posts, docs] })` — uses `content` (not deprecated `collections`); schemas declare explicit `content: z.string()` to fix deprecation warnings.
- Schemas: posts `{ content, title, description?, date?, category: release|decision|tech }`; docs `{ content, title, description?, date? }`.
- Dev watching via `@content-collections/vite` (log: `Start watching` / `Start initial build`).

### Localization rules (content)

- FR = root files; EN = `en/` subfolder with identical relative path.
- Canonical slug shared across locales; URLs identical (`/blog/get-started`, `/docs/getting-started/overview`).
- Runtime resolution:
  - `pickLocalized(items, locale)`: exact locale first, then `en`. Never `fr` on an EN page (missing EN → `undefined`/`null`).
  - `localize(items, locale)`: dedupe by slug; exact locale wins; on FR pages missing FR falls back to EN; on EN pages FR is never shown.

### Post frontmatter (example)

```mdx
---
title: "Construction de NuxiPro Cloud : les nouveautés"
description: "Après la planification, voici ce que j'ai construit."
date: "2026-09-15"
category: tech
---
```

Categories: `release` (annonces de version), `decision` (décisions produit/stratégie), `tech` (notes techniques). Fixed display order everywhere: **release → decision → tech**.

### Current posts

| Post (FR) | Date | Category | EN |
|---|---|---|---|
| Construction de NuxiPro Cloud : les nouveautés | 2026-09-15 | tech | yes (`en/`) |
| L'avancée et mes stratégies envisagées pour bosser sur NuxiPro | 2026-11-18 | tech | (to translate) |
| Migration de GitHub vers Codeberg | 2026-10-02 | decision | (to translate) |

(« Présentation de NuxiPro » removed from blog — redundant with landing.)

### Current docs

- `getting-started/overview` (FR + EN): docs overview / entry point.
- `getting-started/test`, `guides/text`: placeholders.

### Images

- Put images in `public/blog/` and reference with absolute path: `<img src="/blog/xxx.png" width="600" loading="lazy" />` or Markdown `![alt](/blog/xxx.png)`.
- CSS `.blog-article-body img, .docs-content img` handles max-width/radius/margins.

### MDX prose CSS

Lives in `src/styles/index.css` (shared prose layer): `ul/ol/li` list styles, images, `pre`/`pre code` blocks, docs and blog typography.

---

## Legal Center — Maintenance & PDFs

Current target architecture:

- **2 PDFs (English)** generated from Markdown sources:
  - `legal/privacy.md` → `public/legal/privacy.pdf`
  - `legal/terms.md` → `public/legal/terms.pdf`
- **1 page interne** : Mentions légales (`/legal-center/notices`).
- Hub / privacy.tsx / cgu.tsx / cookies.tsx are legacy and to remove once migration is finished.

### PDF pipeline

- Tool: `md-to-pdf` (simonhaenisch) via `bunx`, headless Chromium (Puppeteer).
- Install browser once: `bunx puppeteer browsers install chrome`.
- Source frontmatter example:

```md
---
dest: public/legal/privacy.pdf
pdf_options:
  format: A4
  margin: 25mm 20mm
  printBackground: true
---
```

- Script `scripts/build-legal.mjs`: scans `legal/*.md`, compares mtime with `public/legal/*.pdf`, skips up-to-date files, runs `bunx md-to-pdf` for stale ones. Tolerance if folder empty.
- Scripts (`package.json`): `"build:legal": "bun scripts/build-legal.mjs"`, `"prebuild": "bun run build:legal"` (and optionally before `dev`). Build local + commit `.md` + `.pdf` = chosen workflow (no CI needed).
- Maintenance: edit `.md` → `bun run build:legal` (or build) → verify PDF → commit both. Never edit PDF by hand.

### Footer flag

`src/components/Footer.tsx` has `LEGAL_PDFS_ENABLED = false`:

- Visible: **Legal Center** (`/legal-center`).
- Hidden (`hidden: !LEGAL_PDFS_ENABLED`): Mentions, Privacy PDF, Terms PDF — kept in code, re-enable by setting flag `true`.

### Mentions légales

- `/legal-center/notices` (page interne, i18n FR/EN) — publisher, hosting, sub-processors, IP, contact. Legal text lives in `en.json`/`fr.json` (`legal.*`).

---

## SEO / AEO / GEO

### Config

`src/config/seo.ts`:
- `SITE_URL`, `SITE_TITLE`, `SITE_DESCRIPTION`, `SITE_IMAGE`, `TWITTER_CREATOR`
- `createPageHead({title, description, url, links?, extraMeta?})` → canonical + og + twitter + author + robots

### Global JSON-LD (`__root.tsx`)

Rendered server-side on all pages: `WebSite`, `Organization`, `SoftwareApplication`, `Blog`, `WebPage`.
⚠ Blog/blogPost URLs still reference `center.nuxipro.com` — TODO update to `https://nuxipro.com/blog` and `llms.txt` links.

### Per-route schemas

| Route | Schema |
|---|---|
| `/faq` | FAQPage + BreadcrumbList |
| `/contact` | ContactPage + Organization + BreadcrumbList |
| `/legal-center/notices` | LegalService + BreadcrumbList |
| `/blog`, `/docs` | (no per-route schema currently; add WebPage/Blog if needed) |

### Meta tags

- `<title>`, description, keywords, author
- OpenGraph + Twitter card
- canonical + hreflang (fr, en, x-default)

### Sitemap

`scripts/generate-sitemap.ts` runs before build:

- scans `src/routes` (`createFileRoute('...')`, excludes `$dynamic` and pathless; canonical trailing slash; dedup layout+index);
- scans `content/docs` and `content/blog` `.md`/`.mdx` and adds `/docs/<slug>/`, `/blog/<slug>/` (EN/FR deduped via canonical slug);
- writes `public/sitemap.xml` (git-ignored).

### AI context

- `public/llms.txt`, `public/llms-full.txt` — keep in sync with blog/docs URLs (TODO).
- `public/robots.txt` allows all + sitemap.

---

## i18n

`src/i18n/index.tsx`:

- `DEFAULT_LOCALE = "en"`.
- `detect()`: reads `navigator.languages` (fallback `navigator.language`), first code `fr` or `en` wins, else `"en"`.
- SSR/first render = `"en"`, then `useEffect` applies detected locale.
- No cookie, no `setLocale`, no `window.__i18n`, no console log (simplified; cookie removed).
- `t(key)`: `lookup(translations[locale], key) ?? (locale === "en" ? undefined : lookup(translations.en, key)) ?? key` → **fallback is always English**, never French on EN page.
- Helpers: `lookup`, `detect`, `pickLocalized`, `localize` (see content localization rules).
- `useTranslation.ts`: `Locale = "en" | "fr"`; `I18nContextValue = { locale, t }`.
- Keys: interface (`hero.*`, `nav.*`, `footer.*`, `blog.*`, `docs.*`, `faq.*`, `legal.*`, `contact.*`, etc.). Added `blog.categories.{release,decision,tech}`, `blog.more` (FR "Voir plus" / EN "See more"), `docs.*`.
- Strict parity between `en.json` and `fr.json` (previously tested; the i18n test file was deleted — re-add if needed).
- Footer copyright shortened: `© 2026 NuxiPro - Sébastien Babas`.

---

## Cookie Consent & Analytics

- No consent banner: PostHog runs in **cookieless server hash mode**, persistence memory, `person_profiles: "never"`, `respect_dnt: true`, session recording disabled. Opt-out via Do Not Track.
- Locale cookie was removed — the site sets no cookies for i18n; demo stores `localStorage` only.
- Worker proxy `/nuxi-data/x/*` → PostHog EU (`eu.i.posthog.com`), `/api/subscribe` → backend.
- Dev warning if `VITE_PUBLIC_POSTHOG_PROJECT_TOKEN` missing: `VITE_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured.` (analytics.ts).

---

## CSS & Design Tokens

- `src/styles.css` — entry point: Tailwind + `./styles/index.css`, then the site/landing styles, unchanged (tokens `@theme`, reset, base typography, CTA, landing animations). No MDX/page-domain rule lives here.
- `src/styles/index.css` — domain layer: imports `./docs.css`, `./blog.css`, `./legal.css`, then the app shell shared by the three pages (`.app-shell` / `.app-layout` / `.app-scroll`, `--shell-navbar-height`) and the shared MDX prose (lists, images, pre/code, tables, `---` rule).
- `src/styles/docs.css` — docs domain: layout + tree sidebar + article column; constants `--docs-*` (sidebar `280px`, content `820px`, padding).
- `src/styles/blog.css` — blog domain: layout (grid `minmax(0,1fr) var(--blog-sidebar-width)`), right sidebar sticky (`top: var(--shell-navbar-height)`) + accordion + post items, index cards + article page; constants `--blog-*`.
- `src/styles/legal.css` — legal domain: reading card (gutter, radius, `90ch` measure); constants `--legal-*`.
- Responsive: docs stack, blog content padding, mobile sidebar as fixed drawer (closed by default; `sidebarOpen` initialized via `matchMedia("(min-width: 769px)")`).
- Palette (light only): canvas `#eef3f5`, surface-card `#f4f7f8`, border `#b3c1c7`, ink `#1b2529`, body `#43545b`, primary `#00677f`, accent `#dce6ea`.
- Navbar/Footer use CSS vars (no hardcoded hex in components).

---

## Public Assets

| File | Notes |
|---|---|
| `public/sitemap.xml` | Auto-generated (routes + content MDX), git-ignored |
| `public/robots.txt` | Allow all + Sitemap |
| `public/llms.txt`, `llms-full.txt` | AI context — update URLs (blog/docs now on main site) |
| `public/manifest.json` | PWA manifest |
| `public/security.txt` | security contact |
| `public/icon.svg`, `logo.png`, `text23.svg` | Logos |
| `public/preview-prod.png` | Hero preview |
| `public/blog/*` | Blog images (`Cloud-NuxiPro-picture.png`, `diagram.png`, `moving-action.png`, `draw-sidebar.png`, `final-design-for-sidebar-buttun.png`, `global-design.png`, `dashbord.png`, `why.png`) |
| `public/legal/*.pdf` | Generated legal PDFs (`privacy.pdf`, `terms.pdf`) |

---

## Installation

Prereq: `Bun >=1.4` (pinned in `.bun-version`)

```bash
git clone https://codeberg.org/NuxiPro/NuxiPro-page.git
cd NuxiPro-page
bun install
bun dev # http://localhost:3000
```

Scripts:

| Script | Command | Desc |
|---|---|---|
| `dev` | `vp dev --port 3000` | dev (content-collections watch; legal PDFs updated if stale) |
| `build:legal` | `bun scripts/build-legal.mjs` | regenerate stale legal PDFs |
| `prebuild` | `bun run build:legal` | ensures PDFs before build |
| `build` | `bun run sitemap && vp build` | prod → `dist/client/` + `dist/server/` |
| `preview` | `vp preview` | preview |
| `test` | `vitest run` | once |
| `format/lint/check` | `biome ...` | code quality |

Also needed once for legal PDFs: `bunx puppeteer browsers install chrome`.

---

## Configuration

`.env` (not committed):

```env
VITE_PUBLIC_POSTHOG_PROJECT_TOKEN=phc_...
VITE_PUBLIC_POSTHOG_HOST=https://eu.i.posthog.com # optional
```

- `tsconfig.json` aliases `#/*` + `@/*` → `./src/*`.
- `biome.json` ignores `kanban.css/styles.css`, `routeTree.gen.ts`.
- Tailwind v4 `@theme` in `styles.css` (no `tailwind.config.js`).

---

## Deployment

**Cloudflare Workers Assets** (`wrangler.jsonc`):

```jsonc
{ "name":"nuxipro-page", "compatibility_date":"2026-08-01", "assets":{"directory":"./dist/client"} }
```

```bash
bun run build
bun x wrangler deploy
```

Domains: `nuxipro.com` (prod, includes /blog + /docs), `demo.nuxipro.com`, `app.nuxipro.com` (dev). `center.nuxipro.com` = legacy Astro/Starlight, to retire.

---

## Testing

```bash
bun run test
```

| File | Checks |
|---|---|
| `seo.test.ts` | unique titles/descriptions, length, "NuxiPro" in titles |

(i18n test file was deleted — re-add parity/fallback tests if needed.)

---

## Maintenance Guide

| Change | File(s) |
|---|---|
| Add blog post | `content/blog/<slug>.mdx` (+ EN in `content/blog/en/<slug>.mdx`); frontmatter `title, description?, date?, category`; add images to `public/blog/` |
| Add doc | `content/docs/<folder>/<page>.mdx` (+ EN in `content/docs/en/...`); frontmatter `title, description?, date?` |
| Remove/rename category content | adjust files; category order fixed in `CATEGORY_KEYS` (`release`,`decision`,`tech`) in `blog.tsx` & `blog/index.tsx` |
| Change sidebar caps | `MAX_SIDEBAR_POSTS` (blog.tsx), `MAX_POSTS_PER_CATEGORY` (blog/index.tsx) |
| Docs default redirect | `routes/docs/index.tsx` (`_splat: "getting-started/overview"`) |
| Translate UI | add key to both `en.json` + `fr.json` |
| Translate content | create file under `en/` with same relative path |
| Legal PDF | edit `legal/*.md` → `bun run build:legal` → commit PDF |
| Re-enable footer legal links | `Footer.tsx`: `LEGAL_PDFS_ENABLED = true` |
| Legal page (notices) | `routes/legal-center/notices.tsx` + i18n `legal.notices.*` |
| Icons | `src/components/svg-icon.tsx` |
| Styles docs/blog/legal | `src/styles/docs.css`, `src/styles/blog.css`, `src/styles/legal.css` |
| Entry/site + shared layer | `src/styles.css` (entry + landing tokens) + `src/styles/index.css` (shell, prose) |
| Sitemap | auto (`scripts/generate-sitemap.ts` scans routes + content) |
| Global JSON-LD | `__root.tsx` + `index.html` (keep in sync) |
| Blog posts JSON-LD | update to `/blog` URLs (TODO) |
| llms.txt | update blog/docs URLs to main site (TODO) |
| Check before PR | `bun run check && bun run test` |

**Critical TODOs:**
- P1: remove dead `src/components/legal.tsx`; remove legacy legal routes (`privacy.tsx`, `cgu.tsx`, `cookies.tsx`, hub) once PDFs active.
- P1: update JSON-LD `Blog`/`blogPost` URLs from `center.nuxipro.com` to `/blog`.
- P2: update `llms.txt`/`llms-full.txt` URLs.
- P2: i18n tests (parity + fallback) to re-add.
- P2: translate remaining FR posts to EN (`l'avancée`, `migration GitHub→Codeberg`).

---

## Contribution

- Biome: `bun run check` before commit; TS strict; functional components + hooks.
- Commits: `feat:|fix:|docs:|style:|refactor:|test:`
- Workflow: branch `main` → change → `check` + `test` → PR.
- Do not edit: `routeTree.gen.ts`, `dist/`, `public/sitemap.xml`, `public/legal/*.pdf` (generated).

---

## FAQ

**No dark mode?** Light-only by design.

**Bun vs npm?** Faster, pinned.

**PostHog vs GA?** EU host, cookieless hash mode, DNT respected.

**KanbanDemo?** `requestAnimationFrame` + refs, no React re-renders.

**Data where?** Demo `localStorage`. Cloud future PG + Redis (see `docs/legal.md` aspirational).

**SSR?** TanStack Start renders full HTML server-side.

**Why Codeberg?** Sovereign, European, no AI training on public code, calmer UX.

**Blog/Docs without CMS?** Yes — MDX files + content-collections + git. No database.

---

## Author

**Sebastien Babas** — [@Tybass450](https://twitter.com/Tybass450)

## License

BSD 2-Clause — [LICENSE](../LICENSE)
