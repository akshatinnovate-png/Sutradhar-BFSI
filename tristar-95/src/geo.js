// Spherical-earth geometry. World frame = ECEF metres (x: 0E, y: 90E, z: north pole), rendered camera-relative.
export const R = 6371000, C = 2 * Math.PI * R, D2R = Math.PI / 180, R2D = 180 / Math.PI;
export const FT = 0.3048, KT = 0.514444, NM = 1852;
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const wrap360 = a => ((a % 360) + 360) % 360;
export const wrap180 = a => wrap360(a + 180) - 180;
export const mercX = lon => (lon + 180) / 360;
export const mercY = lat => (1 - Math.asinh(Math.tan(lat * D2R)) / Math.PI) / 2;
export const lonOf = u => u * 360 - 180;
export const latOf = v => Math.atan(Math.sinh(Math.PI * (1 - 2 * v))) * R2D;
export function ecef(lat, lon, h = 0, out = [0, 0, 0]) {
  const a = lat * D2R, o = lon * D2R, r = R + h, c = Math.cos(a) * r;
  out[0] = c * Math.cos(o); out[1] = c * Math.sin(o); out[2] = Math.sin(a) * r; return out;
}
export function geodetic(p) {
  const r = Math.hypot(p[0], p[1], p[2]);
  return { lat: Math.asin(p[2] / r) * R2D, lon: Math.atan2(p[1], p[0]) * R2D, alt: r - R };
}
/** east / north / up unit vectors at lat, lon */
export function enu(lat, lon) {
  const a = lat * D2R, o = lon * D2R, sa = Math.sin(a), ca = Math.cos(a), so = Math.sin(o), co = Math.cos(o);
  return { e: [-so, co, 0], n: [-sa * co, -sa * so, ca], u: [ca * co, ca * so, sa] };
}
export function distance(a, b, c, d) { // metres, haversine
  const p = (c - a) * D2R / 2, q = (d - b) * D2R / 2;
  const h = Math.sin(p) ** 2 + Math.cos(a * D2R) * Math.cos(c * D2R) * Math.sin(q) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
export function bearing(a, b, c, d) {
  const y = Math.sin((d - b) * D2R) * Math.cos(c * D2R);
  const x = Math.cos(a * D2R) * Math.sin(c * D2R) - Math.sin(a * D2R) * Math.cos(c * D2R) * Math.cos((d - b) * D2R);
  return wrap360(Math.atan2(y, x) * R2D);
}
export function destination(lat, lon, brg, dist) {
  const d = dist / R, t = brg * D2R, a = lat * D2R;
  const la = Math.asin(Math.sin(a) * Math.cos(d) + Math.cos(a) * Math.sin(d) * Math.cos(t));
  return [la * R2D, wrap180(lon + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(a), Math.cos(d) - Math.sin(a) * Math.sin(la)) * R2D)];
}
export function gcInterp(a, b, c, d, f) {
  const D = distance(a, b, c, d); return D < 1 ? [a, b] : destination(a, b, bearing(a, b, c, d), D * f);
}
// 2-D hash + gradient noise, shared by the terrain worker and object scatterers
export function hash2(x, y) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0;
}
const GX = [], GY = []; for (let i = 0; i < 64; i++) { GX.push(Math.cos(i / 64 * 2 * Math.PI) * 1.5); GY.push(Math.sin(i / 64 * 2 * Math.PI) * 1.5); }
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = hash2(xi, yi) & 63, b = hash2(xi + 1, yi) & 63, c = hash2(xi, yi + 1) & 63, d = hash2(xi + 1, yi + 1) & 63;
  const n0 = GX[a] * fx + GY[a] * fy, n1 = GX[b] * (fx - 1) + GY[b] * fy, n2 = GX[c] * fx + GY[c] * (fy - 1), n3 = GX[d] * (fx - 1) + GY[d] * (fy - 1);
  return n0 + (n1 - n0) * u + (n2 - n0) * v + (n0 - n1 - n2 + n3) * u * v;
}
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = Math.imul(s ^ (s >>> 15), 1 | s); s = s + Math.imul(s ^ (s >>> 7), 61 | s) ^ s; return ((s ^ (s >>> 14)) >>> 0) / 4294967296; }; }
