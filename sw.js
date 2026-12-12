const CACHE_NAME = 'kaigopass-pwa-v21';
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
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        CORE_ASSETS.map((asset) =>
          fetch(asset, { cache: 'reload' })
            .then((res) => (res && res.ok ? cache.put(asset, res) : undefined))
            .catch(() => undefined)
        )
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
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

  // Runtime lazy cache-first for per-unit JLPT audio sprite packs (.mp3 + .json)
  // Never precached on install; any unit opened once works offline thereafter.
  if (
    url.pathname.includes('/audio/jlpt/') &&
    (url.pathname.endsWith('.mp3') || url.pathname.endsWith('.json'))
  ) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((networkRes) => {
          if (networkRes && networkRes.status === 200 && networkRes.type === 'basic') {
            const clone = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
          }
          return networkRes;
        }).catch(() =>
          url.pathname.endsWith('.json')
            ? new Response('{}', { status: 503, headers: { 'Content-Type': 'application/json' } })
            : new Response('', { status: 503, statusText: 'Offline' })
        );
      })
    );
    return;
  }

  // Runtime lazy cache-first for full (non-Range) BGM MP3s and Open-World per-town MP3 voices
  if (
    (url.pathname.includes('/audio/bgm/') || url.pathname.includes('/audio/openworld/')) &&
    url.pathname.endsWith('.mp3')
  ) {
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

  // Runtime lazy cache-first for content-hashed open-world town JS chunks
  if (
    url.pathname.includes('/assets/') &&
    /town[1-5][A-Za-z0-9_-]*\.js$/i.test(url.pathname)
  ) {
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

  // Network-first for HTML navigations so users ALWAYS receive new deploys immediately on refresh!
  const acceptHeader = req.headers.get('accept') || '';
  const isHtmlNav =
    req.mode === 'navigate' ||
    url.pathname === '/' ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('.html') ||
    acceptHeader.includes('text/html');
  if (isHtmlNav) {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((networkRes) => {
          if (networkRes && networkRes.status === 200 && networkRes.type === 'basic') {
            const clone = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
          }
          return networkRes;
        })
        .catch(() => caches.match(req).then((c) => c || caches.match('./index.html')))
    );
    return;
  }

  // Stale-while-revalidate for hashed assets, fonts, manifests, Town 0 voices, and offline exam bank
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
