import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";

export default defineConfig({
  envDir: import.meta.dirname,
  envPrefix: ["VITE_", "BACKEND_"],
  resolve: { tsconfigPaths: true },
  plugins: [
    tanstackRouter({
      routesDirectory: "./src/routes",
      generatedRouteTree: "./routeTree.gen.ts",
      routeFileIgnorePrefix: "-",
      target: "react",
      autoCodeSplitting: true,
    }),
    react(),
    tailwindcss(),
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "editor-vendor",
              test: /node_modules.*(?:tiptap|prosemirror|marked|linkifyjs)/,
              maxSize: 350 * 1024,
            },
          ],
        },
      },
    },
  },
  server: {
    host: "::",
    port: 8787,
    strictPort: true,
    proxy: {
      "/api": {
        target: "http://localhost:8080",
        changeOrigin: true,
        secure: false,
      },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test-setup.ts"],
  },
});
