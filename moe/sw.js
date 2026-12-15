// Service worker : l'application s'ouvre même sans réseau.
const VERSION = "moe-v22";
const FICHIERS = ["./", "index.html", "style.css", "main.js", "core.js", "admin.js", "vue_entreprises.js", "avps.js", "vue_avps.js", "vue_dqe.js", "vue_pc.js", "vue_act_det.js", "vue_base.js", "exports.js", "contrats.js", "vue_chantier.js",
  "data/base.js", "data/avps.js", "lib/exceljs.min.js", "lib/jszip.min.js", "lib/docx.min.js", "logo.png", "icon-192.png", "icon-512.png", "manifest.webmanifest",
  "../config.js", "../msal-browser.min.js", "../jspdf.umd.min.js"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(FICHIERS.map(f => c.add(new Request(f, {cache: "no-cache"})).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("moe-") && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  // toujours redemander au serveur (no-cache) : une mise en ligne est visible tout de suite, pas 10 min plus tard
  e.respondWith((e.request.mode === "navigate" ? fetch(e.request.url, {cache: "no-cache", credentials: "same-origin"}) : fetch(e.request, {cache: "no-cache"})).then(r => { const c = r.clone(); caches.open(VERSION).then(x => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || caches.match("index.html"))));
});
