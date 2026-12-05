/* مولّد من build.mjs. النسخة: b4900368d762abee */
const VER = 'b4900368d762abee';
const CORE = 'zmp-core-' + VER;
const RUNTIME = 'zmp-runtime';
const SHELL = ['./', 'index.html', 'search.html', 'search-index.json', 'assets/css/style.css?v=b4900368', 'assets/js/site.js?v=d762abee', 'assets/css/fonts.css', 'assets/fonts/cairo-400-arabic.woff2', 'assets/fonts/cairo-700-arabic.woff2', 'assets/fonts/cairo-400-latin.woff2', 'assets/fonts/cairo-700-latin.woff2', 'assets/img/badge.png', 'assets/icons/icon-192.png', 'manifest.webmanifest'];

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
  if (res && res.ok) { const c = await caches.open(RUNTIME); c.put(req, res.clone()); }
  return res;
};

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const isHTML = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  if (isHTML) {
    e.respondWith(networkFirst(req, RUNTIME).catch(() => caches.match('index.html')));
  } else if (url.pathname.endsWith('.json')) {
    e.respondWith(networkFirst(req, RUNTIME));
  } else {
    e.respondWith(cacheFirst(req));
  }
});
