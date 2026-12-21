const CACHE = 'mushaf-v3';
const CORE = [
  './',
  'index.html',
  'assets/style.css',
  'assets/util.js',
  'assets/player.js',
  'assets/views.js',
  'assets/views2.js',
  'assets/app.js',
  'assets/icon.svg',
  'fonts/scheherazade.woff2',
  'data/surahs.json',
  'data/quran.json',
  'data/reciters.json',
  'data/adhkar.json'
];

// الملفات الكبيرة الثابتة (تفسير/توقيتات) تُخزَّن عند أول طلب وتبقى.
// أما ملفات التطبيق نفسها فتُجلب من الشبكة أولًا حتى يصل أي تحديث للمستخدم،
// ومع غياب الشبكة تُخدم من الكاش.
const IMMUTABLE = /\/data\/(tafsir|timings)\//;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  const DATAJSON = /\/data\/[^/]+\.json$/;
  if (DATAJSON.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then(hit => {
        const net = fetch(req).then(res => {
          if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {}); }
          return res;
        }).catch(() => hit);
        return hit || net;
      })
    );
    return;
  }

  if (IMMUTABLE.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        return res;
      }).catch(() => hit))
    );
    return;
  }

  e.respondWith(
    fetch(req).then(res => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match(req).then(hit => hit || caches.match('index.html')))
  );
});
