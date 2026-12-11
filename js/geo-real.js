// Real-geometry data pipeline for the Hebei city.
//
// This module is the ONLY place where real geographic data enters the Three.js
// world. It does not generate or invent geometry: it loads a vector dataset,
// projects GCJ-02 coordinates into the local metre-based scene space, and hands
// the resulting road centrelines / building footprints to world.js.
//
// Compliance: the dataset must come from an approved source (Tencent / Amap /
// Baidu / Tianditu map services, or a licensed commercial 3D city model).
// Overpass / OSM tiles, Mapbox, Leaflet+OSM, Google Maps, Apple Maps and Bing
// overseas are NOT permitted as map sources. No key is embedded here.
//
// If no dataset is present the game falls back to the deterministic procedural
// grid in world.js, so a plain GitHub Pages deployment keeps working.

const ORIGIN = { lng: 114.5149, lat: 38.0428 }; // Shijiazhuang; matches the centre used by real-map.html
const M_PER_DEG_LAT = 111320;
const M_PER_DEG_LNG = 111320 * Math.cos(ORIGIN.lat * Math.PI / 180);

// Verified reference coordinates (used only as anchors / sanity checks, never as invented geometry).
export const REAL_ANCHORS = [
  { name: '民生路', lng: 114.502062, lat: 38.040952, source: '腾讯地图参考坐标' },
  { name: '裕华东路', lng: 114.581135, lat: 38.03697, source: '腾讯地图参考坐标' },
  { name: '正定古城', lng: 114.574036, lat: 38.144748, source: '腾讯地图参考坐标' },
];

// GCJ-02 -> local scene metres. +x = east, -z = north (matches Three.js convention).
export function lngLatToLocal(lng, lat) {
  return [ (lng - ORIGIN.lng) * M_PER_DEG_LNG, -(lat - ORIGIN.lat) * M_PER_DEG_LAT ];
}
export const ORIGIN_LNGLAT = ORIGIN;

const DATA_URL = './data/hebei-real.json';

// Dataset contract (all coordinates GCJ-02 [lng, lat]):
// {
//   "source": "Tencent Location Service WebServiceAPI / <licensed provider>",
//   "crs": "GCJ-02",
//   "roads":     [{ "name": "中山路", "width": 22, "path": [[lng,lat], ...] }],
//   "buildings": [{ "height": 54, "outline": [[lng,lat], ...] }],
//   "water":     [{ "width": 140, "path": [[lng,lat], ...] }]
// }
let REAL = null;
let FAIL = 'not loaded';
const ok = (v) => Number.isFinite(v);

function projectPath(path) {
  if (!Array.isArray(path)) return null;
  const out = [];
  for (const p of path) {
    if (!Array.isArray(p) || !ok(p[0]) || !ok(p[1])) return null;
    const [x, z] = lngLatToLocal(p[0], p[1]);
    if (out.length && Math.hypot(x - out[out.length - 1][0], z - out[out.length - 1][1]) < 0.01) continue;
    out.push([x, z]);
  }
  return out.length >= 2 ? out : null;
}

export async function loadRealGeometry(url = DATA_URL) {
  try {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) { FAIL = `HTTP ${res.status}`; return { ok: false, reason: FAIL }; }
    const raw = await res.json();
    const data = { source: String(raw.source || 'unspecified'), crs: String(raw.crs || 'GCJ-02'), roads: [], buildings: [], water: [] };
    if (String(raw.crs || 'GCJ-02').toUpperCase() !== 'GCJ-02') { FAIL = 'unsupported CRS'; return { ok: false, reason: FAIL }; }
    for (const r of (Array.isArray(raw.roads) ? raw.roads : [])) {
      const path = projectPath(r.path); if (!path) continue;
      data.roads.push({ name: String(r.name || ''), width: ok(+r.width) ? Math.max(4, +r.width) : 22, path });
    }
    for (const b of (Array.isArray(raw.buildings) ? raw.buildings : [])) {
      const outline = projectPath(b.outline); if (!outline || outline.length < 3) continue;
      const height = ok(+b.height) ? Math.max(2, +b.height) : 12;
      data.buildings.push({ height, outline, style: String(b.style || '') });
    }
    for (const w of (Array.isArray(raw.water) ? raw.water : [])) {
      const path = projectPath(w.path); if (!path) continue;
      data.water.push({ width: ok(+w.width) ? Math.max(10, +w.width) : 140, path });
    }
    if (!data.roads.length && !data.buildings.length) { FAIL = 'dataset has no usable roads or footprints'; return { ok: false, reason: FAIL }; }
    REAL = data;
    return { ok: true, roads: data.roads.length, buildings: data.buildings.length, source: data.source };
  } catch (e) {
    FAIL = String(e && e.message || e);
    return { ok: false, reason: FAIL };
  }
}

export const realReady = () => !!REAL;
export const realRoads = () => REAL ? REAL.roads : [];
export const realBuildings = () => REAL ? REAL.buildings : [];
export const realWater = () => REAL ? REAL.water : [];
export const realStats = () => ({ ready: !!REAL, reason: FAIL, source: REAL ? REAL.source : null, roads: realRoads().length, buildings: realBuildings().length, water: realWater().length, anchors: REAL_ANCHORS.length });

// Squared distance from a point to a 2D segment; used by world.js for real-road collision / area names.
export function distToSegment(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const len2 = dx * dx + dz * dz;
  let t = len2 ? ((x - a[0]) * dx + (z - a[1]) * dz) / len2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz));
}
export function distToPath(x, z, path) {
  let best = Infinity;
  for (let k = 0; k < path.length - 1; k++) best = Math.min(best, distToSegment(x, z, path[k], path[k + 1]));
  return best;
}
