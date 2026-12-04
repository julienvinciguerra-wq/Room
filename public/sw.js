/* Tidy service worker.
 * Install: cache the shell plus the exact JS/CSS hashes referenced by index.html.
 * Navigations: network first, fall back to the cached shell so the app opens offline.
 * Dev module URLs: network only (never cache HMR modules).
 * Built assets and icons: stale-while-revalidate.
 */
const VERSION = "tidy-v3";
const SHELL = `${VERSION}-shell`;
const ASSETS = `${VERSION}-assets`;
const PRECACHE = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/favicon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

/** Pull <script src> and <link href> targets out of the built HTML and cache them. */
async function precacheBuildAssets() {
  try {
    const response = await fetch("/index.html", { cache: "reload" });
    if (!response.ok) return;
    const html = await response.text();
    const urls = new Set();
    for (const match of html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)) {
      urls.add(match[1]);
    }
    if (urls.size === 0) return;
    const cache = await caches.open(ASSETS);
    await cache.addAll([...urls]).catch(() => undefined);
  } catch {
    /* offline install is best-effort */
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL);
      await cache.addAll(PRECACHE).catch(() => undefined);
      await precacheBuildAssets();
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "skip-waiting") self.skipWaiting();
});

function isDevModule(url) {
  return (
    url.pathname.startsWith("/src/") ||
    url.pathname.startsWith("/@vite") ||
    url.pathname.startsWith("/@fs") ||
    url.pathname.startsWith("/node_modules/") ||
    url.searchParams.has("t") ||
    url.searchParams.has("import")
  );
}

async function networkFirstShell(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(SHELL);
      await cache.put("/index.html", response.clone());
    }
    return response;
  } catch {
    const cached =
      (await caches.match("/index.html")) ??
      (await caches.match("/")) ??
      (await caches.match(request));
    return (
      cached ??
      new Response(
        "<!doctype html><meta charset=utf-8><title>Tidy is offline</title><h1>Tidy is offline</h1><p>Reconnect once, then it will open offline again.</p>",
        { status: 503, headers: { "content-type": "text/html; charset=utf-8" } },
      )
    );
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isDevModule(url)) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirstShell(request));
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(ASSETS);
      const cached = await caches.match(request);
      const network = fetch(request)
        .then(async (response) => {
          if (response.ok) await cache.put(request, response.clone()).catch(() => undefined);
          return response;
        })
        .catch(() => cached);
      return cached ?? network;
    })(),
  );
});
