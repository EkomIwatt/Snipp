import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  // The frontend owns its dev-proxy / API base-URL config (CLAUDE.md, Instance 2).
  // In dev the client calls relative `/api/*`; Vite proxies it to the backend so we
  // dodge CORS entirely. Point VITE_PROXY_TARGET elsewhere if the API isn't local.
  //
  // loadEnv (not process.env) is required: Vite does NOT load .env files into
  // process.env for the config itself, so a bare process.env read silently falls
  // back to the default. Default to the IPv4 literal 127.0.0.1 — "localhost"
  // resolves to ::1 (IPv6) first on Windows and uvicorn binds 127.0.0.1 only,
  // which surfaces as a "socket hang up" proxy error.
  const env = loadEnv(mode, process.cwd(), "");
  const PROXY_TARGET = env.VITE_PROXY_TARGET || "http://127.0.0.1:8000";

  return {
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
  };
});
