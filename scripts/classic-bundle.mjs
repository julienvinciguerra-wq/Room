// Makes a Vite build runnable from file://, which is where the Android WebView
// and Electron load it from. Chromium gives file:// pages an opaque origin, so
// <script type="module">, external stylesheets and external fonts are blocked.
//
// This plugin rewrites the emitted index.html after the bundle is written:
//   - every <script type="module" src> becomes one inline classic script
//   - every <link rel="stylesheet"> becomes an inline <style>
//   - every asset URL inside the CSS (the woff2 fonts) becomes a data: URI
//
// Kept in scripts/ on purpose: Vite's own SSR/dynamic-import machinery must not
// be re-implemented here. The app is a single self-contained bundle, so one
// inline classic script is enough; if that stops being true this throws instead
// of silently shipping a white screen.

import { readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { basename, dirname, join } from "node:path";

const MIME = {
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
};

function mimeFor(file) {
  return MIME[file.slice(file.lastIndexOf(".")).toLowerCase()] ?? "application/octet-stream";
}

/** data: URI for a file referenced by the CSS, resolved relative to it. */
function inlineAsset(ref, cssDir) {
  if (ref.startsWith("data:") || ref.startsWith("http") || ref.startsWith("//")) return ref;
  const clean = ref.split(/[?#]/)[0];
  const file = join(cssDir, clean.replace(/^\.?\//, ""));
  if (!existsSync(file)) {
    throw new Error(`[classic-bundle] CSS references a missing file: ${ref}`);
  }
  return `data:${mimeFor(file)};base64,${readFileSync(file).toString("base64")}`;
}

/** Turn url(...) references into data: URIs, leaving data: and remote URLs alone. */
function inlineCssUrls(css, cssDir) {
  return css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (whole, quote, ref) => {
    void quote;
    const value = inlineAsset(ref.trim(), cssDir);
    return value === ref ? whole : `url("${value}")`;
  });
}

/** Guard: the classic script cannot contain ESM syntax anymore. */
function assertClassic(code, label) {
  const patterns = [
    [/^\s*import\s+[^(]/m, "static import"],
    [/^\s*export\s+[\w{*]/m, "export"],
    [/\bimport\s*\(/, "dynamic import()"],
    [/\bimport\.meta\b/, "import.meta"],
  ];
  for (const [re, name] of patterns) {
    if (re.test(code)) {
      throw new Error(
        `[classic-bundle] ${label} still contains ${name}; it cannot run as a classic script from file://`,
      );
    }
  }
}

export function classicScriptForFileProtocol() {
  let outDir = "";

  return {
    name: "tidy:classic-script-for-file-protocol",
    apply: "build",
    // After Vite wrote the files: the HTML and CSS on disk are the real output.
    enforce: "post",
    configResolved(config) {
      outDir = config.build?.outDir
        ? join(config.root, config.build.outDir)
        : join(config.root, "dist");
    },
    closeBundle() {
      const htmlPath = join(outDir, "index.html");
      if (!existsSync(htmlPath)) return;

      let html = readFileSync(htmlPath, "utf8");
      const cssFiles = [];

      // 1. Inline the stylesheets and drop the tags.
      html = html.replace(
        /[ \t]*<link[^>]*rel=["']stylesheet["'][^>]*>[ \t]*\r?\n?/gi,
        (tag) => {
          const href = tag.match(/href=["']([^"']+)["']/i)?.[1];
          if (href) cssFiles.push(href);
          return "";
        },
      );

      // 2. Everything that is not the app script becomes one inline <style>.
      const css = cssFiles
        .map((href) => inlineCssUrls(readFileSync(join(outDir, href.replace(/^\.?\//, "")), "utf8"), dirname(join(outDir, href.replace(/^\.?\//, "")))))
        .join("\n");
      if (css) {
        html = html.replace("</head>", `  <style>\n${css}\n</style>\n  </head>`);
      }

      // 3. Replace the module script with one inline classic script.
      const moduleRe = /[ \t]*<script[^>]*type=["']module["'][^>]*>[ \t]*<\/script>[ \t]*\r?\n?/gi;
      const inlineModuleRe = /[ \t]*<script[^>]*type=["']module["'][^>]*>([\s\S]*?)<\/script>[ \t]*\r?\n?/gi;
      const tags = [...html.matchAll(moduleRe)];
      if (tags.length !== 1) {
        throw new Error(
          `[classic-bundle] expected exactly one module script, found ${tags.length}. ` +
            "A classic script cannot lazy-load chunks from file://.",
        );
      }
      const src = tags[0][0].match(/src=["']([^"']+)["']/i)?.[1];
      let code;
      if (!src) {
        const inline = html.match(inlineModuleRe);
        if (!inline) throw new Error("[classic-bundle] module script has no src and no body");
        code = inline[1];
        html = html.replace(inlineModuleRe, "");
      } else {
        code = readFileSync(join(outDir, src.replace(/^\.?\//, "")), "utf8");
        html = html.replace(moduleRe, "");
      }
      assertClassic(code, src || "inline module script");

      // A deferred module used to run after the DOM was parsed. A classic script
      // does not defer, so it must sit right before </body> or createRoot finds
      // no #root (React error #299: target container is not a DOM element).
      const scriptTag = `<script>\n${code}\n</script>\n`;
      html = html.includes("</body>")
        ? html.replace("</body>", () => `  ${scriptTag}</body>`)
        : html + scriptTag;

      // 4. Prove the result has no remaining external dependency.
      if (/type=["']module["']/i.test(html)) {
        throw new Error("[classic-bundle] index.html still asks for a module script");
      }
      if (/<link[^>]*rel=["']stylesheet["']/i.test(html)) {
        throw new Error("[classic-bundle] index.html still links an external stylesheet");
      }

      // A web app manifest is fetched by the browser even from file://, where it
      // is blocked (opaque origin) and can never be installed anyway. Drop the
      // link from the app bundle so the shell opens without console errors.
      html = html.replace(/[ \t]*<link[^>]*rel=["']manifest["'][^>]*>[ \t]*\r?\n?/gi, "");

      writeFileSync(htmlPath, html);

      // 5. The CSS/JS files are now embedded; they are dead weight in the bundle
      // that ships inside the APK, so remove them instead of leaving empty files.
      const embedded = new Set(
        [...cssFiles, ...(src ? [src] : [])].map((p) => p.replace(/^\.?\//, "")),
      );
      for (const rel of embedded) {
        const file = join(outDir, rel);
        if (existsSync(file) && !html.includes(rel)) rmSync(file, { force: true });
      }

      console.log(
        `[classic-bundle] inlined ${cssFiles.length} stylesheet(s): ` +
          "one classic script, self-contained for file://",
      );
    },
  };
}
