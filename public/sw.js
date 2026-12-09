const CACHE = "c0-68bf6da7099f";
const FILES = [
  "/",
  "/llms.txt",
  "/rss.xml",
  "/spikes.json",
  "/manifest.webmanifest",
  "/fonts/ObelMono-VF.woff2",
  "/brand/mark.svg",
  "/brand/mark-dark.svg",
  "/brand/favicon.svg",
  "/brand/png/icon-192.png"
];
self.addEventListener("install", (event) => event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (event) => event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(event.request).then((response) => { const copy = response.clone(); caches.open(CACHE).then((cache) => cache.put(event.request, copy)); return response; }).catch(() => caches.match(event.request).then((hit) => hit ?? caches.match("/"))));
});
