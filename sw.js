// Number Railway offline cache. Rewritten by make_sw.py whenever files change.
const CACHE = 'number-railway-3556a18c';
const FILES = ["./", "art/bg_home.webp", "art/bg_platform.webp", "art/conductor.webp", "art/hanwa_lead.webp", "art/hanwa_mid.webp", "art/loop_lead.webp", "art/loop_mid.webp", "art/pass0.webp", "art/pass1.webp", "art/pass2.webp", "art/shinkansen_lead.webp", "art/shinkansen_mid.webp", "art/special_lead.webp", "art/special_mid.webp", "art/yamanote_lead.webp", "art/yamanote_mid.webp", "art/yamatoji_lead.webp", "art/yamatoji_mid.webp", "core.js", "fonts/baloo-2-latin-600-normal.woff2", "fonts/baloo-2-latin-800-normal.woff2", "i18n.js", "icon-180.png", "icon-192.png", "icon-512.png", "index.html", "manifest.webmanifest", "modes.js", "screens.js", "style.css", "voice/ready.js"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (e.request.mode === 'navigate' || u.pathname.endsWith('/index.html')) {
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match('./'))));
    return;
  }
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
