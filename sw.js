// 離線快取：預先存入全部檔案；網頁走網路優先，其餘走快取優先
const VERSION = 'alishan-railway-3d@62b72b9d5d';
const FILES = ['./', './css/base.css', './css/theme.css', './fonts/sans.woff2', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon.svg', './index.html', './js/audio.js', './js/content.js', './js/core/kit.js', './js/core/stage.js', './js/core/tour.js', './js/core/ui.js', './js/drive.js', './js/lab.js', './js/main.js', './js/mountain.js', './js/nature.js', './js/room.js', './js/shed.js', './js/station.js', './js/switchback.js', './js/vehicles.js', './manifest.webmanifest', './vendor/gsap.js', './vendor/three.js', './vendor/tone.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k.startsWith(VERSION.split('@')[0] + '@')).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(VERSION).then(c => c.put('./index.html', k)); } return r; }).catch(() => caches.match('./index.html'))); return; }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
