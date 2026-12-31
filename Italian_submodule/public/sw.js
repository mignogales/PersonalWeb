const CACHE_NAME = "italian-verb-sprint-v13";

const sharedAssets = [
  "/css/app-theme.css?v=20260930",
  "/css/project-scenes.css?v=20261230",
  "/css/project-sky.css?v=20261231-motion",
  "/js/project-sky.js?v=20261231",
  "/assets/apps/stars.svg",
  "/assets/research/misc/cloud1.png",
  "/assets/research/misc/cloud2.png",
  "/assets/research/misc/cloud3.png",
  "/css/verb-sprint.css?v=20261230-signup",
  "/js/app-theme.js?v=20261230",
  "/assets/fonts/VT323-Regular.ttf",
  "/assets/apps/italian-day.png",
  "/assets/apps/italian-night.png",
];

self.addEventListener("install", (event) => {
  const scope = new URL(self.registration.scope);
  const appShell = ["./", "index.html", "manifest.webmanifest", ...sharedAssets]
    .map(path => new URL(path, scope).href);
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(appShell)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("italian-verb-sprint-") && key !== CACHE_NAME).map((key) => caches.delete(key)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const scope = new URL(self.registration.scope);
  const url = new URL(event.request.url);
  // API responses and external resources must never enter the app-shell cache.
  const themeAsset = sharedAssets.includes(url.pathname + url.search);
  if (url.origin !== scope.origin || (!url.pathname.startsWith(scope.pathname) && !themeAsset) || url.pathname.includes("/api/")) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached && event.request.mode !== "navigate") return cached;
      return fetch(event.request)
        .then((response) => {
          const copy = response.clone();
          if (response.ok) caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          return response;
        })
        .catch(() => cached || (event.request.mode === "navigate" ? caches.match(new URL("index.html", scope).href) : Response.error()));
    }),
  );
});
