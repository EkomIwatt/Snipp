import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// The frontend owns its dev-proxy / API base-URL config (CLAUDE.md, Instance 2).
// In dev the client calls relative `/api/*`; Vite proxies it to the backend so we
// dodge CORS entirely. Point VITE_PROXY_TARGET elsewhere if the API isn't local.
const PROXY_TARGET = process.env.VITE_PROXY_TARGET ?? "http://localhost:8000";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: PROXY_TARGET,
        changeOrigin: true,
      },
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
  },
});
