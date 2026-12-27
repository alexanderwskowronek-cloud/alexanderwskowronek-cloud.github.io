// Offline-Modus: Netz zuerst (damit Updates ankommen), sonst die zuletzt gespeicherte Version.
// Der Cache-Name hängt am Ordner, damit sich die Möwe-Apps nicht gegenseitig die Caches löschen.
const SCOPE = new URL(self.registration ? self.registration.scope : self.location.href).pathname.replace(/\W+/g, "-");
const CACHE = "moewe" + SCOPE + "v11";
const OLD = ["moewe-advent-v2", "moewe-xmas-v2"]; // frühere Fassungen der Kalender
const CORE = ["./", "./index.html", "./schloss.js", "./app.js", "./weltkarte.js", "./manifest.webmanifest", "./icon-180.png", "./icon-192.png", "./icon-512.png",
  "./fonts/instrument-sans.woff2", "./fonts/instrument-serif.woff2", "./fonts/instrument-serif-italic.woff2"];
// Verschlüsselte Medien (m/<id>.bin) und Daten (d-<id>.enc) sind inhaltsadressiert und ändern sich nie: Cache zuerst.
const FEST = /\/(m\/[0-9a-f]+\.bin|d-[0-9a-f]+\.enc)$/;

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && (OLD.includes(k) || k.startsWith("moewe" + SCOPE))).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Google Maps, WhatsApp usw. immer live
  if (FEST.test(url.pathname)) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    })));
    return;
  }
  e.respondWith(
    fetch(req).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, {ignoreSearch: true}).then(r => r || caches.match("./index.html")))
  );
});
