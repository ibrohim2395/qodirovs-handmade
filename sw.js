// Qodirov's Handmade - Minimal PWA Service Worker
const CACHE_NAME = "qodirovs-cache-v1";
const STATIC_ASSETS = [
  "/",
  "/index.html",
  "/manifest.json",
  "/css/style.css",
  "/img/logo.webp",
  "/img/favicon.png",
  "/img/icon-192.png",
  "/img/icon-512.png"
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch(() => {});
    })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // 1. Hech qachon POST yoki boshqa non-GET so'rovlarga aralashmaslik
  if (event.request.method !== "GET") {
    return;
  }

  // 2. API, statistika va tashqi servis so'rovlarini aslo keshlamaslik (Network only)
  if (
    url.hostname.includes("localhost") ||
    url.hostname.includes("127.0.0.1") ||
    url.pathname.startsWith("/api/") ||
    url.hostname.includes("github") ||
    url.hostname.includes("yandex") ||
    url.hostname.includes("clarity") ||
    url.hostname.includes("bing") ||
    url.hostname.includes("telegram")
  ) {
    return;
  }

  // 3. Network-First strategiyasi: doim yangi versiyani olish, internet bo'lmasa keshdan berish
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (
          networkResponse &&
          networkResponse.status === 200 &&
          (url.origin === self.location.origin) &&
          !url.pathname.endsWith("products.js") // Mahsulotlar doim yangi kelsin
        ) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache).catch(() => {});
          });
        }
        return networkResponse;
      })
      .catch(() => {
        return caches.match(event.request).then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse;
          }
          if (event.request.headers.get("accept")?.includes("text/html")) {
            return caches.match("/index.html");
          }
        });
      })
  );
});
