// Other people's flights. On the airways: airliners that cross your way a thousand feet higher or lower. At the smaller airports: one that lands, taxies to a stand, waits, and leaves again. Bombay and Delhi have traffic of their own.
import * as T from '../../lib/three.module.min.js'; import { Airliner } from '../ground/airliner.js'; import { route } from './route.js'; import { X } from './craft.js';
import { ecef, enu, distance, bearing, destination, clamp, wrap180, wrap360, D2R, R2D, FT, KT } from '../geo.js';
const R = Math.random, pick = L => L[R() * L.length | 0];
/** who flew here in 1995: model, paint, call sign, how it is called aloud, cruising height in feet */
const WHO = [['a320', 'ia', 'Indianair', 31000, 'Indian Airlines A320'], ['a300', 'ia', 'Indianair', 29000, 'Indian Airlines A300'], ['b734', 'jet', 'Jetair', 33000, 'Jet Airways 737'], ['b742', 'ai', 'Airindia', 35000, 'Air-India 747'], ['a310', 'ai', 'Airindia', 35000, 'Air-India A310'], ['b734', 'sahara', 'Sahara', 31000, 'Sahara 737']];
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export class Sky {
  /** o: { e, f, air, say(who, text), busy(): someone else's emergency or a tower order is on, small } */
  constructor(o) { Object.assign(this, o); this.L = []; this.pool = new Map(); this.t = 20; this.gt = 12; this.on = true; this.M = new T.Matrix4(); this.n = 0; this.todo = [...WHO]; }
  clear() { for (const q of this.L) this.drop(q); this.L = []; this.t = 15 + R() * 30; this.gt = 8; }
  drop(q) { q.g.visible = false; (this.pool.get(q.key) || this.pool.set(q.key, []).get(q.key)).push(q.g); }
  make(w) { const key = w[0] + w[1], p = this.pool.get(key)?.pop(); if (p) { p.visible = true; return [key, p]; } const a = new Airliner(w[0], w[1], { small: true }), g = new T.Group(); g.add(a.g); g.matrixAutoUpdate = false; g.a = a; this.e.scene.add(g); return [key, g]; }
  add(w, o) { const [key, g] = this.make(w), q = { w, key, g, a: g.a, call: w[2] + ' ' + (100 + (R() * 890 | 0)), pitch: 2, bank: 0, gs: 120, vs: 0, gear: 0, ...o }; this.L.push(q); return q; }
  /** for the small map and for warnings */
  near() { const o = this.L.filter(q => q.st !== 'stand').map(q => ({ lat: q.lat, lon: q.lon, alt: q.alt })), B = this.bombay?.(); return B ? o.concat(B) : o; }
  /** an airliner on an airway nearby: it will pass some kilometres away, never through you */
  cruise() {
    const f = this.f, side = pick([-1, 1]), rel = pick([180, 180, 120, 60]) * side + (R() - .5) * 20, trk = wrap360(f.hdg + rel), w = pick(WHO), fl = clamp(Math.round(f.alt / FT / 1000) * 1000 + pick([-2000, -1000, 1000, 1000, 2000]), 9000, 39000) * FT, v = 225 + R() * 20, tm = 110 + R() * 60, [cx, cy] = destination(f.lat, f.lon, f.hdg, f.gs * tm), [px, py] = destination(cx, cy, wrap360(f.hdg + 90 * side), 1500 + R() * 5000), [la, lo] = destination(px, py, wrap360(trk + 180), v * tm);
    return this.add(w, { st: 'cruise', lat: la, lon: lo, alt: fl, hdg: trk, gs: v });
  }
  /** the airport ahead or around: somebody lands there, if you are not about to */
  arrive(a) {
    const f = this.f, E = this.air.ends(a).filter(x => x.len > 1900); if (!E.length) return; const mine = this.lastEnd === a && this.end ? this.end : E[0], e = f.onGround ? E.reduce((p, q) => Math.abs(wrap180(q.hdg - f.hdg)) < Math.abs(wrap180(p.hdg - f.hdg)) ? q : p) : mine, L = WHO.filter(w => w[0] !== 'b742' && (e.len > 2300 || w[0][0] === 'b')), [la, lo] = destination(e.lat, e.lon, wrap360(e.hdg + 180), 14000); const S = this.stand(a); if (!S) return;
    return this.add(pick(L), { st: 'final', a, e, S, lat: la, lon: lo, alt: e.elev + 14300 * Math.tan(3 * D2R), hdg: e.hdg, gs: 72, gear: 1, d: 14000 });
  }
  stand(a) { const f = this.f; for (const k of [3, 2, 0]) { const s = this.air.stand(a, k, true); if (s && distance(s.lat, s.lon, f.lat, f.lon) > 75) return s; } return null; }
  /** the player has the runway, or is about to */
  held(e) { const f = this.f, s = bearing(e.lat, e.lon, f.lat, f.lon) - e.hdg, d = distance(e.lat, e.lon, f.lat, f.lon), al = d * Math.cos(s * D2R), cr = Math.abs(d * Math.sin(s * D2R)); return f.onGround ? cr < 75 && al > -260 && al < e.len + 200 : al > -13000 && al < e.len + 4000 && cr < 2500 && f.agl < 1500; }
  /** paint one of them now, while nobody minds a short pause, so that it can appear later without one */
  warm(w) { const [key, g] = this.make(w), m = g.a.C.U.m, r = this.e.renderer || this.e.r; if (r?.initTexture) for (const t of [m.map, m.roughnessMap, m.emissiveMap]) r.initTexture(t); this.drop({ key, g }); }
  tick(dt, e) {
    const f = this.f; if (!this.on) return; if (this.todo?.length) { if (this.wt === undefined && !f.onGround) while (this.todo.length) this.warm(this.todo.pop()); else if (f.onGround && f.gs < .5 && (this.wt = (this.wt ?? 3) - dt) < 0) { this.wt = 2.5; this.warm(this.todo.pop()); } } this.t -= dt; this.gt -= dt; const C = this.L.filter(q => q.st === 'cruise').length;
    if (this.t < 0) { this.t = 50 + R() * 110; if (C < (this.small ? 1 : 2) && f.agl > 1800 && !this.busy()) this.cruise(); }
    if (this.gt < 0) { this.gt = 20 + R() * 20; const a = this.air.near(f.lat, f.lon, 30000); if (a && !a.plan && a.b !== undefined && this.air.active.has(a.i) && !this.L.some(q => q.a0 === a || q.a === a) && !this.L.some(q => q.S) && !this.busy()) { const E = this.air.ends(a), x = E.find(q => this.held(q)); if (!x) this.arrive(a); } }
    for (const q of this.L) { this.move(q, dt); this.put(q, e); } this.L = this.L.filter(q => { const d = distance(q.lat, q.lon, f.lat, f.lon); if (d > (q.st === 'stand' ? 20000 : 95000) || q.end) { this.drop(q); return false; } return true; });
  }
  go(q, d) { [q.lat, q.lon] = destination(q.lat, q.lon, q.hdg, d); }
  move(q, dt) {
    const e = q.e; switch (q.st) {
      case 'cruise': { q.pitch = 2.2; q.bank *= 1 - dt; q.vs = 0; this.go(q, q.gs * dt); const f = this.f, d = distance(q.lat, q.lon, f.lat, f.lon); if (!q.said && d < 14000 && Math.abs(wrap180(bearing(f.lat, f.lon, q.lat, q.lon) - f.hdg)) < 100) { q.said = 1; const r = wrap360(bearing(f.lat, f.lon, q.lat, q.lon) - f.hdg), h = Math.round(r / 30) || 12, k = Math.round((q.alt - f.alt) / FT / 1000); this.say(`Traffic, ${h} o’clock, ${Math.max(1, Math.round(d / 1852))} miles, ${k ? Math.abs(k) + ' thousand feet ' + (k > 0 ? 'above' : 'below') : 'your height'}. ${/^[AEIO]/.test(q.w[4]) ? 'An' : 'A'} ${q.w[4]}.`); } break; }
      case 'final': { q.d -= q.gs * dt; const h = Math.max(0, q.d + 300) * Math.tan(3 * D2R); [q.lat, q.lon] = destination(e.lat, e.lon, wrap360(e.hdg + 180), q.d); const fl = sm(260, -300, q.d); q.vs = -q.gs * Math.tan(3 * D2R) * (1 - fl * .8); q.alt = e.elev + h * (1 - fl * .3); q.pitch = 3 + fl * 3; if (!q.told && q.d < 9000) { q.told = 1; this.say(`${q.call}, ${q.w[4]}, is landing ahead of you.`, 'tower'); } if (q.d < 2600 && q.d > 300 && this.held(e)) { q.st = 'around'; this.say(`${q.call}, go around, the runway is occupied.`, 'tower'); } if (q.d < -340) { q.st = 'roll'; q.alt = e.elev; q.vs = 0; } break; }
      case 'around': case 'climb': { q.vs = clamp(q.vs + dt * 3, -4, 11); q.alt += q.vs * dt; q.gs = Math.min(150, q.gs + dt * 1.2); q.pitch += (11 - q.pitch) * dt * .6; if (q.alt - e.elev > 500) { q.bank = Math.min(18, q.bank + dt * 4); q.hdg = wrap360(q.hdg + q.bank * .05 * dt); } this.go(q, q.gs * dt); if (q.alt - e.elev > 3500) { q.st = 'cruise'; q.said = 1; q.gs = 190; } break; }
      case 'roll': { q.pitch = Math.max(0, q.pitch - dt * 2); q.gs = Math.max(8, q.gs - dt * (q.gs > 30 ? 2.1 : 1.2)); this.go(q, q.gs * dt); if (q.gs <= 9) { const P = route(this.air, q.a, [q.lat, q.lon], [q.S.lat, q.S.lon], q.hdg); if (!P) { q.end = distance(q.lat, q.lon, this.f.lat, this.f.lon) > 3000; if (!q.end) q.gs = 0; break; } q.P = P; q.k = 0; q.st = 'in'; } break; }
      case 'in': case 'out': { const p = q.P[q.k]; if (!p) { if (q.st === 'in') { q.st = 'stand'; q.w0 = 150 + R() * 240; } else { q.st = 'line'; } q.gs = 0; break; } const d = distance(q.lat, q.lon, ...p), h = bearing(q.lat, q.lon, ...p), dh = wrap180(h - q.hdg), v = Math.abs(dh) > 25 ? 4.5 : 9; const f = this.f, df = distance(q.lat, q.lon, f.lat, f.lon), block = df < 110 && Math.abs(wrap180(bearing(q.lat, q.lon, f.lat, f.lon) - q.hdg)) < 50 || q.st === 'out' && q.k === q.P.length - 1 && this.held(e); q.gs += clamp((block ? 0 : v) - q.gs, -2.2 * dt, 1.1 * dt); q.hdg = wrap360(q.hdg + clamp(dh, -q.gs * 2.4 * dt, q.gs * 2.4 * dt)); this.go(q, q.gs * dt); if (d < (Math.abs(dh) > 60 ? 9 : 16)) q.k++; break; }
      case 'stand': { q.w0 -= dt; q.hdg += clamp(wrap180(q.S.hdg - q.hdg), -6 * dt, 6 * dt); if (q.w0 < 0) { const E = this.air.ends(q.a), o = q.e, [la, lo] = destination(o.lat, o.lon, o.hdg, 50), P = route(this.air, q.a, [q.lat, q.lon], [la, lo], null); void E; if (!P) { q.w0 = 600; break; } q.P = P; q.k = 0; q.st = 'out'; } break; }
      case 'line': { const dh = wrap180(e.hdg - q.hdg); if (Math.abs(dh) > 1.5) { q.gs = 3; q.hdg = wrap360(q.hdg + clamp(dh, -9 * dt, 9 * dt)); this.go(q, q.gs * dt); } else { q.gs = 0; if (!this.held(e)) { q.st = 'takeoff'; this.say(`${q.call}, cleared for take-off.`, 'tower'); } } break; }
      case 'takeoff': { q.hdg = e.hdg; q.gs += 2.1 * dt; if (q.gs > 70) q.pitch = Math.min(11, q.pitch + dt * 2.5); this.go(q, q.gs * dt); if (q.gs > 77) { q.st = 'climb'; q.vs = 1; } break; }
    }
  }
  put(q, e) { const c = e.camE, o = ecef(q.lat, q.lon, q.alt), b = enu(q.lat, q.lon), h = q.hdg * D2R, V = T.Vector3, F = new V(...[0, 1, 2].map(i => b.n[i] * Math.cos(h) + b.e[i] * Math.sin(h))), U = new V(...b.u), Z = new V(...[0, 1, 2].map(i => b.e[i] * Math.cos(h) - b.n[i] * Math.sin(h))), p = q.pitch * D2R, r = q.bank * D2R; const x = F.clone().multiplyScalar(Math.cos(p)).addScaledVector(U, Math.sin(p)), u0 = U.clone().multiplyScalar(Math.cos(p)).addScaledVector(F, -Math.sin(p)), y = u0.clone().multiplyScalar(Math.cos(r)).addScaledVector(Z, Math.sin(r)), z = Z.clone().multiplyScalar(Math.cos(r)).addScaledVector(u0, -Math.sin(r)); q.g.matrix.makeBasis(x, y, z).setPosition(o[0] - c[0], o[1] - c[1], o[2] - c[2]); q.g.matrixWorldNeedsUpdate = true; const d = Math.hypot(o[0] - c[0], o[1] - c[1], o[2] - c[2]); q.a1 = d; q.g.visible = d < 45000; if (q.g.visible) { q.g.a.far(d); q.g.a.update(e.night); } }
}
void R2D; void KT; void X;
