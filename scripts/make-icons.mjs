// Rasterises the logo SVG into every icon the project ships.
// Chromium is used because no SVG rasteriser (rsvg, ImageMagick, Inkscape) is installed.
// Run from the project root:  node scripts/make-icons.mjs
import { chromium } from "/opt/freecode-tools/node_modules/playwright/index.mjs";
import { readFileSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { dirname } from "node:path";
import { makeOpaque } from "./png-opaque.mjs";

const ROOT = process.cwd();
const browser = await chromium.launch({
  executablePath: "/usr/lib/chromium/chromium-headless-shell",
});

const round = readFileSync(`${ROOT}/public/logo.svg`, "utf8");
const square = readFileSync(`${ROOT}/public/logo-maskable.svg`, "utf8");

async function render(svg, size, out) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  const html = `<!doctype html><html><body style="margin:0;background:transparent">
    <div style="width:${size}px;height:${size}px">${svg.replace(
      "<svg ",
      `<svg width="${size}" height="${size}" `,
    )}</div></body></html>`;
  await page.setContent(html, { waitUntil: "load" });
  mkdirSync(dirname(`${ROOT}/${out}`), { recursive: true });
  await page.locator("svg").first().screenshot({
    path: `${ROOT}/${out}`,
    omitBackground: true,
  });
  await page.close();
  console.log("wrote", out, `${size}×${size}`);
}

const targets = [
  // browser tab
  [round, 32, "public/icons/favicon-32.png"],
  [round, 180, "public/icons/apple-touch-icon.png"],
  [round, 192, "public/icons/icon-192.png"],
  [round, 512, "public/icons/icon-512.png"],
  [square, 512, "public/icons/maskable-512.png"],
  [round, 1024, "public/icons/icon-1024.png"],
  // Apple app icon (Xcode expects one 1024 png, opaque)
  [round, 1024, "apps/apple/Tidy/Assets.xcassets/AppIcon.appiconset/icon-1024.png"],
  [round, 192, "apps/apple/Tidy/Assets.xcassets/AppIcon.appiconset/icon-192.png"],
  // Android launcher
  [round, 192, "apps/android/res/mipmap-xxxhdpi/ic_launcher.png"],
  // Desktop window/dock icon
  [round, 512, "apps/desktop/icon.png"],
];

for (const [svg, size, out] of targets) await render(svg, size, out);

// Apple and Android reject transparent app icons: flatten those sets to the tile colour.
const TILE = [19, 74, 68];
const opaque = [
  "apps/apple/Tidy/Assets.xcassets/AppIcon.appiconset/icon-1024.png",
  "apps/apple/Tidy/Assets.xcassets/AppIcon.appiconset/icon-192.png",
  "apps/android/res/mipmap-xxxhdpi/ic_launcher.png",
  "public/icons/apple-touch-icon.png",
  "public/icons/maskable-512.png",
  "public/icons/icon-192.png",
  "public/icons/icon-512.png",
  "public/icons/icon-1024.png",
];
for (const file of opaque) {
  makeOpaque(`${ROOT}/${file}`, TILE);
  console.log("flattened", file);
}

// favicon.svg is the vector itself
writeFileSync(`${ROOT}/public/favicon.svg`, round);
console.log("wrote public/favicon.svg");

await browser.close();
if (!existsSync(`${ROOT}/public/icons/icon-512.png`)) process.exit(1);
