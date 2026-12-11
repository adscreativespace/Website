// Offline cache for ADS Render Stamp. Bump VERSION to push an update.
const VERSION = 'ads-stamp-202612120120';
// The page finder (OpenCV, ~10 MB) lives in its own cache, so app updates don't download it again.
const CV_CACHE = 'ads-stamp-opencv-4.10.0', CV_FILE = './opencv.js';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable.png', './supabase.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)));
  // start the big page-finder download without holding up the update
  caches.open(CV_CACHE).then(c => c.match(CV_FILE).then(hit => hit || c.add(CV_FILE))).catch(() => {}); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== CV_CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== location.origin) return;   // ADS OS (Supabase) and other sites: never stored on the phone
  if (new URL(e.request.url).pathname.endsWith('/opencv.js')) {   // fixed version: cache first, download once
    e.respondWith(caches.open(CV_CACHE).then(c => c.match(CV_FILE).then(hit => hit || fetch(e.request).then(r => { if (r.ok) c.put(CV_FILE, r.clone()); return r; })))); return; }
  // network first (so updates arrive), cache when offline
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});
