/* ProKick Career service worker — offline app shell */
const CACHE = "prokick-v4";
const ASSETS = [
  "./",
  "./index.html",
  "./assets/css/styles.css?v=4",
  "./assets/js/data.js?v=4",
  "./assets/js/app.js?v=4",
  "./assets/img/hero-stadium.jpg",
  "./assets/img/teams/fc-chicken-wings.svg",
  "./assets/img/teams/dragonwolves-fc.svg",
  "./assets/img/teams/bears-fc.svg",
  "./assets/img/teams/apex-united.svg",
  "./assets/img/teams/velocity-rovers.svg",
  "./assets/img/teams/ironclad-fc.svg",
  "./assets/img/teams/harbor-city.svg",
  "./assets/img/teams/royal-athletic.svg",
  "./assets/img/teams/metro-united.svg",
  "./assets/img/teams/northbridge-fc.svg",
  "./assets/img/teams/kingsport-town.svg",
  "./assets/img/teams/summit-rovers.svg",
  "./assets/img/teams/the-argens.svg",
  "./assets/img/teams/vanguard-fc.svg",
  "./assets/img/teams/blackwood-rangers.svg",
  "./assets/img/teams/golden-bay.svg",
  "./assets/img/teams/coastline-united.svg",
  "./assets/img/teams/redstone-city.svg",
  "./manifest.webmanifest",
  "./icons/favicon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  // Navigations: network first, fall back to the cached shell offline.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put("./index.html", copy));
          return response;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  // Static assets: cache first, refresh in the background.
  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
