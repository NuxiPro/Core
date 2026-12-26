# Styles — architecture & maintenance

One file per style domain. This README tells you **where a change belongs**
and which rules must not break.

## Import graph

```
src/styles.css              ENTRY — site/landing only: @theme tokens, base,
│                           CTA, animations. Imports this folder; its content
│                           must never move here.
└── src/styles/index.css    domain layer — imports the three domains, then
    ├── docs.css            holds what Docs/Blog/Legal share (app shell,
    ├── blog.css            shared MDX prose, shared constants)
    └── legal.css
```

CSS forces `@import` to come first, so the domain files load **before** the
shared shell/prose rules of `index.css`. The cascade therefore relies on
specificity, not on source order (see below).

## Which file do I edit?

| Change                                                                | File                                                     |
| --------------------------------------------------------------------- | -------------------------------------------------------- |
| MDX prose: lists, images, code blocks, headings, links, tables, `---` | `index.css` (shared prose)                               |
| App shell: `.app-shell`, `.app-layout`, `.app-scroll`                 | `index.css`                                              |
| Value used by 2+ domains (e.g. `--shell-navbar-height`)               | `index.css`                                              |
| Docs layout: sidebar tree, article column, mobile stack               | `docs.css`                                               |
| Blog layout: grid, sidebars, categories, index, article, drawer       | `blog.css`                                               |
| Legal reading card (`.legal-content`)                                 | `legal.css`                                              |
| Site/landing: tokens, base typography, CTA, animations                | `../styles.css` — **not** here                           |
| New constant used by a single domain                                  | that domain's file (`--docs-*`, `--blog-*`, `--legal-*`) |

## Rules that must not break

- **`.app-shell .app-layout`** (in `index.css`): the `.app-shell` prefix is
  what lets the shell outrank the per-page `min-height` floors
  (`.docs-layout`, `.blog-layout`) whatever the import order. Dropping it
  makes the grid grow taller than the shell and clip its bottom — do not
  simplify the selector.
- **`code` before `pre code`** (in `index.css`): ascending specificity, so a
  `<code>` inside a `<pre>` keeps its transparent background. Biome's
  `noDescendingSpecificity` enforces the order.
- **Paired selectors**: prose targets `.docs-content` (docs pages **and**
  legal pages, which carry both classes in the markup),
  `.blog-article-body`, and `.legal-content` (the `---` rule only). A new
  prose rule goes to every surface it should affect, or they drift apart.
- **Comments**: `/** ... */` in English, short, explain _why_ — no essays.
- **Naming**: constants are `--<domain>-*`, declared once at the top of the
  file that owns them. Two breakpoints only: `769px` (desktop shell) and
  `768px` (mobile stack / drawer).

## Constants

| Variable                 | Value                            | File        | Used by                                  |
| ------------------------ | -------------------------------- | ----------- | ---------------------------------------- |
| `--shell-navbar-height`  | `64px`                           | `index.css` | docs + blog layouts, blog sticky sidebar |
| `--docs-sidebar-width`   | `280px`                          | `docs.css`  | docs grid column                         |
| `--docs-content-max`     | `820px`                          | `docs.css`  | docs reading column                      |
| `--docs-content-padding` | `40px 48px` → `24px 16px` ≤768px | `docs.css`  | docs reading column                      |
| `--blog-sidebar-width`   | `260px`                          | `blog.css`  | blog grid column                         |
| `--blog-content-max`     | `900px`                          | `blog.css`  | blog reading column                      |
| `--blog-content-padding` | `48px 32px` → `24px 16px` ≤768px | `blog.css`  | blog reading column                      |
| `--blog-drawer-width`    | `280px`                          | `blog.css`  | mobile drawer                            |
| `--legal-gutter`         | `20px`                           | `legal.css` | card margin + `min-height`               |
| `--legal-radius`         | `12px`                           | `legal.css` | card corners                             |
| `--legal-measure`        | `90ch`                           | `legal.css` | reading width inside the card            |

Colour, typography and easing tokens (`--color-*`, `--font-*`, `--ease-*`)
are declared once in `@theme` inside `../styles.css` and used from every file.

## Verify a change

```bash
bunx biome check src/styles/   # expected: 0 diagnostic
bun run check                  # expected: only the pre-existing errors
bun run build                  # prerender must pass
```
