// The turnaround. Opening a cargo door at the stand wakes this up: it asks whether the aircraft is about to leave or has just landed, fills or empties
// the holds accordingly, and sends out loaders, tugs with container dollies, a lorry and the ramp crew. Everyone follows small scripted routines written as
// generators, so the whole scene runs on simulation time and speeds up with it.
// Ops frame: the airframe's axes (X forward, Z starboard) with y = 0 on the concrete.
import * as T from '../../lib/three.module.min.js';
import { mesh, Ink, rng, mix, sync } from './kit.js';
import { ld3, containerLoader, tug, dolly, beltLoader, cart, lorry, clutter, Path } from './vehicles.js';
import { library, stack } from './luggage.js';
import { CARGO, SLOTS, BAY, skinZ, Holds } from '../aircraft/hold.js';
import { S0, Y0 } from '../aircraft/shape.js';
import { People, Person, POSE } from '../aircraft/people.js';
const sm = t => t * t * (3 - 2 * t), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), X = s => S0 - s, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), LANE = 9.36, DECK = .535;
/** one member of the ramp crew */
class Hand {
  constructor(ops, name, opt, x, z, y = 0, yaw = 0) { this.o = ops; this.p = new Person(ops.people, name, { shells: 8, ...opt }); ops.g.add(this.p.g); this.x = x; this.z = z; this.y = y; this.yaw = yaw; this.ph = Math.random(); this.k = Math.random() * 9; this.t = 0; this.want = null; this.sp = 0; this.busy = 0; this.home = [x, z, yaw]; }
  update(dt) { this.t += dt; const g = this.p.g; g.position.set(this.x, this.y, this.z); g.rotation.y = this.yaw; const w = this.want ? this.want(this) : this.sp > .02 ? POSE.walk(this.ph, clamp(this.sp / 1.35, .35, 1)) : POSE.idle(this.t, this.k); this.p.update(Math.min(dt, .1), w, { rate: this.fast || 9 }); }
  turn(a, dt, r = 5) { this.yaw += clamp(wrap(a - this.yaw), -r * dt, r * dt); }
  *go(x, z, { v = 1.35, back = false, face = null, pose = null } = {}) { this.want = pose; for (;;) { const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz), dt = this.o.dt, st = Math.min(d, v * dt); if (d < .015) break; this.sp = v; this.ph += st / (1.36 * clamp(v / 1.35, .45, 1)) * (back ? -1 : 1); this.x += dx / d * st; this.z += dz / d * st; this.turn(face ?? Math.atan2(-dz, dx) + (back ? Math.PI : 0), dt); yield; } this.sp = 0; if (face !== null) yield* this.face(face); if (pose) this.want = null; }
  *face(a) { while (Math.abs(wrap(a - this.yaw)) > .03) { this.turn(a, this.o.dt, 4); yield; } }
  dispose() { this.p.dispose(); }
}
const pushing = h => { const w = POSE.walk(h.ph, h.sp > .02 ? clamp(h.sp / 1.0, .3, .8) : .0); return POSE.push(w); };
const carrying = h => POSE.carry(h.sp > .02 ? POSE.walk(h.ph, .8) : POSE.idle(h.t, h.k), { w: h.w || .24, h: 1.0 });
export class GroundOps {
  /** ac: TriStar. hooks: ask(cb) shows the takeoff / landing question, say(text) prints a line, gate() returns null or the reason the doors stay shut */
  constructor(ac, { base = 'data/', people = null, ask = null, say = () => { }, gate = () => null } = {}) { this.ac = ac; this.base = base; this.people = people; this.ask = ask; this.say = say; this.gate = gate; this.holds = new Holds(ac); this.g = new T.Group(); ac.g.add(this.g); this.h = 5.05; this.jobs = []; this.hands = []; this.cont = []; this.mode = null; this.crew = {}; this.dt = 0; this.bags = []; this.R = rng(41); this.cache = {}; }
  // ------------------------------------------------ doors
  door(name) { return this.ac.cargo.find(d => d.name === name); }
  /** press on a door: returns a message for the player */
  toggle(name) {
    const d = this.door(name); if (d.target) { if (this.crew[name]?.busy) return this.msg('The crew is still working at this door.'); d.target = 0; this.leave(name); return this.msg(d.label + ' closing.'); } const no = this.gate(); if (no) return this.msg(no);
    d.target = 1; this.msg(d.label + ' opening.'); if (this.mode) this.start(name); else { this.pending = name; if (this.ask) this.ask(m => this.begin(m)); } return d.label;
  }
  msg(t) { this.say(t); return t; }
  /** answer to the question: 'departure' loads the empty holds, 'arrival' finds them full and empties them */
  begin(mode) { this.mode = mode; this.fill(mode === 'arrival'); this.say(mode === 'arrival' ? 'Arrival. Holds full, unloading.' : 'Departure. Holds empty, loading.'); for (const d of this.ac.cargo) if (d.target) this.start(d.name); }
  /** aircraft moved off the stand: clear the ramp */
  reset() { this.jobs = []; for (const h of this.hands) h.dispose(); this.hands = []; this.g.clear(); for (const c of this.cont) c.g.removeFromParent(); this.cont = []; for (const b of this.bags) b.m.removeFromParent(); this.bags = []; this.crew = {}; this.mode = null; for (const d of this.ac.cargo) d.target = 0; this.props = null; this.tail = this.lanes = 0; }
  get active() { return !!this.mode || this.ac.cargo.some(d => d.open > 0); }
  // ------------------------------------------------ containers and bags
  box(i) { const v = [2, 0, 1, 2, 0, 2, 1, 2][i % 8], key = v + '/' + i % 8; const m = this.cache[key] || (this.cache[key] = ld3(v, i % 8 * 7 + 3, i % 8)); const c = m.clone(); c.traverse(o => { if (o.isMesh) o.onBeforeRender = sync; }); return c; }
  add(i, dir) { const g = this.box(i); this.g.add(g); const c = { g, dir, i, x: 0, y: 0, z: 0, k: 1, put(x, y, z) { c.x = x; c.y = y; c.z = z; g.position.set(x, y, z - 1.0035 * dir * c.k); g.rotation.y = dir > 0 ? 0 : Math.PI; g.scale.z = c.k; } }; this.cont.push(c); return c; }
  slotAt(s) { return [X(s.s), this.h + BAY[s.bay].fl + Y0, s.dir * 1.0035 * s.k + s.z0]; }
  fill(full) { for (const c of this.cont) c.g.removeFromParent(); this.cont = []; this.slots = {}; for (const b of ['fwd', 'aft']) this.slots[b] = SLOTS[b].map((s, i) => { let c = null; if (full) { c = this.add(i + (b === 'aft' ? 5 : 0), s.dir); c.k = s.k; c.put(...this.slotAt(s)); } return { ...s, c }; }); for (const b of this.bags) b.m.removeFromParent(); this.bags = []; this.bulkPlan = stack([X(38.7), X(37.72)], [0, 1.05], [-1.15, 1.15], 11, { max: 22, fill: 1, inside: (x, y, z, a, h, c) => { const s = S0 - x, w = skinZ(s, BAY.bulk.fl + y) - .13; return Math.abs(z) + c / 2 < w; } }); if (full) this.bulkPlan.forEach(p => { const b = this.bag(p.b); this.stow(b, p); b.at = 'hold'; b.plan = p; }); }
  bag(b) { const m = mesh(b.ink); const g = new T.Group(); g.add(m); this.g.add(g); const o = { m: g, in: m, b, h: b.size[1] }; this.bags.push(o); return o; }
  pose(o, p, x, y, z, ry = 0) { const lay = p?.lay; o.in.rotation.x = lay ? Math.PI / 2 : 0; o.in.position.set(0, lay ? o.b.size[2] / 2 : 0, lay ? -o.b.size[1] / 2 : 0); o.m.position.set(x, y, z); o.m.rotation.y = ry; }
  stow(o, p) { this.pose(o, p, p.x, p.y + this.h + BAY.bulk.fl + Y0, p.z, p.ry); }
  // ------------------------------------------------ scheduler
  *wait(t) { while (t > 0) { t -= this.dt; yield; } }
  *tween(d, f) { let t = 0; while (t < d) { t += this.dt; f(sm(clamp(t / d))); yield; } }
  *slide(c, x, y, z, v = .42) { const a = [c.x, c.y, c.z], d = Math.hypot(x - a[0], y - a[1], z - a[2]); if (d > .001) yield* this.tween(d / v + .4, t => c.put(mix(a[0], x, t), mix(a[1], y, t), mix(a[2], z, t))); }
  *par(...G) { let live = G; while (live.length) { live = live.filter(g => !g.next().done); if (live.length) yield; } }
  *until(f) { while (!f()) yield; }
  job(g) { this.jobs.push(g); }
  hand(name, opt, x, z, y, yaw) { const h = new Hand(this, name, opt, x, z, y, yaw); this.hands.push(h); return h; }
  async start(name) { if (!this.people) { this.loading = this.loading || People.load(this.base); this.people = await this.loading; } if (this.crew[name] || !this.mode || !this.door(name).target) return; const cr = this.crew[name] = { busy: 1, name }; if (!this.props) { this.props = clutter((s, z) => [X(s), z]); this.g.add(this.props); } this.job(name === 'bulk' ? this.bulk(cr) : this.lower(cr, name)); }
  leave(name) { const cr = this.crew[name]; if (cr && cr.go) this.job(cr.go()); delete this.crew[name]; }
  update(dt) { this.dt = Math.min(dt, .5); this.g.position.y = -this.h; if (this.active || this.jobs.length) { const J = this.jobs; this.jobs = []; const live = J.filter(j => !j.next().done); this.jobs = live.concat(this.jobs); /* routines may start others while they run */ for (const h of this.hands) h.update(this.dt); } this.holds.update(dt); }
  // ------------------------------------------------ vehicles
  drive(v, path, s, dir = 1) { const a = path.at(s); v.g.position.x = a[0]; v.g.position.z = a[1]; v.g.rotation.y = -a[2] + (dir < 0 ? Math.PI : 0); return a; }
  /** containers forward and centre: bridge loader fed by dolly trains */
  *lower(cr, bay) {
    const d = this.door(bay), sc = (d.s0 + d.s1) / 2, xc = X(sc), fl = this.h + BAY[bay].fl + Y0, sill = fl - .02, zs = skinZ(sc, d.y0), zo = zs + .02, L = cr.L = containerLoader(), g = L.g, arr = this.mode === 'arrival'; this.g.add(g); g.rotation.y = Math.PI / 2; L.HB(1.05); L.HD(DECK); const zAt = x => zo - x, zBr = zAt(L.x.bridge), za = zAt(L.x.a), zb = zAt(L.x.b), out = z => { g.position.set(xc, 0, z); };
    const op = cr.op = this.hand('loader2', {}, 0, 0, 0, 0), seatOp = () => { op.x = g.position.x + L.stand[1]; op.z = g.position.z - L.stand[0]; op.y = L.hb - .03; op.yaw = Math.PI / 2; }; op.want = h => POSE.operate(h.t, h.k); out(zo + 26); seatOp();
    const A = cr.A = this.hand('loader', {}, xc + 2.1, 26, 0, Math.PI / 2), B = cr.B = this.hand(bay === 'fwd' ? 'loader2' : 'loader', { palette: { shirt: ['#c4581c', .9], collar: ['#c4581c', .9] } }, xc - 2.1, 27.5, 0, Math.PI / 2);
    this.job(A.go(xc + 1.9, LANE + 1.9)); this.job(B.go(xc - 2.6, LANE - 1.2));
    // creep in, stop short, line up, dock when the door is out of the way
    yield* this.tween(15, t => { out(mix(zo + 26, zo + 3.2, t)); seatOp(); }); yield* this.until(() => d.open > .97); yield* this.wait(1.5); yield* this.tween(12, t => { L.HB(mix(1.05, sill, t)); seatOp(); }); yield* this.tween(8, t => { out(mix(zo + 3.2, zo, t)); seatOp(); });
    cr.go = () => this.pull(cr, L, op, out, seatOp, zo, arr); const HB = L.hb, S = this.slots[bay];
    // aft-most rows first when loading, reverse when unloading
    const order = bay === 'fwd' ? [10, 11, 8, 9, 6, 7, 0, 1, 4, 5, 2, 3] : [6, 4, 5, 0, 1, 2, 3], seq = arr ? [...order].reverse() : order; const ent = s => clamp(X(s.s), X(d.s1 - .83), X(d.s0 + .83)); L.lvl = v => { L.HD(v); };
    const path = this.lane(bay), sD = path.near(xc, LANE);
    /** a handler walks the container along by its outboard face */
    const shove = function* (o, h, c, to, y, inward) { const f = inward ? Math.PI / 2 : -Math.PI / 2, off = inward ? 1.62 : -1.62; yield* h.go(c.x + .2, c.z + off, { face: f }); h.want = pushing; yield* o.wait(.5); const z0 = c.z, x0 = c.x, dd = Math.abs(to - z0); let t = 0; const T0 = dd / .55 + .5; while (t < T0) { t += o.dt; const u = sm(clamp(t / T0)), z = mix(z0, to, u); h.sp = .55; h.ph += o.dt * .42; h.z = z + off; c.put(x0, y(), z); yield; } h.sp = 0; h.want = null; yield* o.wait(.2); };
    let n = 0; while (n < seq.length) {
      if (bay === 'aft' && this.tail) { this.say('Container train is waiting for the belt loader to clear the lane.'); yield* this.until(() => !this.tail); } if (bay === 'aft') this.lanes = (this.lanes || 0) + 1; const pair = seq.slice(n, n + 2).map(i => S[i]); n += 2; const tr = cr.tr = this.train(path); tr.bay = bay; if (!arr) pair.forEach((s, i) => { const c = s.c = this.add((bay === 'aft' ? 5 : 0) + S.indexOf(s), s.dir); c.k = s.k; tr.load[i] = c; }); tr.at(-6);
      if (!arr) { // ---- loading
        yield* this.par(this.run(tr, sD + 0, 4.2), (function* (o) { if (L.hm > DECK + .01) yield* o.tween(14, t => L.lvl(mix(HB, DECK, t))); })(this)); const [s1, s2] = pair;
        const take = function* (o, i, z) { const c = tr.load[i]; if (!c) return; tr.load[i] = null; yield* shove(o, A, c, z, () => DECK, true); }; yield* take(this, 0, pair.length > 1 ? za : zb); if (pair.length > 1) { yield* A.go(A.x, LANE + 1.9); yield* this.run(tr, sD + tr.P, 1.2); yield* take(this, 1, zb); } yield* A.go(xc + 2.2, LANE + 1.6); this.job(this.off(tr, path));
        const cs = pair.map(s => s.c), lift = v => { L.lvl(v); for (const c of cs) if (!c.in) c.put(c.x, v, c.z); }; yield* this.tween(17, t => lift(mix(DECK, HB, t)));
        for (const [i, s] of pair.entries()) { const c = s.c; if (i) yield* this.slide(c, c.x, HB, za); yield* this.slide(c, c.x, HB, zBr, .4); const x0 = ent(s), p = this.slotAt(s); if (Math.abs(x0 - c.x) > .02) yield* this.slide(c, x0, HB, zBr, .3); yield* this.slide(c, x0, p[1], p[2], .36); c.in = true; yield* this.slide(c, p[0], p[1], p[2], .34); }
      } else { // ---- unloading
        const cs = []; if (L.hm < HB - .01) yield* this.tween(14, t => L.lvl(mix(DECK, HB, t))); for (const [i, s] of pair.entries()) { const c = s.c; if (!c) continue; s.c = null; const x0 = ent(s); yield* this.slide(c, x0, c.y, c.z, .34); yield* this.slide(c, x0, HB, zBr, .36); if (Math.abs(x0 - xc) > .02) yield* this.slide(c, xc, HB, zBr, .3); yield* this.slide(c, xc, HB, za, .4); if (!i) yield* this.slide(c, xc, HB, zb, .4); cs.push(c); }
        yield* this.par(this.run(tr, sD, 4.2), this.tween(17, t => { const v = mix(HB, DECK, t); L.lvl(v); for (const c of cs) c.put(c.x, v, c.z); })); for (const [i, c] of cs.entries()) { if (i) { yield* B.go(B.x, za - .2); yield* this.run(tr, sD + tr.P, 1.2); } yield* this.shoveOut(B, c, LANE, zb); tr.load[i] = c; tr.at(tr.s); } yield* B.go(xc - 2.6, LANE - 1.2); this.job(this.off(tr, path));
      }
    }
    cr.busy = 0; this.say(d.label + (arr ? ': hold empty.' : ': hold loaded.') + ' You can close it.'); if (!arr) yield* this.tween(14, t => L.lvl(mix(HB, DECK, t)));
  }
  *shoveOut(h, c, to, zb) { yield* h.go(c.x - .2, h.z); yield* h.go(c.x - .2, Math.min(c.z - 1.62, zb - 1.62 + .0), { face: -Math.PI / 2 }); h.y = 0; h.want = pushing; const z0 = c.z, T0 = Math.abs(to - z0) / .55 + .5; let t = 0; while (t < T0) { t += this.dt; const z = mix(z0, to, sm(clamp(t / T0))); h.sp = .55; h.ph += this.dt * .42; h.y = DECK * clamp((LANE - 1.0 - (z - 1.62)) / .01); h.z = z - 1.62; c.put(c.x, DECK, z); yield; } h.sp = 0; h.want = null; yield* h.go(h.x - 2.0, h.z); h.y = 0; }
  *pull(cr, L, op, out, seat, zo) { for (const h of [cr.A, cr.B]) this.job(h.go(h.x, 34)); yield* this.tween(6, t => { out(mix(zo, zo + 3.2, t)); seat(); }); const a = L.hb, b = L.hm; yield* this.tween(10, t => { L.HB(mix(a, 1.05, t)); L.HD(mix(b, DECK, t)); seat(); }); yield* this.tween(14, t => { out(mix(zo + 3.2, zo + 34, t)); seat(); }); L.g.removeFromParent(); for (const h of [cr.A, cr.B, op]) { h.dispose(); this.hands = this.hands.filter(q => q !== h); } }
  /** the lane past the loader: in from the terminal side, forward along the fuselage, away again */
  lane(bay) { return this[bay + 'P'] || (this[bay + 'P'] = new Path((bay === 'fwd' ? [[20.6, 52], [20.6, 34], [20.6, 20], [20.3, 14.6], [19.0, 10.9], [16.6, LANE + .04], [14, LANE], [10.4, LANE], [7.6, 10.4], [5.4, 13.6], [4.8, 20], [4.8, 34], [4.8, 52]] : [[41.5, 52], [41.5, 34], [41.5, 20], [41.0, 14.6], [39.4, 10.9], [36.6, LANE + .04], [33.4, LANE], [29.5, LANE], [27.4, 10.6], [27.0, 14], [27.0, 20], [27.0, 34], [27.0, 52]]).map(([s, z]) => [X(s), z]))); }
  /** tug and two dollies; s is the arc length of the first dolly's centre */
  train(path) {
    const o = { tug: tug(), D: [dolly(), dolly()], load: [null, null], P: 2.92, s: 0 }, d = this.hand('loader', { palette: { shirt: ['#3a4a34', .92], collar: ['#3a4a34', .92] } }, 0, 0, 0, 0); this.g.add(o.tug.g, ...o.D.map(q => q.g)); let st = 0; d.fast = 14; d.want = h => POSE.drive({}, h.p.rig, h.t, { st, c: .70, d: .72 }); o.drv = d;
    o.at = s => { o.s = s; const t = s + 1.93 + 1.60, a = this.drive(o.tug, path, t); const c = Math.cos(a[2]), n = Math.sin(a[2]), S = o.tug.seat; d.x = a[0] + c * (S[0] - .10) - n * S[2]; d.z = a[1] + n * (S[0] - .10) + c * S[2]; d.y = .30; d.yaw = -a[2]; const b = path.at(t + .8), w = wrap(b[2] - a[2]); st += (clamp(w * 3, -1.2, 1.2) - st) * .1; o.D.forEach((q, i) => { this.drive(q, path, s - i * o.P); const e = o.load[i]; if (e) { e.put(q.g.position.x, DECK, q.g.position.z); if (Math.abs(q.g.rotation.y) > .001) { e.g.rotation.y = q.g.rotation.y + (e.dir > 0 ? 0 : Math.PI); const v = new T.Vector3(0, 0, -1.0035 * e.k * e.dir).applyAxisAngle(new T.Vector3(0, 1, 0), q.g.rotation.y); e.g.position.set(q.g.position.x + v.x, DECK, q.g.position.z + v.z); } } }); }; return o;
  }
  *run(tr, to, v) { const a = tr.s, d = to - a; if (Math.abs(d) < .01) return; yield* this.tween(Math.abs(d) / v + 1.2, t => tr.at(mix(a, to, t))); }
  *off(tr, path) { yield* this.run(tr, path.len + 4, 4.4); if (tr.bay === 'aft') this.lanes--; tr.tug.g.removeFromParent(); for (const q of tr.D) q.g.removeFromParent(); tr.drv.dispose(); this.hands = this.hands.filter(h => h !== tr.drv); for (const c of tr.load) if (c) { c.g.removeFromParent(); this.cont = this.cont.filter(q => q !== c); } }
  /** loose bags at the tail: lorry, belt loader and two men */
  *bulk(cr) {
    if (this.crew.aft?.busy || this.lanes) { this.say('The belt loader is waiting for the centre hold to finish: both need the same lane.'); yield* this.until(() => !this.crew.aft?.busy && !this.lanes); } this.tail = 1; const d = this.door('bulk'), sc = (d.s0 + d.s1) / 2, xc = X(sc), arr = this.mode === 'arrival', zs = skinZ(sc, d.y0), sill = this.h + d.y0 + Y0, bl = cr.bl = beltLoader(), Lr = cr.lorry = lorry(5, false), zo = zs + .12; this.g.add(bl.g, Lr.g); bl.g.rotation.y = Math.PI / 2; bl.tip(1.9); bl.g.position.set(xc, 0, zo + 24); const zt = zo + 7.45, lz = zt + 2.05 + 3.80, lx = xc + 1.35; Lr.g.rotation.y = -Math.PI / 2; const Lpos = (x, z) => Lr.g.position.set(x, 0, z); Lpos(lx, 58);
    const bed = 1.07, inLorry = (p, o) => { const a = Lr.g.position; this.pose(o, p, a.x - p.z, bed + p.y, a.z + p.x, p.ry - Math.PI / 2); }, seqL = [...this.bulkPlan].reverse(), lp = stack([-3.66, -1.5], [0, 1.2], [-1.08, 1.08], 23, { max: seqL.length, list: (arr ? seqL : [...seqL]).map(p => p.b) }), lpOf = new Map(seqL.map((p, i) => [p, lp[i]])); let load = []; if (!arr) this.bulkPlan.forEach((p, i) => { const o = this.bag(p.b); o.plan = p; o.lp = lpOf.get(p); load.push(o); }); const ride = () => load.forEach(o => inLorry(o.lp, o));
    // the lorry backs up while the belt drives in
    const A = cr.A = this.hand('loader', { palette: { shirt: ['#7c2f22', .92], collar: ['#7c2f22', .92] } }, xc + 1.1, 30, 0, Math.PI / 2), B = cr.B = this.hand('loader2', {}, xc - 1.6, 31, 0, Math.PI / 2); this.job(A.go(xc + 1.3, zt + 1.0)); this.job(B.go(xc - 1.5, zt - 3.2, {}));
    yield* this.par(this.tween(15, t => { bl.g.position.z = mix(zo + 24, zo + 2.6, t); }), (function* (o) { yield* o.wait(5); yield* o.tween(15, t => { Lpos(lx, mix(58, lz, t)); ride(); }); yield* o.tween(2.5, t => { Lr.tail.rotation.z = 2.75 * t; }); })(this)); yield* this.until(() => d.open > .97); yield* this.tween(6, t => bl.tip(mix(1.9, sill + .05, t))); yield* this.tween(5, t => { bl.g.position.z = mix(zo + 2.6, zo, t); }); B.want = h => POSE.operate(h.t, h.k); this.job(B.face(0));
     const on = t => { const [x, y] = bl.at(t); return [xc, y, zo - x]; }; let run = 0, live = 0; this.job((function* (o) { while (bl.g.parent) { if (run) bl.run(run * o.dt * .55); yield; } })(this));
    const belt = function* (o, b, up) { live++; const T0 = 13; let t = 0; while (t < T0) { t += o.dt; run = up ? 1 : -1; const u = clamp(t / T0), p = on(up ? mix(.06, .97, u) : mix(.97, .06, u)); o.pose(b, { lay: 1 }, p[0], p[1], p[2], 0); b.m.rotation.x = up ? bl.an : bl.an; yield; } live--; if (!live) run = 0; b.m.rotation.x = 0; };
    const hop = function* (o, b, to, dur = 1.6) { const a = [b.m.position.x, b.m.position.y, b.m.position.z], r0 = b.m.rotation.y; yield* o.tween(dur, t => { b.m.position.set(mix(a[0], to[0], t), mix(a[1], to[1], t) + Math.sin(t * Math.PI) * .10, mix(a[2], to[2], t)); b.m.rotation.y = r0 + wrap((to[3] ?? 0) - r0) * t; }); };
    const hold = (h, b, y = .98) => { const c = Math.cos(h.yaw), s = Math.sin(h.yaw); h.w = Math.min(.34, b.b.size[0] / 2 + .01); this.pose(b, { lay: 1 }, h.x + c * .42, y - b.b.size[2] / 2, h.z - s * .42, h.yaw + Math.PI / 2); };
    const carry = function* (o, h, b, x, z, f) { const g = h.go(x, z, { pose: carrying, face: f, v: 1.1 }); while (!g.next().done) { hold(h, b); yield; } h.want = carrying; };
    const lift = function* (o, h, b, from, up) { const y0 = from; h.w = Math.min(.34, b.b.size[0] / 2 + .01); const P = u => POSE.stoop(POSE.idle(h.t, h.k), clamp((1.0 - mix(y0, 1.0, u)) / .65), { y: Math.max(.35, y0), w: h.w }); yield* o.tween(up ? .8 : .9, t => { const u = up ? t : 1 - t; h.want = () => P(u); hold(h, b, mix(y0 + b.b.size[2] / 2, .98, u)); }); h.want = up ? carrying : null; };
    const foot = on(.06), fz = foot[2] + .55; const N = this.bulkPlan.length; let done = 0;
    if (!arr) { const Q = seqL.slice().reverse().map(p => load.find(o => o.plan === p)); for (const b of Q) { const bx = b.m.position.x; yield* A.go(clamp(bx, lx - .8, lx + .8), zt + 1.72, { face: -Math.PI / 2, v: 1.4 }); A.want = h => POSE.carry(POSE.idle(h.t, h.k), { h: 1.18, r: .5, w: .28, lean: .22 }); yield* this.wait(.45); load = load.filter(q => q !== b); const g = [A.x, .98 - b.b.size[2] / 2, A.z + .42, -Math.PI / 2 + Math.PI / 2]; yield* hop(this, b, g, .8); A.want = carrying; yield* carry(this, A, b, xc + .02, fz + .32, Math.PI / 2); yield* lift(this, A, b, foot[1], false); b.m.position.set(...foot); A.want = null; this.job((function* (o) { yield* belt(o, b, true); const p = b.plan; yield* hop(o, b, [xc, o.h + BAY.bulk.fl + Y0 + .02, .8, p.ry], 1.6); o.pose(b, p, b.m.position.x, b.m.position.y, b.m.position.z, b.m.rotation.y); yield* hop(o, b, [p.x, p.y + o.h + BAY.bulk.fl + Y0, p.z, p.ry], 2.2); done++; })(this)); } }
    else { const Q = seqL.map(p => this.bags.find(b => b.plan === p)); let i = 0; for (const b of Q) { b.at = ''; const k = i++; const go = (function* (o) { yield* hop(o, b, [xc, o.h + BAY.bulk.fl + Y0 + .05, .8, 0], 2.2); o.pose(b, { lay: 1 }, b.m.position.x, b.m.position.y, b.m.position.z, 0); yield* hop(o, b, on(.97), 1.4); yield* belt(o, b, false); b.down = true; })(this); this.job(go); yield* this.until(() => b.down); yield* A.go(xc + .02, fz + .32, { face: Math.PI / 2, v: 1.4 }); yield* lift(this, A, b, foot[1], true); const c = lpOf.get(b.plan); void k; yield* carry(this, A, b, clamp(lx - c.z, lx - .8, lx + .8), zt + 1.72, -Math.PI / 2); A.want = h => POSE.carry(POSE.idle(h.t, h.k), { h: 1.18, r: .5, w: .28, lean: .22 }); yield* hop(this, b, [Lr.g.position.x - c.z, bed + c.y, Lr.g.position.z + c.x, c.ry - Math.PI / 2], .9); b.lp = c; inLorry(c, b); load.push(b); A.want = null; done++; } }
    yield* this.until(() => done >= N); cr.busy = 0; this.say(d.label + (arr ? ': hold empty.' : ': hold loaded.') + ' You can close it.'); yield* A.go(xc + 1.6, zt + .6, { face: Math.PI / 2 }); yield* this.clear(cr, bl, Lr, lx, lz, zo, load, ride); this.tail = 0;
  }
  *clear(cr, bl, Lr, lx, lz, zo, load, ride) { for (const h of [cr.A, cr.B]) this.job(h.go(h.x + 2.5, 40)); yield* this.par(this.tween(6, t => { bl.g.position.z = mix(zo, zo + 3, t); }), this.tween(2.5, t => { Lr.tail.rotation.z = 2.75 * (1 - t); })); yield* this.par((function* (o) { yield* o.tween(16, t => { Lr.g.position.z = mix(lz, 64, t); ride(); }); })(this), (function* (o) { yield* o.tween(4, t => bl.tip(mix(3.1, 1.9, t))); yield* o.wait(4); yield* o.tween(16, t => { bl.g.position.z = mix(zo + 3, zo + 40, t); }); })(this)); bl.g.removeFromParent(); Lr.g.removeFromParent(); for (const b of load) { b.m.removeFromParent(); this.bags = this.bags.filter(q => q !== b); } for (const h of [cr.A, cr.B]) { h.dispose(); this.hands = this.hands.filter(q => q !== h); } }
}
