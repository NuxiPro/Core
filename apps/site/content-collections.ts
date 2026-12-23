import { defineCollection, defineConfig } from "@content-collections/core";
import { compileMDX } from "@content-collections/mdx";
import remarkGfm from "remark-gfm";
import { z } from "zod";

/**
 * Derives locale and canonical slug from the relative path.
 * - "getting-started"        -> locale: fr, slug: getting-started
 * - "en/getting-started"     -> locale: en, slug: getting-started
 */
function resolveLocaleAndSlug(path: string) {
  const isEn = path === "en" || path.startsWith("en/");
  const locale = isEn ? "en" : "fr";
  const slug = isEn ? path.slice(3) : path;
  return { locale, slug };
}

const posts = defineCollection({
  name: "posts",
  directory: "content/blog",
  include: "**/*.{md,mdx}",
  schema: z.object({
    content: z.string(),
    title: z.string(),
    description: z.string().optional(),
    date: z.string(),
    category: z.enum(["release", "decision", "tech"]),
  }),
  transform: async (document, context) => {
    const mdx = await compileMDX(context, document, {
      remarkPlugins: [remarkGfm],
    });
    const { locale, slug } = resolveLocaleAndSlug(document._meta.path);
    return {
      ...document,
      mdx,
      locale,
      slug,
      summary: document.description,
      published: document.date,
    };
  },
});

const docs = defineCollection({
  name: "docs",
  directory: "content/docs",
  include: "**/*.{md,mdx}",
  schema: z.object({
    content: z.string(),
    title: z.string(),
    description: z.string().optional(),
    date: z.string().optional(),
  }),
  transform: async (document, context) => {
    const mdx = await compileMDX(context, document, {
      remarkPlugins: [remarkGfm],
    });
    const { locale, slug } = resolveLocaleAndSlug(document._meta.path);
    return {
      ...document,
      mdx,
      locale,
      slug,
      summary: document.description,
      published: document.date,
    };
  },
});

const legal = defineCollection({
  name: "legal",
  directory: "content/legal",
  include: "**/*.{md,mdx}",
  schema: z.object({
    content: z.string(),
    title: z.string(),
    description: z.string().optional(),
    date: z.string().optional(),
  }),
  transform: async (document, context) => {
    const mdx = await compileMDX(context, document, {
      remarkPlugins: [remarkGfm],
    });
    const { locale, slug } = resolveLocaleAndSlug(document._meta.path);
    return {
      ...document,
      mdx,
      locale,
      slug,
      summary: document.description,
      published: document.date,
    };
  },
});

export default defineConfig({ content: [posts, docs, legal] });
