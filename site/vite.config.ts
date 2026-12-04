import { defineConfig } from "vite";

// Relative base so the built site works on a GitHub Pages project URL
// (https://user.github.io/Site-tidy/) without hardcoding the repo name.
export default defineConfig({
  base: "./",
  build: {
    outDir: "dist",
    assetsInlineLimit: 0,
  },
  server: {
    allowedHosts: process.env.FREECODE_PREVIEW_HOST
      ? [process.env.FREECODE_PREVIEW_HOST]
      : [],
  },
});
