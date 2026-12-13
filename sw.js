const CACHE_NAME = 'polymath-os-v3.5-mobile';

const PRECACHE_URLS = [
  './',
  './index.html',
  './css/styles.css',
  './manifest.webmanifest',
  './engine_manifest.json',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-192.svg',
  './icons/icon-512.svg',
  './js/main.js',
  './js/core/charts.js',
  './js/core/math.js',
  './js/core/patchValidator.js',
  './js/core/sanitize.js',
  './js/core/store.js',
  './js/engines/bayesDojo.js',
  './js/engines/bibleReader.js',
  './js/engines/dashboard.js',
  './js/engines/evolution.js',
  './js/engines/fermiLab.js',
  './js/engines/memoryFeynman.js',
  './js/engines/mentalModels.js',
  './data/bayes.json',
  './data/benchmark.json',
  './data/bible.json',
  './data/cases.json',
  './data/citations.json',
  './data/fermi.json',
  './data/feynman.json',
  './data/models.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) {
        fetch(req)
          .then((fresh) => {
            if (fresh && fresh.ok) {
              caches.open(CACHE_NAME).then((cache) => cache.put(req, fresh.clone()));
            }
          })
          .catch(() => {});
        return cached;
      }
      return fetch(req).then((fresh) => {
        if (fresh && fresh.ok) {
          caches.open(CACHE_NAME).then((cache) => cache.put(req, fresh.clone()));
        }
        return fresh;
      });
    })
  );
});
