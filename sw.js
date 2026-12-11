const VERSION = 'etherlog-shell-v1.1.1';
const SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './vendor/qrcode-generator.js',
  './vendor/xlsx.full.min.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './pd/',
  './pd/index.html'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(SHELL)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith('etherlog-shell-') && key !== VERSION).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    if (request.mode === 'navigate') {
      try {
        const live = await fetch(request);
        if (live.ok) cache.put(request, live.clone()).catch(() => {});
        return live;
      } catch (error) {
        return (await cache.match(request)) || (await cache.match('./index.html')) || Response.error();
      }
    }
    const cached = await cache.match(request);
    if (cached) {
      fetch(request).then((live) => { if (live.ok) cache.put(request, live); }).catch(() => {});
      return cached;
    }
    try {
      const live = await fetch(request);
      if (live.ok) cache.put(request, live.clone()).catch(() => {});
      return live;
    } catch (error) {
      return Response.error();
    }
  })());
});
