const CACHE_NAME = 'meditrack-v4';
const ASSETS = ['./','./index.html','./styles.css','./app.js','./manifest.json','./icon.svg'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('meditrack-') && key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  // Versioned app shell stays coherent offline; a new worker installs the next version.
  if (request.mode === 'navigate') {
    event.respondWith(caches.open(CACHE_NAME).then(cache => cache.match('./index.html')).then(response => response || fetch(request)));
    return;
  }
  event.respondWith(caches.open(CACHE_NAME).then(cache => cache.match(request)).then(response => response || fetch(request)));
});
