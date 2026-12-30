/**
 * Service Worker untuk Poin BQN PWA
 * - Cache-first untuk aset statis (HTML, CSS, JS, icons)
 * - Network-only untuk API GAS (jangan pernah cache token!)
 * - Cache CDN (Chart.js, Material Symbols, fonts) saat pertama kali diakses
 */
const CACHE_NAME = 'poin-bqn-v1';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/api.js',
  './js/app.js',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', function(event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function(cache) { return cache.addAll(STATIC_ASSETS); })
      .then(function() { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys.filter(function(k) { return k !== CACHE_NAME; })
            .map(function(k) { return caches.delete(k); })
      );
    }).then(function() { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(event) {
  var url = new URL(event.request.url);

  // 1. Jangan pernah cache API GAS (network-only)
  if (url.hostname.indexOf('script.google.com') !== -1 ||
      url.hostname.indexOf('googleusercontent.com') !== -1) {
    return; // biarkan browser handle langsung
  }

  // 2. Hanya handle GET
  if (event.request.method !== 'GET') return;

  // 3. Cache-first untuk asset statis
  event.respondWith(
    caches.match(event.request).then(function(cached) {
      if (cached) return cached;
      return fetch(event.request).then(function(response) {
        // Cache respons CDN (Chart.js, fonts, dll)
        if (response.ok &&
            (url.hostname.indexOf('cdn.') !== -1 ||
             url.hostname.indexOf('fonts.') !== -1 ||
             url.hostname.indexOf('fonts.googleapis') !== -1 ||
             url.hostname.indexOf('fonts.gstatic') !== -1)) {
          var clone = response.clone();
          caches.open(CACHE_NAME).then(function(cache) { cache.put(event.request, clone); });
        }
        return response;
      }).catch(function() {
        // Fallback ke index.html jika offline
        return caches.match('./index.html');
      });
    })
  );
});