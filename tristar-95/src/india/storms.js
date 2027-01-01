// Where the rain and the bumps really are. Storm cells stand over the land, drift with the wind and are the same for the sky, for the aircraft and for the weather radar.
import { WEATHER } from '../engine.js'; import { clamp, D2R } from '../geo.js';
const G = .32, MUCH = { monsoon: [.46, .9], storm: [.62, 1], fair: [.10, .55], overcast: [.14, .4], snowfall: [.34, .6], dust: [.10, .5] }, hash = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647 / 3 | 0); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export class Storms {
  constructor(e) { this.e = e; this.t = 0; this.seed = Math.random() * 999 | 0; this.k = 0; this.here = 0; this.on = true; }
  reset() { this.seed = Math.random() * 999 | 0; this.t = 0; }
  /** the cells near a place: [lat, lon, radius m, strength 0..1] */
  cells(la, lo, far = 1) { const M = this.on && MUCH[this.e.wxName]; if (!M) return []; const w = WEATHER[this.e.wxName], s = this.t * (w.wind || 5) / 111000, d = (w.dir ?? 250) * D2R, dy = -Math.cos(d) * s, dx = -Math.sin(d) * s, out = [], y0 = Math.floor((la - dy) / G), x0 = Math.floor((lo - dx) / G); for (let y = y0 - far; y <= y0 + far; y++) for (let x = x0 - far; x <= x0 + far; x++) { const h = hash(y, x, this.seed); if (h > M[0]) continue; const life = .55 + .45 * Math.sin(this.t / 900 + h * 90); out.push([(y + .2 + .6 * hash(x, y, this.seed + 7)) * G + dy, (x + .2 + .6 * hash(y, x, this.seed + 3)) * G + dx, 5200 + 8200 * hash(x, y, this.seed + 5), M[1] * (.45 + .55 * hash(y, x, this.seed + 9)) * life]); } return out; }
  /** 0 clear .. 1 the heart of a storm */
  at(la, lo, C = this.cells(la, lo)) { let m = 0; const k = Math.cos(la * D2R); for (const c of C) { const d = Math.hypot(la - c[0], (lo - c[1]) * k) * 111000 / c[2]; if (d < 1) m = Math.max(m, c[3] * Math.min(1, (1 - d) * 1.9)); } return m; }
  /** the sky at the aircraft follows what is there */
  tick(dt, f, free) {
    this.t += dt; if ((this.k -= dt) > 0) return; this.k = .6; const e = this.e, B = WEATHER[e.wxName], t = e.wxT, M = MUCH[e.wxName]; if (!B || !M) { this.here = 0; return; } const i = this.here = this.at(f.lat, f.lon), hi = clamp(1 - (f.alt - (B.top || 9000)) / 2500, 0, 1), b = i * hi; t.turb = (B.turb || 0) * (B.rain ? .52 : .9) + b * b * 1.35; t.rain = B.fall ? 0 : clamp((B.rain ? .28 : 0) + b * 1.1, 0, 1); t.cover = clamp((B.cover || 0) * (B.rain ? .86 : 1) + b * .5, 0, 1.3); t.storm = b > .62 ? 1 : (B.storm || 0) * .4; if (B.vis) t.vis = B.vis * (1 - .72 * b); t.density = (B.density || 1) * (1 + .35 * b); void free;
  }
  /** a heading that leaves the worst on one side, or null when the way is good */
  round(f, hdg, high) { const look = h => { let m = 0, g = 0; for (const s of [9000, 16000, 24000, 33000]) { const a = h * D2R, la = f.lat + Math.cos(a) * s / 111000, lo = f.lon + Math.sin(a) * s / 111000 / Math.cos(f.lat * D2R); m = Math.max(m, this.at(la, lo) * (1.1 - s / 90000)); if (high(la, lo) + 500 > f.alt) g = 9; } return m + g; }; const a = look(hdg); if (a < .42) return null; let b = a - .12, r = null; for (const d of [20, -20, 35, -35, 50, -50]) { const v = look(hdg + d) + Math.abs(d) * .002; if (v < b) { b = v; r = hdg + d; } } return r; }
}
export const COL = v => v < .22 ? null : v < .45 ? '#3f9b4c' : v < .7 ? '#e0b02a' : v < .86 ? '#cf3a22' : '#a0246f';
