const CACHE_NAME = 'kas-ti24c-shell-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  // Selalu ambil data terbaru dari jaringan agar saldo & status kas real-time
  event.respondWith(fetch(event.request));
});