// Service Worker untuk mode offline Sistem Upgrade Diri
// PENTING: Nama cache WAJIB diganti pada setiap versi atau tahap baru agar pembaruan kode tidak tertahan cache lama.
const CACHE_NAME = 'sud-v3-2';

const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './assets/icons/favicon.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-192.png',
  './assets/icons/icon-maskable-512.png',
  './js/core/date.js',
  './js/core/icons.js',
  './js/core/storage.js',
  './js/core/exp.js',
  './js/core/sound.js',
  './js/core/reminders.js',
  './js/core/achievements.js',
  './js/core/backup.js',
  './js/core/points.js',
  './js/core/ui.js',
  './js/pages/onboarding.js',
  './js/pages/home.js',
  './js/pages/missions.js',
  './js/pages/targets.js',
  './js/pages/miniMissions.js',
  './js/pages/calendar.js',
  './js/pages/shop.js',
  './js/pages/wallet.js',
  './js/pages/profile.js',
  './js/pages/achievements.js',
  './js/pages/stats.js',
  './js/pages/settings.js',
  './js/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Strategi network-first untuk file milik aplikasi:
// ambil versi terbaru jika internet tersedia dan perbarui cache, gunakan cache jika offline.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.ok) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return networkResponse;
      })
      .catch(() => caches.match(event.request))
  );
});
