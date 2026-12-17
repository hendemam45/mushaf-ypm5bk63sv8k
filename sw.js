const CACHE = 'mushaf-v1';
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

  // ملفات التفسير والتوقيتات: تُخزَّن عند أول فتح ثم تعمل دون إنترنت
  const isData = url.pathname.includes('/data/');
  if (isData) {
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
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok && url.origin === location.origin) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match('index.html')))
  );
});
