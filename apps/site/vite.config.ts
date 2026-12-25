import contentCollections from "@content-collections/vite";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const config = defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    envPrefix: ["VITE_", "PUBLIC_"],
    preview: { host: "127.0.0.1" },
    resolve: { tsconfigPaths: true },
    plugins: [
      contentCollections(),
      tanstackStart({
        router: { quoteStyle: "single" },
        prerender: {
          enabled: true,
          crawlLinks: true,
          concurrency: 4,
          retryCount: 3,
          retryDelay: 1500,
        },
      }),
      tailwindcss(),
      viteReact(),
    ],
    server: {
      port: 3000,
      proxy: {
        "/nuxi-data/x/static": {
          target: "https://eu-assets.i.posthog.com",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/nuxi-data\/x/, ""),
        },
        "/nuxi-data/x/array": {
          target: "https://eu-assets.i.posthog.com",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/nuxi-data\/x/, ""),
        },
        "/nuxi-data/x": {
          target: env.VITE_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/nuxi-data\/x/, ""),
        },
      },
    },
    build: {
      target: "esnext",
      cssCodeSplit: true,
      chunkSizeWarningLimit: 700,
      modulePreload: {
        polyfill: false,
        resolveDependencies(_filename, deps) {
          return deps.filter((dep) => !dep.includes("posthog"));
        },
      },
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes("posthog-js") || id.includes("@posthog")) return "posthog";
            /* Content collections are big Markdown payloads. Give each one its
               own chunk so a page only downloads the collection it uses. */
            const content = id.match(/\.content-collections\/generated\/(\w+)\.js$/);
            if (content) return `content-${content[1]}`;
          },
        },
      },
    },
  };
});

export default config;
