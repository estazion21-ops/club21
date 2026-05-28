const VERSION = "v3";
const PAGE_CACHE = `typica-pos-pages-${VERSION}`;
const ASSET_CACHE = `typica-pos-assets-${VERSION}`;
const APP_SHELL = [
  "/",
  "/dashboard",
  "/pos",
  "/products",
  "/cash",
  "/purchases",
  "/expenses",
  "/history",
  "/reports",
  "/users",
  "/settings",
  "/manifest.webmanifest"
];

const SAME_ORIGIN = self.location.origin;

const isCacheableResponse = (response) => Boolean(response && response.ok && response.type !== "error");

const isStaticAsset = (url) =>
  url.origin === SAME_ORIGIN &&
  (url.pathname.startsWith("/_next/static/") ||
    /\.(?:js|css|png|jpg|jpeg|svg|webp|gif|ico|woff2?)$/i.test(url.pathname) ||
    url.pathname === "/manifest.webmanifest");

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(PAGE_CACHE).then(async (cache) => {
      try {
        await cache.addAll(APP_SHELL.map((path) => new Request(path, { cache: "reload" })));
      } catch {
        // App shell caching is best-effort during install.
      }
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== PAGE_CACHE && key !== ASSET_CACHE) {
            return caches.delete(key);
          }
          return Promise.resolve();
        })
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== SAME_ORIGIN || url.pathname === "/sw.js") {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          if (isCacheableResponse(response)) {
            const cache = await caches.open(PAGE_CACHE);
            await cache.put(request, response.clone());
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          return cached || caches.match("/") || Response.error();
        })
    );
    return;
  }

  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then(async (cached) => {
        const networkFetch = fetch(request)
          .then(async (response) => {
            if (isCacheableResponse(response)) {
              const cache = await caches.open(ASSET_CACHE);
              await cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => cached || Response.error());

        return cached || networkFetch;
      })
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then(async (response) => {
        if (isCacheableResponse(response)) {
          const cache = await caches.open(ASSET_CACHE);
          await cache.put(request, response.clone());
        }
        return response;
      })
      .catch(async () => (await caches.match(request)) || Response.error())
  );
});
