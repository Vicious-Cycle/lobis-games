/* Lobis Games Service Worker — Instant Cache-First Assets + Fresh App Shell */
const APP_CACHE = 'lobis-app-v5.5';
const ASSETS_CACHE = 'lobis-assets-v5';

const CORE_ASSETS = [
  './assets/cyber-city.glb?v=4.35',
  './assets/cyberpunk-hero.glb?v=4.30',
  './assets/male-base.glb?v=20261219d',
  './assets/male-mahdi.glb?v=20261219d',
  './assets/female-real.glb?v=20261219f',
  './assets/doctor-doom.glb?v=20261220d',
  './assets/anims/mixamo-run.json?v=4.29',
  './assets/anims/cyber-anims.json?v=4.41',
  './assets/zara-portrait.jpg?v=20261219e',
  './assets/missing-1.jpg',
  './assets/missing-2.jpg'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(ASSETS_CACHE).then((cache) =>
      Promise.allSettled(
        CORE_ASSETS.map((url) =>
          cache.match(url).then((hit) => (hit ? null : cache.add(url)))
        )
      )
    ).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== APP_CACHE && k !== ASSETS_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

function isHeavyStaticAsset(url) {
  const p = url.pathname.toLowerCase();
  if (p.includes('/assets/')) return true;
  if (
    url.hostname === 'cdnjs.cloudflare.com' ||
    url.hostname === 'cdn.jsdelivr.net' ||
    url.hostname === 'fonts.gstatic.com'
  ) {
    return true;
  }
  return /\.(glb|gltf|mp3|wav|ogg|jpg|jpeg|png|webp|woff2?)$/i.test(p);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  // Never intercept Range requests (e.g., streaming MP4 billboard video 206 Partial Content)
  if (req.headers.has('range')) return;

  const url = new URL(req.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (url.pathname.toLowerCase().endsWith('.mp4')) return;

  if (isHeavyStaticAsset(url)) {
    // Cache-First for heavy 3D GLB models, audio, textures, fonts & pinned Three.js CDN scripts
    event.respondWith(
      caches.open(ASSETS_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((res) => {
            if (res && (res.status === 200 || res.type === 'opaque')) {
              cache.put(req, res.clone()).catch(() => {});
            }
            return res;
          });
        })
      )
    );
    return;
  }

  // Network-First (no-store on HTML navigations) so browsers always get latest GitHub Pages updates immediately
  if (url.origin === self.location.origin) {
    const netReq = req.mode === 'navigate' ? new Request(req, { cache: 'no-store' }) : req;
    event.respondWith(
      fetch(netReq)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(APP_CACHE).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
  }
});
