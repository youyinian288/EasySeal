/* global self, caches, Response */

const { version, paths } = /* precache config */ null;
const cachePrefix = "easy-seal-precache-";
const cacheName = cachePrefix + version;
const precachedPaths = new Set(paths);

self.addEventListener("install", (event) => {
  // Use a build-specific URL so installation cannot pick up older CDN HTML.
  const urls = paths.map((path) => `${path}?__easy_seal_build=${version}`);
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(urls)));
});

self.addEventListener("activate", (event) => {
  // Wait for old tabs to close before activating a new build, so HTML,
  // App Router payloads and lazy chunks always come from the same release.
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith(cachePrefix) && key !== cacheName)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin ||
      request.headers.has("range")) {
    return;
  }

  if (precachedPaths.has(url.pathname)) {
    // Query parameters (such as ?id=42) select browser-local data. Static
    // assets and App Router payloads are identical for every query string.
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      return await cache.match(url.pathname, { ignoreSearch: true }) ?? fetch(request);
    })());
  } else if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => new Response(
      "此页面无法离线访问，请返回首页或联网后重试。\nThis page is unavailable offline. Return to the homepage or reconnect.",
      { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } },
    )));
  }
});
