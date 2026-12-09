const CACHE_NAME = 'kaigopass-pwa-v6';
const CORE_ASSETS = [
  './',
  './index.html',
  './admin.html',
  './manifest.json',
  './admin-manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './assets/hero-banner.webp',
  './assets/social-cover.webp',
  './fonts/myanmarkhyay.woff2',
  './fonts/myanmarsanpya.woff2',
  './fonts/padauk-regular.woff2',
  './fonts/padauk-medium.woff2',
  './fonts/padauk-bold.woff2',
  './data/question-bank-full.json',
  './audio/bgm/tracks.json',
  './audio/voices/greet_morning.mp3',
  './audio/voices/greet_afternoon.mp3',
  './audio/voices/greet_evening.mp3',
  './audio/voices/greet_night.mp3'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Never intercept HTTP Range requests (206 Partial Content):
  // iOS Safari & Chrome HTML5 <audio> streaming/looping breaks if SW serves a cached 200 OK
  // or interferes with partial byte-range requests.
  if (req.headers.has('range')) return;

  // Network-first for live API calls
  if (url.hostname.includes('workers.dev')) {
    event.respondWith(
      fetch(req).catch(() => new Response(JSON.stringify({ ok: false, offline: true }), {
        headers: { 'Content-Type': 'application/json' }
      }))
    );
    return;
  }

  // On-demand cache-first for full (non-Range) BGM MP3 requests so large tracks cache once
  // on first play without re-downloading ~2.8MB in the background on every loop/switch.
  if (url.pathname.includes('/audio/bgm/') && url.pathname.endsWith('.mp3')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((networkRes) => {
          if (networkRes && networkRes.status === 200 && networkRes.type === 'basic') {
            const clone = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
          }
          return networkRes;
        }).catch(() => new Response('', { status: 503, statusText: 'Offline' }));
      })
    );
    return;
  }

  // Stale-while-revalidate for app bundle, fonts, tracks.json, voices, and offline exam bank
  event.respondWith(
    caches.match(req).then((cached) => {
      const fetchPromise = fetch(req).then((networkRes) => {
        if (networkRes && networkRes.status === 200 && networkRes.type === 'basic') {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return networkRes;
      }).catch(() => cached || new Response('', { status: 503, statusText: 'Offline' }));
      return cached || fetchPromise;
    })
  );
});
