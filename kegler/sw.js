/* Kegler – Service Worker. Jede Fassung liegt vollständig in ihrem eigenen Cache und wird nur im Ganzen getauscht.
   Neue Fassung: CACHE hochzählen und geänderte Dateien in einen neuen Ordner legen (v10/ → v11/), dann mischt sich nie alt und neu. */
var PRAEFIX = 'kegler-', CACHE = PRAEFIX + 'v7';
var FILES = ['./', 'index.html', 'manifest.webmanifest',
  'v10/styles.css', 'v10/kern.js', 'v10/spiele.js', 'v10/daten.js', 'v10/speicher.js', 'v10/grafik.js', 'v10/app.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/favicon-64.png'];
var ADRESSEN = FILES.map(function (f) { return new URL(f, self.location.href).href; });

self.addEventListener('install', function (e) {
  // Am Browser-Cache vorbei laden. Fehlt eine Datei, scheitert die Installation und die alte Fassung läuft weiter.
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  // Nur eigene alte Caches löschen: Auf derselben Domain liegen auch andere Apps.
  e.waitUntil(caches.keys().then(function (keys) {
    var alt = keys.filter(function (k) { return k.indexOf(PRAEFIX) === 0 && k !== CACHE; });
    return Promise.all(alt.map(function (k) { return caches.delete(k); })).then(function () { return self.clients.claim(); }).then(function () {
      // Fassungen vor 1.0 (kegler-v1 bis v6) kennen den neuen Stand nicht und könnten ihn überschreiben.
      // Darum lädt eine noch offene alte Seite sofort neu. Sie speichert nach jedem Tippen, es geht nichts verloren.
      if (!alt.some(function (k) { return /^kegler-v[1-6]$/.test(k); })) return;
      return self.clients.matchAll({ type: 'window' }).then(function (l) {
        // Nur anstoßen, nicht abwarten: Die Seite wartet beim Laden auf das Ende von „activate“, beides zusammen hinge fest.
        l.forEach(function (c) { if (c.navigate) c.navigate(c.url).catch(function () {}); });
      });
    });
  }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var u = new URL(e.request.url); u.search = ''; u.hash = '';
  var ziel = e.request.mode === 'navigate' && u.href.indexOf(self.registration.scope) === 0 ? new URL('./', self.location.href).href : u.href;
  if (ADRESSEN.indexOf(ziel) < 0) return;   // gehört nicht zu dieser Fassung: Browser macht das selbst
  e.respondWith(caches.open(CACHE).then(function (c) { return c.match(ziel); }).then(function (r) { return r || fetch(e.request); }));
});
