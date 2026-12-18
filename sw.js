/* عطّار — Service Worker
   بيخلي الصفحة والـ3D والخطوط تشتغل من غير نت.
   لو غيّرت أي ملف في الموقع، زوّد رقم VERSION عشان المتصفح ينزّل النسخة الجديدة. */
const VERSION = 'attar-v3';
const SHELL = './';
const FALLBACK = 'offline.html';

const CORE = [
  './',
  'index.html',
  'offline.html',
  'style.css',
  'design.css',
  'fonts.css',
  'app.js',
  'pwa.js',
  'three169.js',
  'manifest.webmanifest',
  'icon-32.png',
  'icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-192.png',
  'icons/maskable-512.png',
  'fonts/ReemKufi-arabic.woff2',
  'fonts/Amiri-arabic-400.woff2',
  'fonts/Amiri-arabic-700.woff2',
  'fonts/Amiri-latin-400.woff2',
  'fonts/Amiri-latin-700.woff2',
  'fonts/IBMPlexSansArabic-arabic-300.woff2',
  'fonts/IBMPlexSansArabic-arabic-400.woff2',
  'fonts/IBMPlexSansArabic-arabic-500.woff2',
  'fonts/IBMPlexSansArabic-arabic-600.woff2',
  'fonts/IBMPlexSansArabic-arabic-700.woff2',
  'fonts/IBMPlexSansArabic-latin-300.woff2',
  'fonts/IBMPlexSansArabic-latin-400.woff2',
  'fonts/IBMPlexSansArabic-latin-500.woff2',
  'fonts/IBMPlexSansArabic-latin-600.woff2',
  'fonts/IBMPlexSansArabic-latin-700.woff2'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      // ملف واحد ناقص ميكسرش التثبيت — بنكمّل الباقي
      await Promise.all(
        CORE.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => {})
        )
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
      if (self.registration.navigationPreload) {
        await self.registration.navigationPreload.disable();
      }
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // فتح التطبيق: نحاول الشبكة الأول، ولو مفيش نت نفتح النسخة المحفوظة
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request);
          if (fresh && fresh.ok) {
            const cache = await caches.open(VERSION);
            cache.put(SHELL, fresh.clone());
          }
          return fresh;
        } catch (err) {
          const cache = await caches.open(VERSION);
          return (
            (await cache.match(SHELL, { ignoreSearch: true })) ||
            (await cache.match('index.html')) ||
            (await cache.match(FALLBACK)) ||
            new Response('مفيش نت دلوقتي.', {
              status: 503,
              headers: { 'Content-Type': 'text/html; charset=utf-8' }
            })
          );
        }
      })()
    );
    return;
  }

  // نفس الموقع: من الكاش فورًا وبنحدّث في الخلفية
  if (url.origin === self.location.origin) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(VERSION);
        const cached = await cache.match(request, { ignoreSearch: true });
        const network = fetch(request)
          .then((response) => {
            if (response && response.ok) cache.put(request, response.clone());
            return response;
          })
          .catch(() => null);
        if (cached) return cached;
        const fresh = await network;
        if (fresh) return fresh;
        return new Response('', { status: 504, statusText: 'Offline' });
      })()
    );
    return;
  }

  // ملفات خارجية (لو ضفنا خطوط أو صور من CDN بعدين)
  event.respondWith(
    (async () => {
      const cache = await caches.open(VERSION);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response && (response.ok || response.type === 'opaque')) {
          cache.put(request, response.clone());
        }
        return response;
      } catch (err) {
        return new Response('', { status: 504, statusText: 'Offline' });
      }
    })()
  );
});

// لما التطبيق يطلب نسخة جديدة (زرار «حدّث» لو حبينا نضيفه بعدين)
self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting();
});
