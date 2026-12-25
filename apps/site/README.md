<p align="center">
  <img src="public/icon.svg" alt="NuxiPro" width="80" />
</p>

<h1 align="center">NuxiPro</h1>

<p align="center">
  <strong>Just one tool for solo workers that grows with you, without becoming a graveyard of completed tasks</strong>
</p>

<p align="center">
  <a href="https://codeberg.org/NuxiPro/Core/src/branch/main/apps/site/LICENSE">
    <img src="https://img.shields.io/badge/license-BSD--2--Clause-blue.svg" alt="BSD 2-Clause License" />
  </a>
  <a href="https://demo.nuxipro.com">
    <img src="https://img.shields.io/badge/demo-live-brightgreen.svg" alt="Live Demo" />
  </a>
</p>

---

## About

As I wanted a sovereign tool that respects my privacy, I created NuxiPro to get a workspace that cleans itself up, without wasting time manually archiving my tasks every time.

This repo simply contains the NuxiPro landing page.

**Links:**

| Resource | URL |
|---|----|
| Website | [nuxipro.com](https://nuxipro.com) |
| Demo | [demo.nuxipro.com](https://demo.nuxipro.com) |
| Docs | [center.nuxipro.com](https://nuxipro.com/docs) |
| Blog | [center.nuxipro.com](https://nuxipro.com/blog) |
| GitHub (for mirror repo) | [github.com/NuxiPro](https://github.com/NuxiPro) |
| Codeberg (principal repo)| [codeberg.com/NuxiPro](https://codeberg.org/NuxiPro/)|
| Product Hunt | [Page](https://www.producthunt.com/products/nuxipro) |

## Tech Stack

| Technology | Purpose |
|---|---|
| [React 19](https://react.dev) | UI framework |
| [Vite 8](https://vitejs.dev) | Build tool & dev server |
| [Tailwind CSS 4](https://tailwindcss.com) | Styling |
| [TanStack Router](https://tanstack.com/router) | File-based routing |
| [Lucide React](https://lucide.dev) | Icons |
| [Biome](https://biomejs.dev) | Linting & formatting |
| [Vitest](https://vitest.dev) | Testing |
| [Bun](https://bun.sh) | Package manager |
| [Codeberg Pages](https://codeberg.page/) | Deployment |
| [PostHog](https://posthog.com) | Analytics |

## Getting Started

### Prerequisites

- [Bun](https://bun.sh) >= 1.4.2

### Installation and start

```bash
cd apps/site
bun install
bun dev
```

The dev server starts at `http://localhost:3000`.

### Build

```bash
bun build
```

### Other Commands

| Command | Description |
|---|---|
| `bun dev` | Start dev server (port 3000) |
| `bun build` | Production build |
| `bun preview` | Preview production build |
| `bun run test` | Run tests once |
| `bun run test:watch` | Run tests in watch mode |
| `bun run format` | Format code with Biome |
| `bun run lint` | Lint code with Biome |
| `bun run check` | Run all Biome checks |

## Project Structure

```
NuxiPro-page/
├ src/
│  ├── components/
│  │   ├── Navbar.tsx           # Sticky nav (logo, Contact, FAQ, Cloud)
│  │   ├── Footer.tsx           # Dark footer (GitHub, PostHog, Blog, Docs, Legal)
│  │   ├── KanbanDemo.tsx       # Animated Kanban board demo
│  │   ├── FadeIn.tsx           # Scroll-triggered fade-in animation
│  │   ├── legal.tsx            # Shared legal page blocks (heading, text, list, section)
│  │   └── svg-icon.tsx         # Centralized SVG icons
│  ├── config/
│  │   └── seo.ts               # SEO constants + createPageHead()
│  ├── hooks/
│  │   └── useSectionTracking.ts  # PostHog section tracking
│  ├── i18n/
│  │   ├── index.tsx            # i18n context & provider
│  │   ├── useTranslation.ts    # Translation hook & types
│  │   ├── en.json              # English translations
│  │   └── fr.json              # French translations
│  ├── test/
│  │   ├── setup.ts             # Vitest setup (jsdom)
│  │   ├── seo.test.ts          # SEO validation tests
│  │   └── i18n.test.ts         # i18n validation tests
│  ├── routes/
│  │   ├── __root.tsx           # Root layout (SEO, fonts, providers)
│  │   ├── index.tsx            # Main landing page
│  │   ├── faq.tsx              # FAQ page
│  │   ├── contact.tsx          # Contact page
│  │   ├── legal-center.tsx     # Legal center layout
│  │   └── legal-center/
│  │       ├── index.tsx        # Legal hub
│  │       ├── privacy.tsx      # Privacy policy
│  │       ├── cookies.tsx      # Cookie policy
│  │       ├── cgu.tsx          # Terms of use
│  │       └── notices.tsx      # Legal notices
│  ├── main.tsx                 # React entry point
│  ├── router.tsx               # TanStack Router setup
│  ├── worker.ts                # Cloudflare Workers edge middleware
│  ├── styles.css               # Global styles (Tailwind v4)
│  └── kanban.css               # Kanban demo styles
├ public/
│  ├── icon.svg                 # App icon
│  ├── logo.png                 # Logo
│  ├── og-image.png             # Open Graph image
│  ├── demo.gif                 # Demo animation
│  ├── llms.txt                 # AI search engine metadata
│  ├── manifest.json            # PWA manifest
│  ├── robots.txt               # Robots file
│  ├── security.txt             # Security contact info
│  ├── sitemap.xml              # Sitemap (auto-generated at build, git-ignored)
│  ├── text23.svg               # Text logo (dark)
│  └── text23-light.svg         # Text logo (light)
├ docs/
│  ├── index.md                 # Documentation
│  └── legal-actuel.md          # Legal document (current version)
├ index.html                    # HTML entry (SEO, JSON-LD, meta tags)
├ vitest.config.ts              # Vitest configuration
├ vite.config.ts                # Vite configuration
├ tsconfig.json                 # TypeScript configuration
├ biome.json                    # Biome linter/formatter config
├ wrangler.json                 # Cloudflare Pages deployment config
└ package.json
```

## Documentation

For detailed documentation, architecture guide, and contribution instructions, see **[docs/index.md](docs/index.md)**.

## License

This project is licensed under the [BSD 2-Clause "Simplified" License](LICENSE).
