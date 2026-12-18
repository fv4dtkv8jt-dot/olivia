// أوليفيا — يخلي المنظومة تفتح بدون نت، ويجيب التحديثات أول ما يكون فيه نت
const CACHE = 'olivia-app-1.1.0';
const EXT = 'olivia-ext';
const SHELL = ['./', './index.html', './styles.css?v=1.1.0', './js/core.js?v=1.1.0', './js/views.js?v=1.1.0', './js/forms.js?v=1.1.0',
  './manifest.webmanifest', './icons/logo.png', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== EXT).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('timeout')), ms))]);

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // ملفات المنظومة: من النت أول (باش التحديث يوصل)، ولو ما فيش نت من الذاكرة
    e.respondWith(withTimeout(fetch(req), 5000).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: false }).then(r => r || caches.match(req, { ignoreSearch: true })).then(r => r || caches.match('./index.html'))));
  } else if (/fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net/.test(url.host)) {
    // الخطوط والأيقونات: من الذاكرة أول
    e.respondWith(caches.open(EXT).then(c => c.match(req).then(r => r || fetch(req).then(res => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }))));
  }
});
