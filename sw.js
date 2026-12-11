/* ProKick Career service worker — offline app shell */
const CACHE = "prokick-v118";
const ASSETS = [
  "./",
  "./index.html",
  "./assets/css/styles.css?v=12",
  "./assets/js/data.js?v=12",
  "./assets/js/app.js?v=12",
  "./assets/vendor/three.min.js",
  "./audio/stadium-roar.mp3",
  "./audio/crowd-cheer.mp3",
  "./audio/crowd-ambience.mp3",
  "./assets/img/hero-stadium.jpg",
  "./assets/img/teams/fc-chicken-wings.svg",
  "./assets/img/teams/dragonwolves-fc.svg",
  "./assets/img/teams/argens.svg",
  "./assets/img/teams/bears-fc.svg",
  "./assets/img/teams/apex-united.svg",
  "./assets/img/teams/ironclad-fc.svg",
  "./assets/img/teams/vanguard-strikers.svg",
  "./assets/img/teams/crimson-athletic.svg",
  "./assets/img/teams/velocity-rovers.svg",
  "./assets/img/teams/titan-sporting.svg",
  "./assets/img/teams/real-sovereign.svg",
  "./assets/img/teams/phantom-xi.svg",
  "./assets/img/teams/harbor-city.svg",
  "./assets/img/teams/cookers-fc.svg",
  "./assets/img/teams/blackwood-rangers.svg",
  "./assets/img/teams/golden-bay.svg",
  "./assets/img/teams/coastline-united.svg",
  "./assets/img/teams/redstone-city.svg",
  "./assets/img/stadiums/community.svg",
  "./assets/img/stadiums/riverside.svg",
  "./assets/img/stadiums/apex.svg",
  "./assets/img/stadiums/harbor.svg",
  "./assets/img/stadiums/sunset.svg",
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
