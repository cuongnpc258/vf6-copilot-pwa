const CACHE_NAME = 'vf6-copilot-v6.4.0';
const MEDIAPIPE_CACHE = 'vf6-mediapipe-v1';

const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './css/v5.css',
  './css/v6.css',
  './css/v6_1.css',
  './css/v6_2.css',
  './css/v6_3.css',
  './css/v6_4.css',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './js/core.js',
  './js/tracker.js',
  './js/sync.js',
  './js/mochi.js',
  './js/attention.js',
  './js/chill.js',
  './js/upgrade.js',
  './js/v4.js',
  './js/v5.js',
  './js/v6.js',
  './js/v6_1.js',
  './js/v6_2.js',
  './js/v6_3.js',
  './js/v6_4.js',
  './data/offline-pack.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        STATIC_ASSETS.map((url) =>
          cache.add(url).catch((err) => {
            console.warn('[SW] Không thể cache tệp:', url, err);
          })
        )
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((name) => {
          if (name !== CACHE_NAME && name !== MEDIAPIPE_CACHE) {
            return caches.delete(name);
          }
          return null;
        })
      );
    }).then(() => self.clients.claim())
  );
});

function isMediaPipeAsset(url) {
  return (
    url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('@mediapipe/tasks-vision')
  ) || (
    url.hostname === 'storage.googleapis.com' && url.pathname.includes('mediapipe-models/face_landmarker')
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Không cache API Google Apps Script
  if (url.hostname.includes('script.google.com') || url.hostname.includes('script.googleusercontent.com')) {
    return;
  }

  // Cache-first cho MediaPipe WASM + FaceLandmarker model để chạy offline lần sau
  if (isMediaPipeAsset(url)) {
    event.respondWith(
      caches.open(MEDIAPIPE_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request).then((resp) => {
            if (resp && resp.ok) {
              cache.put(request, resp.clone());
            }
            return resp;
          });
        })
      )
    );
    return;
  }

  // Chỉ cache tài nguyên cùng origin
  if (url.origin !== self.location.origin) return;

  // Network-first nhẹ cho HTML/JSON để dễ nhận bản cập nhật, cache-first cho static còn lại
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((resp) => {
        if (resp && resp.ok) {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return resp;
      }).catch(() => {
        if (request.mode === 'navigate') {
          return caches.match('./index.html');
        }
        return new Response('Offline', { status: 503, statusText: 'Offline' });
      });
    })
  );
});
