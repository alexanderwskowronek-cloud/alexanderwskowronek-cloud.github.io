// Offline-Modus: Netz zuerst (damit Updates ankommen), sonst die zuletzt gespeicherte Version.
// Der Cache-Name hängt am Ordner, damit sich die Möwe-Apps nicht gegenseitig die Caches löschen.
const SCOPE = new URL(self.registration ? self.registration.scope : self.location.href).pathname.replace(/\W+/g, "-");
const CACHE = "moewe" + SCOPE + "v3";
const OLD = ["moewe-advent-v2", "moewe-xmas-v2"]; // frühere Fassungen der Kalender
const CORE = ["./", "./index.html", "./app.js", "./weltkarte.js", "./manifest.webmanifest", "./icon-180.png", "./icon-192.png", "./icon-512.png",
  "./fonts/fraunces.woff2", "./fonts/fraunces-italic.woff2",
  "./daten/advent-2026.js", "./daten/flandern.js", "./daten/reisen.js", "./daten/orte.js", "./daten/wir.js", "./daten/zukunft.js"];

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
  e.respondWith(
    fetch(req).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, {ignoreSearch: true}).then(r => r || caches.match("./index.html")))
  );
});
