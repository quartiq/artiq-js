import { svelte } from "@sveltejs/vite-plugin-svelte";
import { fileURLToPath } from "node:url";

export default {
  base: "./",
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
    alias: {
      "@playground": fileURLToPath(new URL(".", import.meta.url)),
    },
    dedupe: ["svelte", "sipyco-js"],
  },
};
