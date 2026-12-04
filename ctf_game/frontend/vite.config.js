import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// In development the API is proxied, so the browser only ever talks to one origin
// (same as production behind nginx): no CORS, cookies just work.
const apiTarget = process.env.VITE_API_PROXY_TARGET || "http://localhost:1245";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: { "/api": { target: apiTarget, changeOrigin: false } },
  },
  preview: {
    port: 3000,
    proxy: { "/api": { target: apiTarget, changeOrigin: false } },
  },
  build: {
    outDir: "dist",
    sourcemap: false,
    // Fonts stay files: the CSP (font-src 'self') does not allow data: URIs.
    assetsInlineLimit: (file) => (/\.(woff2?|ttf|otf)$/.test(file) ? false : undefined),
    rolldownOptions: {
      output: {
        // React changes far less often than the app code, so it gets its own long-cached chunk.
        // Everything else stays with the (lazy) page that needs it.
        advancedChunks: {
          groups: [{ name: "react", test: /node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\// }],
        },
      },
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.js"],
    include: ["src/**/*.test.{js,jsx}"],
  },
});
