// Service worker: o app abre sem internet com a última versão baixada.
importScripts("./js/version.js");
const CACHE = "expedicao-" + self.APP_VERSION;
const FILES = ["./", "./index.html", "./css/app.css", "./js/app.js", "./js/store.js", "./js/version.js", "./js/util.js", "./js/trip.js", "./js/geo.js", "./js/weather.js", "./js/map.js", "./icons/logo-placa.svg", "./firebase-config.js", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/favicon-32.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())); });
const TILES = "expedicao-mapa"; // pedaços do mapa já vistos (não são apagados a cada versão)
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== TILES).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// Guarda até ~3000 pedaços de mapa que a pessoa já abriu, para ver de novo sem sinal. Não baixa áreas inteiras (regra do OpenStreetMap).
async function trimTiles() { const c = await caches.open(TILES), ks = await c.keys(); for (let i = 0; i < ks.length - 3000; i++) await c.delete(ks[i]); }
self.addEventListener("fetch", e => {
  const req = e.request; if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Arquivos do próprio app: tenta a rede primeiro (versão nova), cai no que está guardado sem sinal.
  // "no-cache" pergunta ao servidor se o arquivo mudou, para não misturar versão nova com arquivo velho.
  if (url.origin === location.origin) {
    e.respondWith(Promise.race([fetch(url.href, { cache: "no-cache", credentials: "same-origin" }).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); return r; }),
      new Promise((_, rej) => setTimeout(rej, 4000))]).catch(() => caches.match(req).then(r => r || caches.match("./index.html"))));
    return;
  }
  // Mapa: usa a internet; sem sinal, mostra o pedaço guardado da última vez
  if (/(^|\.)tile\.openstreetmap\.org$|(^|\.)tile\.opentopomap\.org$/.test(url.hostname)) {
    e.respondWith(fetch(req).then(res => { if (res.ok || res.type === "opaque") { const cp = res.clone(); caches.open(TILES).then(c => c.put(req, cp)).then(() => Math.random() < .02 && trimTiles()); } return res; })
      .catch(() => caches.open(TILES).then(c => c.match(req)).then(r => r || Response.error())));
    return;
  }
  // Bibliotecas e fontes (Firebase, Google Fonts, Leaflet no unpkg): guardadas na primeira vez
  if (/gstatic\.com|googleapis\.com|unpkg\.com/.test(url.hostname) && !/firestore|identitytoolkit|securetoken/.test(url.hostname)) {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); return res; })));
  }
});
