/* ================================================================
   T3i ARENA · sw.js
   Service worker do PWA: rede primeiro (o app está sempre fresco),
   cache como fallback pra abrir mesmo com a rede do evento oscilando.
   O jogo em si precisa de rede (Realtime); o shell abre offline.
   ================================================================ */
"use strict";

const CACHE = "t3i-arena-v1";
const APP_FILES = ["./", "./index.html", "./style.css", "./config.js", "./script.js", "./manifest.webmanifest", "./icon.svg"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  /* CDNs e Supabase seguem direto pra rede, sem cache */
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
