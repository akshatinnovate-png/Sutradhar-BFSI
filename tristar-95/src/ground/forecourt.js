// The approach to Sahar: link roads off the north road, one-way traffic up the departures ramp and along arrivals below it, drivers who pull in, unload and
// pull out again, and the car park in the hollow of the crescent with its solid block of black and yellow taxis.
import * as T from '../../lib/three.module.min.js';
import { Ink, R, mix, rng, kitMat } from './kit.js';
import { TG, P, polar, deck, sweep, foreMat, on } from './sahar.js';
import { signs, tag } from './signs.js';
import { MODELS, FAR } from './cars.js';
import { vehicle } from './city.js';
import { M as LM } from './lamps.js';
const { cx, cz } = TG, RR = TG.R, S = Math.sin, C = Math.cos, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), PI = Math.PI;
const north = z => 262 + 46 * S(z / 1000);
/** a road centre line in metre steps: [x, y, z, heading] */
class Track {
  constructor(K) { const c = new T.CatmullRomCurve3(K.map(p => new T.Vector3(...p)), false, 'centripetal'); const n = Math.ceil(c.getLength()); this.n = n; this.len = n; const q = c.getSpacedPoints(n); this.p = q.map(v => [v.x, v.y, v.z]); }
  at(s, l = 0) { const u = clamp(s, 0, this.n - .001), i = u | 0, f = u - i, a = this.p[i], b = this.p[i + 1]; let dx = b[0] - a[0], dz = b[2] - a[2]; const k = Math.hypot(dx, dz) || 1; dx /= k; dz /= k; return { x: mix(a[0], b[0], f) - dz * l, y: mix(a[1], b[1], f), z: mix(a[2], b[2], f) + dx * l, dx, dz, gr: (b[1] - a[1]) / k }; }
  near(x, z) { let b = 0, m = 1e9; for (let i = 0; i <= this.n; i += 2) { const p = this.p[i], d = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (d < m) { m = d; b = i; } } return b; }
}
const curve = (d, a, b, y) => R(26, t => { const f = mix(a, b, t), p = P(d, f); return [p[0], y(f), p[2]]; });
const M4 = new T.Matrix4(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), V = new T.Vector3(), ONE = new T.Vector3(1, 1, 1), ZERO = new T.Vector3(0, 0, 0), UP = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
/** instances that change between the full model and the stand-in with distance */
class Fleet {
  constructor(g, small) { this.g = g; this.L = {}; this.small = small; this.far = small ? 24 : 58; this.max = small ? 14 : 34; }
  add(k) { const K = this.L[k] = this.L[k] || { n: 0, c: [] }; const o = { k, x: 0, y: 0, z: 0, h: 0, p: 0, vis: true }; K.c.push(o); return o; }
  build() { const m = kitMat().std; for (const k in this.L) { const K = this.L[k], hi = MODELS[k] ? MODELS[k]().geo() : null, lo = vehicle(FAR[k] || k), N = K.c.length; const mk = (g, n) => { const i = new T.InstancedMesh(g, m, n); i.frustumCulled = false; i.castShadow = i.receiveShadow = true; i.count = 0; this.g.add(i); return i; }; K.max = this.small ? 10 : 44; K.hi = hi ? mk(hi, K.max) : null; K.lo = mk(lo, N); } }
  draw(cam) {
    for (const k in this.L) { const K = this.L[k]; let h = 0, l = 0, far = this.far; if (K.hi) { let n; do { n = 0; for (const o of K.c) if ((o.D = Math.hypot(o.x - cam.x, o.z - cam.z, o.y - cam.y)) < far) n++; if (n > K.max) far *= .85; } while (n > K.max); }
      for (const o of K.c) { if (!o.vis) continue; Q.setFromAxisAngle(UP, o.h); if (o.p) Q.multiply(Q2.setFromAxisAngle(Z, o.p)); M4.compose(V.set(o.x, o.y, o.z), Q, ONE); if (K.hi && o.D < far) K.hi.setMatrixAt(h++, M4); else K.lo.setMatrixAt(l++, M4); }
      if (K.hi) { K.hi.count = h; K.hi.instanceMatrix.needsUpdate = true; } K.lo.count = l; K.lo.instanceMatrix.needsUpdate = true; }
  }
}
export class Forecourt {
  constructor(sah, { lamps, small = false } = {}) {
    this.s = sah; this.g = new T.Group(); this.r = rng(1995); this.trees = []; this.palms = []; this.t = 0; this.small = small; this.B = new Ink(); this.L = new Ink(); this.lamps = lamps; this.fl = new Fleet(this.g, small); this.peds = []; this.horn = null; this.me = null;
    this.tracks(); this.links(); this.park(); this.verge(); this.fleet(); this.finish();
  }
  tracks() {
    const inn = [[north(900) - 4.6, 0, 900], [north(560) - 4.6, 0, 560], [north(330) - 4.6, 0, 330], [north(235) - 4.6, 0, 235], [257.5, 0, 184], [241, 0, 156]], out = [[241, 0, -88], [254, 0, -116], [north(-170) - 4.6, 0, -170], [north(-300) - 4.6, 0, -300], [north(-560) - 4.6, 0, -560], [north(-860) - 4.6, 0, -860]];
    this.U = new Track([...inn, ...curve(11.3, 1.30, -1.30, f => Math.abs(f) > TG.foot ? .02 : deck(f)), ...out]); this.D = new Track([...inn, ...curve(25.3, 1.22, -1.22, () => .02), ...out]);
  }
  links() {
    const B = this.B, AS = '#404040', w = 5.6; for (const T0 of [this.U, this.D]) for (const [a, b] of [[T0.near(262, 262), T0.near(...sel(P(T0 === this.U ? 11.3 : 25.3, 1.11)))], [T0.near(...sel(P(T0 === this.U ? 11.3 : 25.3, -1.11))), T0.near(254, -190)]]) { B.pen(AS, .97, 0, .4); for (let s = a; s < b; s += 2) { const p = T0.at(s), q = T0.at(s + 2), L = (o, k) => [o.x - o.dz * k, .035, o.z + o.dx * k]; B.quad(L(q, -w), L(p, -w), L(p, w), L(q, w)); } }
    function sel(p) { return [p[0], p[2]]; }
    B.pen(AS, .97, 0, .4); for (const s of [-1, 1]) sweep(B, [[31, .034], [5.6, .034]], Math.min(s * 1.115, s * 1.30), Math.max(s * 1.115, s * 1.30), 14);
    // stub islands with road signs where the link divides
    for (const [f, n] of [[1.20, 'gdep']]) on(B, 18.4, f, 0, () => { B.pen('#c99b1d', .7, 0, .9); for (let k = 0; k < 8; k++) B.pen(k % 2 ? '#c99b1d' : '#1b1a18', .7, 0, .9).box([0, .10, -3.5 + k], [1.4, .10, .5]); B.pen('#6d5a3a', .92, 0, .4).box([0, .205, 0], [1.25, .01, 3.8]); void n; });
  }
  park() {
    const { B, L, r } = this, inR = (x, z, m = 0) => Math.hypot(x - cx, z - cz) < RR - 37 - m && x < cx - 2 - m; B.pen('#404040', .97, 0, .4); // the half-moon of tarmac
    const n = 40, rad = RR - 36.3, A = R(n, t => { const a = -PI / 2 + PI * t; return [cx - rad * C(a), cz + rad * S(a)]; }); for (let i = 0; i < n; i++) B.quad([cx, .03, A[i][1]], [A[i][0], .03, A[i][1]], [A[i + 1][0], .03, A[i + 1][1]], [cx, .03, A[i + 1][1]]);
    B.pen('#a59c88', .88, 0, 1).box([cx + .2, .45, cz - 50], [.15, .45, rad - 50 + 0]).box([cx + .2, .45, cz + 50], [.15, .45, rad - 50]); for (const s of [-1, 1]) this.s.stop(0, cx + .2, cz + s * 50, .2, rad - 50);
    const line = (x, z, hx, hz) => B.pen('#9d998c', .5, 0, .9).quad([x - hx, .036, z - hz], [x - hx, .036, z + hz], [x + hx, .036, z + hz], [x + hx, .036, z - hz]); this.cars = [];
    // taxis, nose to tail in solid ranks on the south side
    for (let x = 166; x < 240; x += 4.45) { if ((x - 166) % 26.7 > 22.3) continue; for (let z = 58; z < 122; z += 1.92) { if (!inR(x, z, 3.4) || r() < .07) continue; this.cars.push(['taxi', x + (r() - .5) * .3, z + (r() - .5) * .12, PI + (r() - .5) * .03]); } }
    // private cars and visitors in bays on the north side
    const mk = ['ambWhite', 'ambWhite', 'padBlue', 'padCream', 'marWhite', 'marWhite', 'marRed', 'padGreen', 'ambGrey', 'ambBlack', 'padCream', 'taxi']; for (const x of [172, 177.6, 192, 197.6, 212, 217.6, 232]) for (let z = -48; z < 14; z += 2.55) { if (!inR(x, z, 3)) continue; const f = (x - 172) % 20 < 3 ? 0 : PI; line(x, z - 1.27, 2.4, .05); if (r() < .80) this.cars.push([mk[r() * mk.length | 0], x + (r() - .5) * .3, z + (r() - .5) * .2, f + (r() - .5) * .04]); }
    // airport coaches beside the middle avenue
    for (let i = 0; i < 4; i++) this.cars.push(['bus', 178 + i * 14, 48.5, PI]); for (let i = 0; i < 2; i++) this.cars.push(['lorry', 230, 20 - i * 40 - 20, PI / 2]);
    // central avenue: kerbed strips, pay booth with a striped pole
    for (const z of [22, 45]) { for (let x = 158; x < 240; x += 1) B.pen((x | 0) % 2 ? '#c99b1d' : '#1b1a18', .7, 0, .9).box([x + .5, .10, z], [.5, .10, .9]); B.pen('#6d5a3a', .92, 0, .4).box([199, .20, z], [40.8, .012, .72]); this.s.stop(0, 199, z, 41, .9); for (let x = 161; x < 240; x += 9.5) this.palms.push([x, z, .62 + r() * .2]); }
    const by = [cx - 4, 33.5]; B.pen('#e6dcc0', .8, 0, .9).box([by[0], 1.3, by[1]], [1.2, 1.3, 1.0]); B.pen('#a3231a', .6, 0, .7).box([by[0], 2.7, by[1]], [1.6, .10, 1.4]); B.pen('#1d2426', .1, .1).box([by[0] - 1.21, 1.6, by[1]], [.01, .4, .7]).box([by[0], 1.6, by[1] - 1.01], [.8, .4, .01]); tag(B, 'pay', [by[0] - 1.22, 2.3, by[1]], [0, 0, 1], [0, 1, 0], 1.8, .46); this.s.stop(0, by[0], by[1], 1.25, 1.05); B.pen('#d8d3c4', .5, .2, .6).box([by[0] - 1.6, .55, by[1] - 1.6], [.16, .55, .16]); for (let k = 0; k < 10; k++) B.pen(k % 2 ? '#b3141b' : '#e9e4d4', .5, 0, .5).box([by[0] - 1.6, 1.0 + k * .10, by[1] - 1.8 - k * .55], [.04, .05, .28]);
    for (const [x, z, n, a] of [[163, 60, 'taxip', 0], [178, 44, 'coach', 0]]) { B.pen('#8f9492', .4, .7, .8).rod([x, 0, z], [x, 3.0, z], .035, .035, 8); B.box([x, 2.75, z], [.02, .20, .84]); for (const s of [-1, 1]) tag(B, n, [x + s * .024, 2.75, z], [0, 0, -s], [0, 1, 0], 1.6, .36); void a; }
    // island trees that shade half the bays
    for (const x of [184.8, 204.8, 224.6]) for (let z = -46; z < 14; z += 10.2) if (inR(x, z, 4)) { this.trees.push([x, z, .82 + r() * .35]); B.pen('#a59c88', .88, 0, 1).turn([x, 0, z], [0, 1, 0], [[0, .75], [.32, .75], [.34, .60], [.26, .58], [.26, 0]], 12); this.s.stop(0, x, z, .76); } for (let i = 0; i < 9; i++) { const x = 160 + i * 9; if (inR(x, 53.5, 2)) { this.trees.push([x, 53.8, .8 + r() * .3]); this.s.stop(0, x, 53.8, .5); } }
    // floodlight masts, on the lattice the light shader uses
    for (let i = -2; i <= 1; i++) for (let j = -2; j <= 2; j++) { const x = cx - 62 + i * 44, z = cz + j * 40; if (Math.hypot(x - cx, z - cz) > 88 || x > cx + 2) continue; B.pen('#8f8b81', .92, 0, 1).turn([x, 0, z], [0, 1, 0], [[0, .55], [.5, .55], [.5, 0]], 16); B.pen('#7f8688', .5, .6, .9).turn([x, .5, z], [0, 1, 0], [[0, .16], [.05, .16], [14.4, .07], [14.4, 0]], 12); for (let k = 0; k < 4; k++) { const a = k * PI / 2 + .6, q = [x + C(a) * .7, 14.7, z + S(a) * .7]; B.bar([x, 14.5, z], q, .05); B.pen('#5b6062', .5, .5, .8).rbox(q, [.20, .10, .20], .04, 2); this.lamps?.add(q[0], q[1] - .1, q[2], '#ffb060', .8, LM.STREET); } this.s.stop(0, x, z, .6); }
  }
  verge() { const { r, B } = this; for (let i = 0; i < 24; i++) { const f = -1.02 + i * .0887, p = P(34.4, f); if (Math.abs(f) < .06) continue; this.trees.push([p[0], p[2], .95 + r() * .45]); this.s.stop(0, p[0], p[2], .5); } const hedge = new Ink(); void hedge; for (let i = 0; i < 190; i++) { const f = -1.08 + i * .01137, k = r(); B.pen(['#33451f', '#3d5226', '#2c3c1b'][k * 3 | 0], .92, 0, .2); on(B, 35.5, f, .1, () => B.rbox([0, .30 + r() * .05, 0], [.30 + r() * .06, .32 + r() * .06, .62], .16, 3)); } for (let i = -9; i <= 9; i++) if (Math.abs(i) > 0) this.s.stopP(0, 34.4, i * .118, 1.95, 6.0); for (let i = 0; i < 90; i++) { const x = 128 + r() * 122, z = r() < .5 ? 128 + r() * 86 : -146 + r() * 78, q = polar(x, z); if (q.d < 42 && Math.abs(q.f) < 1.36) continue; let ok = Math.abs(x - north(z)) > 17; for (const T0 of [this.U, this.D]) { const p = T0.at(T0.near(x, z)); if (Math.hypot(p.x - x, p.z - z) < 11) ok = false; } if (!ok || this.trees.some(t => Math.hypot(t[0] - x, t[1] - z) < 7)) continue; (r() < .6 ? this.trees : this.palms).push([x, z, .8 + r() * .5]); this.s.stop(0, x, z, .5); } }
  fleet() {
    const r = this.r, F = this.fl; for (const [k, x, z, h] of this.cars) { const o = F.add(k); o.x = x; o.y = .03; o.z = z; o.h = h; const bus = k === 'bus' || k === 'lorry'; this.s.stop(0, x, z, bus ? 4.7 : 2.0, bus ? 1.3 : .78, h); }
    this.mv = []; const mixU = ['taxi', 'taxi', 'taxiR', 'ambWhite', 'padBlue', 'marWhite', 'taxi', 'ambFlag', 'padCream', 'taxiR', 'marRed', 'ambBlack', 'taxi', 'ambWhite'], mixD = ['taxi', 'taxi', 'taxi', 'taxiR', 'bus', 'ambWhite', 'padGreen', 'marWhite', 'taxi', 'bus'];
    const mk = (tr, k, s, up) => { const o = F.add(k); this.mv.push({ o, tr, up, s, v: 8, l: up ? (r() < .6 ? 0 : 3.4) : (r() < .6 ? 0 : 3.4), tl: 0, st: 'go', wait: 0, slot: -1, vmax: 9 + r() * 4, want: r() < (up ? .75 : .6), len: k === 'bus' ? 9.6 : 4.2, id: this.mv.length, honk: 4 + r() * 30 }); const m = this.mv[this.mv.length - 1]; m.tl = m.l; return m; };
    const nU = this.small ? 14 : 24, nD = this.small ? 9 : 16; for (let i = 0; i < nU; i++) mk(this.U, mixU[i % mixU.length], this.U.len * (i + r() * .5) / nU, true); for (let i = 0; i < nD; i++) mk(this.D, mixD[i % mixD.length], this.D.len * (i + r() * .5) / nD, false);
    const slots = (tr, d, y, L) => L.map(f => { const p = P(d, f); return { s: tr.near(p[0], p[2]), f, by: -1 }; }); const fs = []; for (let f = .50; f > -.52; f -= 5.6 / 122) if (TG.gates.every(q => Math.abs(q - f) * RR > 4.6)) fs.push(f); this.slU = slots(this.U, 11.3, 0, fs); this.slD = slots(this.D, 25.3, 0, fs.filter((_, i) => i % 1 === 0));
    // some are already standing at the kerb when the player arrives
    for (const [L, SL] of [[this.mv.filter(m => m.up), this.slU], [this.mv.filter(m => !m.up && m.o.k !== 'bus'), this.slD]]) for (let i = 0; i < Math.min(SL.length, L.length * .5 | 0); i++) { const q = SL[(i * 5 + 2) % SL.length], m = L[i * 2 % L.length]; if (q.by >= 0 || m.slot >= 0) continue; q.by = m.id; m.slot = SL.indexOf(q); m.s = q.s; m.l = m.tl = -3.4; m.v = 0; m.st = 'stop'; m.wait = 6 + r() * 40; }
    this.zebra = { U: TG.gates.map(f => this.U.near(...((p) => [p[0], p[2]])(P(11.3, f)))), D: TG.gates.map(f => this.D.near(...((p) => [p[0], p[2]])(P(25.3, f)))) }; F.build();
  }
  /** anybody in the road ahead: the player or a walker, as distance along the track, or infinity */
  ahead(m) { let b = 1e9; const chk = (x, y, z) => { if (m.up ? y < 1.6 && Math.abs(polar(x, z).f) < 1 : y > 2) return; const c = m.o, dx = x - c.x, dz = z - c.z, fx = C(c.h), fz = -S(c.h), a = dx * fx + dz * fz, s = Math.abs(-dx * fz + dz * fx); if (a > 0 && a < 26 && s < 1.35 + a * .03) b = Math.min(b, a - m.len / 2); }; if (this.me) chk(this.me.x, this.me.y, this.me.z); for (const p of this.peds) if (p.road) chk(p.x, p.y, p.z); return b; }
  drive(dt) {
    for (const m of this.mv) {
      const SL = m.up ? this.slU : this.slD; let v = m.vmax, gap = 1e9; const on1 = Math.abs(m.tl - m.l) > .4; for (const n of this.mv) { if (n === m || n.tr !== m.tr) { if (n.tr === m.tr || n === m) continue; const same = m.s < 330 || m.s > m.tr.len - 560; if (!same) continue; } let d = n.s - m.s; if (n.tr !== m.tr && m.s > 330) d = (n.s - n.tr.len) - (m.s - m.tr.len); if (d <= 0 || d > 40) continue; const side = Math.min(Math.abs(n.l - m.l), Math.abs(n.l - m.tl), Math.abs(n.tl - m.l)); if (side < 2.1) gap = Math.min(gap, d - (n.len + m.len) / 2); }
      const cur = polar(m.o.x, m.o.z); const bend = Math.abs(cur.f) > .66 && cur.d < 60 && m.s > 100; if (bend) v = Math.min(v, 9.5); if (Math.abs(cur.f) < .62 && cur.d < 40) v = Math.min(v, m.up ? 6.8 : 8); const pd = this.ahead(m); if (pd < 24) { gap = Math.min(gap, pd + .6); if (pd < 9 && m.v < 4 && (m.honk -= dt * 6) < 0) { m.honk = 6 + this.r() * 10; this.horn?.(m.o, m.o.k); } } else if ((m.honk -= dt) < 0) { m.honk = 14 + this.r() * 40; if (Math.hypot(m.v) > 1) this.horn?.(m.o, m.o.k); }
      if (m.st === 'go' && m.want && m.slot < 0) { let q = -1; for (let i = 0; i < SL.length; i++) if (SL[i].by < 0 && SL[i].s > m.s + 26 && SL[i].s < m.s + 120 && this.r() < dt * .9) { q = i; break; } if (q >= 0) { SL[q].by = m.id; m.slot = q; } }
      if (m.slot >= 0 && m.st === 'go') { const d = SL[m.slot].s - m.s; if (d < 20) m.tl = -3.4; else if (d < 60 && m.l > 1) m.tl = 0; v = Math.min(v, Math.sqrt(Math.max(0, 2 * 1.7 * d)) + .05); if (d < .25 && m.v < .6) { m.v = 0; m.st = 'stop'; m.wait = 14 + this.r() * 34; m.fresh = 1; } }
      if (m.st === 'stop') { v = 0; m.wait -= dt; if (m.wait < 0) { let ok = true; for (const n of this.mv) if (n !== m && n.tr === m.tr && n.l > -2 && n.l < 2 && n.s > m.s - 17 && n.s < m.s + 9) ok = false; if (ok) { m.st = 'out'; m.tl = 0; SL[m.slot].by = -1; m.slot = -1; m.want = false; } } }
      if (m.st === 'out' && Math.abs(m.l) < .3) m.st = 'go'; if (m.st === 'go' && m.slot < 0 && cur.d < 40 && Math.abs(cur.f) > .75 && cur.f < 0 && m.tl > 0) m.tl = 0; if (m.st === 'go' && m.slot < 0 && m.up && m.v < 3 && gap < 8 && m.l < 1 && Math.abs(cur.f) < .55) { let ok = true; for (const n of this.mv) if (n !== m && n.tr === m.tr && n.l > 1.7 && Math.abs(n.s - m.s) < 9) ok = false; if (ok) m.tl = 3.4; }
      const safe = Math.max(0, gap - 1.5); v = Math.min(v, Math.sqrt(2 * 2.6 * safe) * .9); const a = clamp((v - m.v) * 1.8, -5.5, 1.7); m.v = Math.max(0, m.v + a * dt); m.s += m.v * dt; const dl = clamp(m.tl - m.l, -1, 1) * Math.min(1.5, .32 * m.v) * dt; m.l += dl; m.dl = (m.dl || 0) * .9 + (dl / (dt || 1)) * .1; if (m.s > m.tr.len - 3) { m.s = 1 + this.r() * 4; m.want = this.r() < .75; m.st = 'go'; m.slot = -1; m.l = m.tl = 0; } void on1;
      const wide = clamp(Math.abs(cur.f) < 1.28 && cur.d < 60 && cur.d > 0 ? 1 : 0), q = m.tr.at(m.s, m.l), o = m.o; m.k = (m.k ?? 1) + (wide - (m.k ?? 1)) * Math.min(1, dt * 2); o.x = q.x; o.z = q.z; o.y = q.y + .005; const pit = a * -.006; o.h = Math.atan2(-q.dz, q.dx) - Math.atan2(m.dl || 0, Math.max(2, m.v)); o.p = Math.atan(q.gr) + pit;
    }
  }
  finish() { const m = new T.Mesh(this.B.geo(), this.s.mat); m.castShadow = m.receiveShadow = true; this.g.add(m); this.drive(.01); this.fl.draw({ x: 0, y: 0, z: 0 }); void foreMat; void signs; }
  night(n) { this.n = n; }
  tick(dt, cam) { this.t += dt; const near = !cam || (cam.x > 40 && cam.x < 420 && Math.abs(cam.z) < 500 && cam.y < 120); if (!near) { if ((this.sk = (this.sk || 0) + dt) < .5) return; dt = Math.min(this.sk, .1); this.sk = 0; } this.drive(Math.min(dt, .1)); if (cam) { this.cam = cam; this.fl.draw(cam); } }
}
void ZERO;
