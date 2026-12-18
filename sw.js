/* مولّد من build.mjs. النسخة: 3e35353b539083e8-mxt0497f */
const VER = '3e35353b539083e8-mxt0497f';
const CORE = 'zmp-core-' + VER;
const RUNTIME = 'zmp-runtime';
const SHELL = ['./', 'index.html', 'offline.html', 'search.html', 'search-index.json', 'courses/index.html', 'exams/index.html', 'years/first.html', 'years/second.html', 'years/third.html', 'years/fourth.html', 'videos/index.html', 'favorites.html', 'assets/css/style.css?v=3e35353b', 'assets/js/site.js?v=539083e8', 'assets/css/fonts.css', 'assets/fonts/cairo-400-arabic.woff2', 'assets/fonts/cairo-700-arabic.woff2', 'assets/fonts/cairo-400-latin.woff2', 'assets/fonts/cairo-700-latin.woff2', 'assets/img/badge.png', 'assets/icons/icon-192.png', 'assets/icons/icon-maskable-192.png', 'assets/icons/icon-maskable-512.png', 'assets/icons/apple-touch-icon.png', 'manifest.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CORE).then((c) => Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => null)))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('zmp-core-') && k !== CORE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});

const networkFirst = async (req, store) => {
  try {
    const res = await fetch(req);
    if (res && res.ok) { const c = await caches.open(store); c.put(req, res.clone()); }
    return res;
  } catch (err) {
    const hit = await caches.match(req, { ignoreSearch: false }) || await caches.match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw err;
  }
};

const cacheFirst = async (req) => {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res && res.ok) {
    // الملفات الكبيرة (PDF) مش بنخزنها في الكاش عشان ما ناكلش مساحة الجهاز
    const len = parseInt(res.headers.get('content-length') || '0', 10);
    if (!len || len < 20 * 1024 * 1024) { const c = await caches.open(RUNTIME); c.put(req, res.clone()); }
  }
  return res;
};

// الصوت: بيتخزن كامل مرة واحدة، وبعدها بيتقدّم بطلبات Range (206) من الكاش، فبيشتغل أوفلاين وعلى iOS
const audioResp = async (req) => {
  const cache = await caches.open(RUNTIME);
  let hit = await cache.match(req.url);
  if (!hit) {
    try {
      const res = await fetch(req.url);
      if (!res || !res.ok) return res;
      await cache.put(req.url, res.clone());
      hit = res;
    } catch (err) { return Response.error(); }
  }
  const range = req.headers.get('range');
  if (!range) return hit;
  const buf = await hit.arrayBuffer();
  const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  let s = m[1] ? parseInt(m[1], 10) : 0;
  let en = m[2] ? parseInt(m[2], 10) : buf.byteLength - 1;
  if (!m[1] && m[2]) { s = Math.max(0, buf.byteLength - parseInt(m[2], 10)); en = buf.byteLength - 1; }
  en = Math.min(en, buf.byteLength - 1);
  if (s > en) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + buf.byteLength } });
  return new Response(buf.slice(s, en + 1), { status: 206, headers: { 'Content-Type': hit.headers.get('Content-Type') || 'audio/ogg', 'Content-Range': 'bytes ' + s + '-' + en + '/' + buf.byteLength, 'Content-Length': String(en - s + 1), 'Accept-Ranges': 'bytes' } });
};

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.includes('/assets/audio/')) { e.respondWith(audioResp(req)); return; }
  const isHTML = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  if (isHTML) {
    e.respondWith(networkFirst(req, RUNTIME).catch(async () => {
      const hit = await caches.match(req, { ignoreSearch: true });
      if (hit) return hit;
      // صفحة الأوفلاين بتتحوّل لمسارها في الجذر عشان مسارات الـCSS والخطوط النسبية تشتغل صح
      if (await caches.match('offline.html')) return Response.redirect(new URL('offline.html', self.registration.scope).href, 302);
      return caches.match('index.html');
    }));
  } else if (url.pathname.endsWith('.json')) {
    e.respondWith(networkFirst(req, RUNTIME));
  } else {
    e.respondWith(cacheFirst(req));
  }
});
