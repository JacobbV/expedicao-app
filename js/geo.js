// Lugares, rotas e postos. Tudo grátis e sem chave:
// - Busca de cidades: Open-Meteo Geocoding (dados GeoNames, CC BY 4.0)
// - Rota pela estrada: OSRM (servidor público de demonstração, dados © colaboradores do OpenStreetMap, ODbL)
// - Postos no caminho: Overpass API (dados © colaboradores do OpenStreetMap, ODbL)
// - Nome do lugar pela posição e pontos turísticos (cachoeira, mirante, povoado): Nominatim (© colaboradores do OpenStreetMap, ODbL)
// Os resultados ficam guardados no aparelho: sem sinal, vale o último que foi baixado.
import { low } from "./util.js";

export const distKm = (a, b) => {
  const R = 6371, t = x => x * Math.PI / 180, dLa = t(b.lat - a.lat), dLo = t(b.lng - a.lng);
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
const mem = new Map(), pending = new Map();
const getC = k => { if (mem.has(k)) return mem.get(k); try { const v = JSON.parse(localStorage.getItem(k) || "null"); if (v != null) mem.set(k, v); return v ?? undefined; } catch (e) { return undefined; } };
const setC = (k, v) => { mem.set(k, v); try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* cheio: tudo bem, fica só na memória */ } };
const once = (k, fn) => { if (pending.has(k)) return pending.get(k); const p = fn().finally(() => pending.delete(k)); pending.set(k, p); return p; };
const timeoutFetch = (url, ms = 10000, opt = {}) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); return fetch(url, { ...opt, signal: c.signal }).finally(() => clearTimeout(t)); };

/* ---------- cidades ---------- */
// "Sousa - PB", "Sousa/PB", "Sousa (PB)" → nome e estado
const UF = { AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia", CE: "Ceará", DF: "Distrito Federal", ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão", MT: "Mato Grosso", MS: "Mato Grosso do Sul", MG: "Minas Gerais", PA: "Pará", PB: "Paraíba", PR: "Paraná", PE: "Pernambuco", PI: "Piauí", RJ: "Rio de Janeiro", RN: "Rio Grande do Norte", RS: "Rio Grande do Sul", RO: "Rondônia", RR: "Roraima", SC: "Santa Catarina", SP: "São Paulo", SE: "Sergipe", TO: "Tocantins" };
export function splitPlace(s) {
  const m = /^(.*?)[\s]*(?:[-–/,(]\s*)([A-Za-z]{2})\)?\s*$/.exec((s || "").trim());
  if (m && UF[m[2].toUpperCase()]) return { name: m[1].trim(), uf: m[2].toUpperCase() };
  return { name: (s || "").trim(), uf: "" };
}
export const placeLabel = p => p ? `${p.name}${p.admin1 ? " · " + (Object.entries(UF).find(([, v]) => v === p.admin1)?.[0] || p.admin1) : ""}${p.cc && p.cc !== "BR" ? " · " + p.country : ""}` : "";
// Coordenadas digitadas ou coladas do Google Maps: "-12.5623, -41.3886" (ou "@-12.5623 -41.3886")
const COORD = /^@?\s*(-?\d{1,2}\.\d{2,})\s*[,;\s]\s*(-?\d{1,3}\.\d{2,})$/;
export function coordOf(t) {
  const m = COORD.exec((t || "").trim()); if (!m) return null;
  const lat = +m[1], lng = +m[2]; return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}
// Procura a cidade. "near" ajuda a escolher entre cidades com o mesmo nome (a mais perto do ponto anterior).
export function geocode(text, near) {
  const c0 = coordOf(text); if (c0) return Promise.resolve({ name: text, ...c0, admin1: "", cc: "", country: "", fixed: true });
  const { name, uf } = splitPlace(text); if (!name) return Promise.resolve(null);
  const k = `geo4:${low(name)}:${uf}:${near ? Math.round(near.lat) + "," + Math.round(near.lng) : ""}`;
  const c = getC(k); if (c !== undefined) return Promise.resolve(c);
  return once(k, async () => {
    try {
      const r = await timeoutFetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=20&language=pt&format=json`);
      if (!r.ok) throw 0; const j = await r.json();
      let list = (j.results || []).map(x => ({ name: x.name, lat: x.latitude, lng: x.longitude, admin1: x.admin1 || "", cc: x.country_code || "", country: x.country || "", pop: x.population || 0, ppl: (x.feature_code || "").startsWith("PPL") }));
      if (uf) list = list.filter(x => x.cc === "BR" && low(x.admin1) === low(UF[uf]));
      if (!list.length) { const poi = await searchPoi(name, uf, near); setC(k, poi); return poi; }
      const score = x => (x.ppl ? 0 : 500) + (near ? distKm(near, x) : 0) - Math.log10(x.pop + 1) * 40 + (x.cc === "BR" ? 0 : near ? 0 : 300);
      list.sort((a, b) => score(a) - score(b));
      const v = list[0]; setC(k, v); return v;
    } catch (e) { return null; } // sem internet: tenta de novo da próxima vez
  });
}
// Pontos que não são cidade (Cachoeira do Mosquito, Morro do Pai Inácio, Sítio Triângulo…): busca no OpenStreetMap
// perto do ponto anterior. O Nominatim pede no máximo 1 busca por segundo: as buscas fazem fila.
let nomQ = Promise.resolve();
const nomWait = () => { const p = nomQ.then(() => new Promise(r => setTimeout(r, 1100))); nomQ = p; return p; };
async function searchPoi(name, uf, near) {
  const q = encodeURIComponent(name + (uf ? ", " + UF[uf] : ""));
  const box = near ? `&viewbox=${near.lng - 1.5},${near.lat + 1.5},${near.lng + 1.5},${near.lat - 1.5}&bounded=1` : "";
  const tryOnce = async extra => {
    await nomWait();
    const r = await timeoutFetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=pt-BR&q=${q}${extra}`, 8000);
    const j = await r.json(); const x = j[0];
    return x ? { name, lat: +x.lat, lng: +x.lon, admin1: "", cc: "", country: "", poi: true } : null;
  };
  // com ponto de referência, procura só em volta dele (~150 km): melhor "não achei" do que um lugar do outro lado do país
  return box ? await tryOnce(box) : await tryOnce("&countrycodes=br");
}
export async function searchPlaces(text) {
  const { name, uf } = splitPlace(text); if (name.length < 2) return [];
  try {
    const r = await timeoutFetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=8&language=pt&format=json`);
    const j = await r.json();
    return (j.results || []).filter(x => !uf || (x.country_code === "BR" && low(x.admin1) === low(UF[uf])))
      .map(x => ({ name: x.name, lat: x.latitude, lng: x.longitude, admin1: x.admin1 || "", cc: x.country_code || "", country: x.country || "" }));
  } catch (e) { return []; }
}

/* ---------- link do Google Maps ---------- */
// O link longo (google.com/maps/dir/...) traz as paradas: nomes e/ou coordenadas.
// O link curto (maps.app.goo.gl) não pode ser lido por outro site; serve só para o botão Navegar.
const ST2UF = Object.fromEntries(Object.entries(UF).map(([k, v]) => [low(v), k]));
function cleanName(seg) {
  const parts = seg.split(",").map(x => x.trim()).filter(Boolean);
  let uf = ""; for (const x of parts) { const m = /(?:^|\s-\s)([A-Z]{2})$/.exec(x); if (m && UF[m[1]]) uf = m[1]; else if (ST2UF[low(x)]) uf = ST2UF[low(x)]; }
  let name = parts[0] || "";
  if (/^(r\.|rua|av\.|avenida|estr\.|estrada|rod\.|rodovia|tv\.|travessa|br-|ba-|pe-|pb-)/i.test(name) || /^\d/.test(name)) {
    const city = parts.map(x => /^(.*?)\s-\s([A-Z]{2})$/.exec(x)).find(Boolean); name = city ? city[1] : name;
  }
  name = name.replace(/\s-\s[A-Z]{2}$/, "");
  return uf ? `${name} - ${uf}` : name;
}
export function parseGmapsLink(text) {
  let url; try { url = new URL((text || "").trim()); } catch (e) { return null; }
  if (!/(^|\.)google\.[a-z.]+$/.test(url.hostname) || !url.pathname.startsWith("/maps")) return null;
  const pt = s => { const c = coordOf(s.replace(/\+/g, " ")); return c ? { ...c, coord: true } : { name: cleanName(decodeURIComponent(s.replace(/\+/g, " "))) }; };
  if (url.searchParams.get("destination")) { // links "api=1"
    const q = url.searchParams, list = [q.get("origin"), ...(q.get("waypoints") || "").split("|"), q.get("destination")].filter(Boolean);
    return list.map(pt);
  }
  const i = url.pathname.indexOf("/dir/"); if (i < 0) return null;
  const segs = url.pathname.slice(i + 5).split("/").filter(Boolean);
  const dataSeg = segs.find(s => s.startsWith("data=")), raw = segs.filter(s => !s.startsWith("@") && !s.startsWith("data="));
  // coordenadas dos lugares com nome ficam no "data=": uma entrada !1mN por parada, na ordem
  const dc = [];
  if (dataSeg) {
    const tk = dataSeg.slice(5).split("!").filter(Boolean); let k = tk.findIndex((x, j) => /^4m\d+$/.test(x) && /^4m\d+$/.test(tk[j + 1] || ""));
    if (k >= 0) for (k += 2; k < tk.length;) {
      const m = /^1m(\d+)$/.exec(tk[k]); if (!m) break; const n = +m[1], sub = tk.slice(k + 1, k + 1 + n);
      const lo = sub.find(x => x.startsWith("1d")), la = sub.find(x => x.startsWith("2d"));
      dc.push(lo && la ? { lat: +la.slice(2), lng: +lo.slice(2) } : null); k += n + 1;
    }
  }
  const out = raw.map((s, j) => { const p = pt(s); return p.coord ? p : { ...p, ...(dc[j] || {}) }; }).filter(p => p.name || p.coord);
  return out.length ? out : null;
}

/* ---------- rota pela estrada ---------- */
// pts: [{lat,lng}] na ordem. Devolve { km, h (horas do roteador), line: [[lat,lng]…], legs: [km por trecho] } ou null
export function roadRoute(pts) {
  const key = "osrm3:" + pts.map(p => p.lat.toFixed(4) + "," + p.lng.toFixed(4)).join(";");
  const c = getC(key); if (c) return Promise.resolve(c);
  return once(key, async () => {
    try {
      const r = await timeoutFetch(`https://router.project-osrm.org/route/v1/driving/${pts.map(p => `${p.lng},${p.lat}`).join(";")}?overview=simplified&geometries=geojson`, 12000);
      const j = await r.json(); if (j.code !== "Ok" || !j.routes?.length) return null;
      const R = j.routes[0];
      const v = { km: R.distance / 1000, h: R.duration / 3600, legs: R.legs.map(l => l.distance / 1000), line: R.geometry.coordinates.map(([lng, lat]) => [+lat.toFixed(5), +lng.toFixed(5)]) };
      setC(key, v); return v;
    } catch (e) { return null; }
  });
}
// Distância ao longo da linha até o ponto mais próximo dela (e quão longe da linha ele fica)
export function along(line, p) {
  let acc = 0, best = { off: Infinity, km: 0 };
  for (let i = 1; i < line.length; i++) {
    const a = { lat: line[i - 1][0], lng: line[i - 1][1] }, b = { lat: line[i][0], lng: line[i][1] }, seg = distKm(a, b);
    const da = distKm(a, p), db = distKm(p, b);
    const f = seg > 0 ? Math.max(0, Math.min(1, (da * da - db * db + seg * seg) / (2 * seg * seg))) : 0;
    const q = { lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f }, off = distKm(q, p);
    if (off < best.off) best = { off, km: acc + seg * f };
    acc += seg;
  }
  return best;
}
export const lineKm = line => line.slice(1).reduce((s, p, i) => s + distKm({ lat: line[i][0], lng: line[i][1] }, { lat: p[0], lng: p[1] }), 0);
// Ponto da linha a "km" do início
export function pointAt(line, km) {
  let acc = 0;
  for (let i = 1; i < line.length; i++) {
    const a = { lat: line[i - 1][0], lng: line[i - 1][1] }, b = { lat: line[i][0], lng: line[i][1] }, seg = distKm(a, b);
    if (acc + seg >= km) { const f = seg ? (km - acc) / seg : 0; return { lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f }; }
    acc += seg;
  }
  const l = line[line.length - 1]; return { lat: l[0], lng: l[1] };
}
function thin(line, n) { if (line.length <= n) return line; const out = [], step = (line.length - 1) / (n - 1); for (let i = 0; i < n; i++) out.push(line[Math.round(i * step)]); return out; }

/* ---------- postos no caminho ---------- */
// Postos (amenity=fuel) a até ~2 km da estrada, com a distância desde a saída.
// A rota é consultada em trechos de até ~120 km (servidor público aguenta melhor) e há um servidor reserva.
const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://overpass.openstreetmap.fr/api/interpreter"];
// Uma consulta por vez (o servidor público recusa rajadas) e, se falhar, tenta de novo com espera crescente.
let opQueue = Promise.resolve(), opDownUntil = 0;
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Uma consulta por vez (o servidor público recusa rajadas). Espera curta: se todos os servidores falham,
// as próximas consultas desistem na hora por 90 s, para a tela não ficar presa em "calculando…".
function overpass(q, force) {
  const run = async () => {
    if (!force && Date.now() < opDownUntil) throw new Error("overpass");
    for (let round = 0; round < 1; round++) {
      for (const url of OVERPASS) {
        try {
          const r = await timeoutFetch(url, 22000, { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" } });
          if (r.ok) return await r.json();
        } catch (e) { /* tenta o próximo */ }
      }
      if (round === 0) await sleep(1200);
    }
    if (!force) opDownUntil = Date.now() + 40000;
    throw new Error("overpass");
  };
  const p = opQueue.then(run, run);
  opQueue = p.catch(() => {}).then(() => sleep(300));
  return p;
}
function chunks(line, maxKm) {
  const out = []; let cur = [line[0]], acc = 0;
  for (let i = 1; i < line.length; i++) {
    acc += distKm({ lat: line[i - 1][0], lng: line[i - 1][1] }, { lat: line[i][0], lng: line[i][1] }); cur.push(line[i]);
    if (acc >= maxKm && i < line.length - 1) { out.push(cur); cur = [line[i]]; acc = 0; }
  }
  out.push(cur); return out;
}
// Devolve a lista de postos, ou null se o servidor não respondeu (aí NÃO quer dizer que não tem posto)
export function fuelOnRoute(line) {
  const key = "fuel4:" + thin(line, 12).map(p => p[0].toFixed(2) + "," + p[1].toFixed(2)).join(";");
  const c = getC(key); if (c) return Promise.resolve(c);
  return once(key, async () => {
    try {
      const all = [];
      for (const part of chunks(line, 70)) {
        const pts = thin(part, 28).map(p => p.join(",")).join(",");
        const j = await overpass(`[out:json][timeout:25];(node(around:2000,${pts})[amenity=fuel];way(around:2000,${pts})[amenity=fuel];);out center tags;`);
        all.push(...(j.elements || []));
      }
      const seen = new Set(), list = [];
      all.forEach(e => {
        const lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon, t = e.tags || {}; if (lat == null || seen.has(e.type + e.id)) return; seen.add(e.type + e.id);
        const a = along(line, { lat, lng }); if (a.off >= 3) return;
        list.push({ lat, lng, km: Math.round(a.km), off: a.off, name: t.name || t.brand || "Posto", brand: t.brand || "", city: t["addr:city"] || "", h24: t.opening_hours === "24/7" });
      });
      list.sort((a, b) => a.km - b.km);
      const out = []; list.forEach(x => { const last = out[out.length - 1]; if (last && x.km - last.km < 3) { if (x.off < last.off) out[out.length - 1] = x; } else out.push(x); });
      setC(key, out); return out;
    } catch (e) { return null; }
  });
}
/* ---------- perto do pernoite: dormir, comer, passear ---------- */
// Só o que está cadastrado no OpenStreetMap (sem nota, preço ou horário inventado). Devolve null se o servidor não respondeu.
const NEAR = {
  dormir: { sel: ['["tourism"~"^(hotel|guest_house|hostel|motel|camp_site|chalet|apartment)$"]'], label: t => ({ hotel: "Hotel", guest_house: "Pousada / casa de hóspedes", hostel: "Hostel", motel: "Motel", camp_site: "Camping", chalet: "Chalé", apartment: "Apartamento" })[t.tourism] || "Hospedagem" },
  comer: { sel: ['["amenity"~"^(restaurant|cafe|fast_food|bar|pub|ice_cream)$"]'], label: t => ({ restaurant: "Restaurante", cafe: "Café", fast_food: "Lanchonete", bar: "Bar", pub: "Bar", ice_cream: "Sorveteria" })[t.amenity] || "Comida" },
  passear: { sel: ['["tourism"~"^(attraction|viewpoint|museum|gallery|zoo|theme_park)$"]', '["natural"~"^(waterfall|peak|cave_entrance|hot_spring|beach)$"]', '["historic"~"^(monument|castle|ruins|memorial|archaeological_site)$"]', '["waterway"="waterfall"]'], label: t => t.waterway === "waterfall" || t.natural === "waterfall" ? "Cachoeira" : t.tourism === "viewpoint" ? "Mirante" : t.natural === "peak" ? "Morro / pico" : t.natural === "cave_entrance" ? "Gruta" : t.natural === "beach" ? "Praia" : t.natural === "hot_spring" ? "Fonte termal" : t.tourism === "museum" ? "Museu" : t.historic ? "Patrimônio / história" : "Atração" },
};
export const NEAR_KINDS = Object.keys(NEAR);
export function placesNear(lat, lng, kind, r = 5000) {
  const cfg = NEAR[kind]; if (!cfg) return Promise.resolve([]);
  const key = `near1:${kind}:${lat.toFixed(3)},${lng.toFixed(3)}:${r}`;
  const c = getC(key); if (c && Date.now() - c.ts < 7 * 864e5) return Promise.resolve(c.list);
  const stale = () => { if (c?.list) { const l = c.list.slice(); l.stale = c.ts; return l; } return null; };
  return once(key, async () => {
    try {
      const body = cfg.sel.map(f => `node(around:${r},${lat},${lng})${f};way(around:${r},${lat},${lng})${f};`).join("");
      const j = await overpass(`[out:json][timeout:20];(${body});out center tags 80;`, true);
      const seen = new Set(), list = [];
      (j.elements || []).forEach(e => {
        const la = e.lat ?? e.center?.lat, lo = e.lon ?? e.center?.lon, t = e.tags || {}; const name = t.name || t.brand;
        if (la == null || !name) return; const id = e.type + e.id; if (seen.has(id)) return; seen.add(id);
        list.push({ id, name, lat: la, lng: lo, km: distKm({ lat, lng }, { lat: la, lng: lo }), type: cfg.label(t), tel: t.phone || t["contact:phone"] || "", site: t.website || t["contact:website"] || "", addr: [t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(", "), city: t["addr:city"] || "", h: t.opening_hours || "" });
      });
      list.sort((a, b) => a.km - b.km);
      const out = list.slice(0, 40); setC(key, { ts: Date.now(), list: out }); return out;
    } catch (e) { return stale(); }
  });
}
export const forgetFuel = () => { opDownUntil = 0; };   // "Tentar de novo" volta a consultar na hora
// Escolhe as paradas: anda até onde a autonomia segura deixa e para no último posto antes disso
export function planFuel(cands, total, safe) {
  const out = []; let pos = 0, warn = null;
  while (total - pos > safe) {
    const reach = cands.filter(x => x.km > pos && x.km - pos <= safe && x.km < total);
    if (!reach.length) { const nx = cands.find(x => x.km > pos); warn = { from: pos, gap: Math.round((nx ? Math.min(nx.km, total) : total) - pos) }; break; }
    const pick = reach[reach.length - 1]; out.push(pick); pos = pick.km;
  }
  return { stops: out, warn };
}

/* ---------- posição ---------- */
export function getPos() {
  const one = hi => new Promise(res => navigator.geolocation.getCurrentPosition(p => res({ pos: { lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5) } }), er => res({ err: er.code }), { enableHighAccuracy: hi, timeout: hi ? 15000 : 10000, maximumAge: 120000 }));
  if (!navigator.geolocation) return Promise.resolve({ err: 0 });
  return one(true).then(r => r.pos || r.err === 1 ? r : one(false));
}
export const POS_ERR = { 0: "Este aparelho não informa a localização.", 1: "A localização está bloqueada para o app. Libere nas configurações do navegador (ou no cadeado da barra de endereço) e tente de novo.", 2: "Não deu para achar a posição agora (sem GPS ou sinal).", 3: "O GPS demorou demais para responder." };
export async function placeName(pos) {
  const k = `rev3:${pos.lat.toFixed(2)},${pos.lng.toFixed(2)}`; const c = getC(k); if (c) return c;
  try {
    const r = await timeoutFetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${pos.lat}&lon=${pos.lng}&zoom=12&accept-language=pt-BR`, 6000);
    const j = await r.json(), a = j.address || {};
    const city = a.city || a.town || a.village || a.municipality || a.hamlet || a.county || "";
    const uf = (a["ISO3166-2-lvl4"] || "").replace(/^BR-/, "");
    const v = city ? `${city}${uf && uf.length === 2 ? " - " + uf : ""}` : ""; if (v) setC(k, v); return v;
  } catch (e) { return ""; }
}
