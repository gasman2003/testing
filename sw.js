const VERSION = 'etherlog-shell-v1.3.0';
const ENCYCLOPEDIA_CHUNKS = [
  './encyclopedia_ref_store/chunks/preop-optimization.json',
  './encyclopedia_ref_store/chunks/equipment-physics-monitoring.json',
  './encyclopedia_ref_store/chunks/pharmacology-comprehensive.json',
  './encyclopedia_ref_store/chunks/airway-management.json',
  './encyclopedia_ref_store/chunks/regional-neuraxial.json',
  './encyclopedia_ref_store/chunks/pocus-perioperative.json',
  './encyclopedia_ref_store/chunks/general-ortho-uro-ent-ophtho.json',
  './encyclopedia_ref_store/chunks/obstetric-anesthesia.json',
  './encyclopedia_ref_store/chunks/pediatric-neonatal.json',
  './encyclopedia_ref_store/chunks/cardiothoracic-vascular.json',
  './encyclopedia_ref_store/chunks/neuroanesthesia-trauma-burns.json',
  './encyclopedia_ref_store/chunks/nora-ambulatory.json',
  './encyclopedia_ref_store/chunks/sicu-critical-care.json',
  './encyclopedia_ref_store/chunks/acute-chronic-pain-crisis.json'
];
const SHELL = [
  './',
  './index.html',
  './styles.css',
  './clinical-tools.css',
  './app.js',
  './clinical-tools.js',
  './companion_session_store/index.js',
  './companion.js',
  './vendor/qrcode-generator.js',
  './vendor/xlsx.full.min.js',
  './vendor/minisearch.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './encyclopedia_ref_store/manifest.json',
  './encyclopedia_ref_store/search-index.json',
  ...ENCYCLOPEDIA_CHUNKS,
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
