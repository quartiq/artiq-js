import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";

export default defineConfig({
  publicDir: "../artiq-webmaster/public",
  server: {
    port: 8082,
    strictPort: true,
    headers: {
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "require-corp",
    },
  },
  optimizeDeps: {
    exclude: ["artiq-webmaster", "artiq-web", "sipyco-js"],
    include: ["xz-decompress", "fast-deep-equal"],
  },
  plugins: [svelte()],
  resolve: {
    dedupe: ["svelte", "sipyco-js"],
  },
});
