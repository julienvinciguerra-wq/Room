import react from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";
import { classicScriptForFileProtocol } from "./scripts/classic-bundle.mjs";

// https://vite.dev/config/
export default defineConfig({
  // Relative asset URLs so the same build runs from a folder, from the APK
  // (file:///android_asset/web/index.html), and from the web.
  base: "./",
  build:
    process.env.TIDY_TARGET === "web"
      ? {}
      : {
          // file:// cannot load external fonts either. Inlining every asset keeps
          // the app bundle to index.html and the files copied from public/.
          assetsInlineLimit: () => true,
        },
  fmt: {},
  lint: {
    plugins: ["react", "typescript", "oxc"],
    rules: {
      "react/rules-of-hooks": "error",
      "react/only-export-components": [
        "warn",
        {
          allowConstantExport: true,
        },
      ],
      "vite-plus/prefer-vite-plus-imports": "error",
    },
    options: {
      typeAware: true,
      typeCheck: true,
    },
    jsPlugins: [
      {
        name: "vite-plus",
        specifier: "vite-plus/oxlint-plugin",
      },
    ],
  },
  server: {
    allowedHosts: process.env.FREECODE_PREVIEW_HOST
      ? [process.env.FREECODE_PREVIEW_HOST]
      : [],
  },
  // The app build must also run from file:// (Android WebView, Electron), where
  // Chromium blocks ES modules, external CSS and external fonts. The site build
  // (TIDY_TARGET=web) keeps normal module output because it is served over https.
  plugins: lazyPlugins(() =>
    process.env.TIDY_TARGET === "web" ? [react()] : [react(), classicScriptForFileProtocol()],
  ),
});
