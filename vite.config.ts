import { defineConfig } from "vitest/config";

// base "./" keeps every asset path relative, so dist/ works from any folder
// on a plain static server (the judging setup has no rewrites).
export default defineConfig({
  base: "./",
  build: { target: "es2020", assetsInlineLimit: 0 },
  test: { environment: "jsdom" },
});
