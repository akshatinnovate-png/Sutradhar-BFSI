// The big cabins (TriStar, 747) as the India game sees them. The cabin itself is the one the Bombay sim walks through, with every seat, bin, blind, oven and washroom in it;
// here it learns to be asked by name: what stands where, what a hand can do, who sits in which seat. It keeps its own scene, because its light is stored on a grid in its own axes.
import * as T from '../../lib/three.module.min.js';
import { Cabin as Room } from '../aircraft/cabin.js'; import { Strap } from '../cabin/seatkit.js'; import { WINDOWS, seatAt, A } from '../aircraft/hull.js'; import { aisles } from './aisles.js'; import { clamp } from '../geo.js';
const v3 = p => p.toArray ? p.toArray() : p, Q0 = new T.Quaternion(); void WINDOWS;
/** how a shadow bias has to point when the depth buffer runs the other way round */
export function turnBias(scene, rev) { if (!rev || scene.userData.rev) return; scene.userData.rev = 1; scene.traverse(o => { if (o.isLight && o.shadow) o.shadow.bias *= -1; }); }
export class Cabin {
  constructor(o) {
    const K = this.K = new (o.Room || Room)(o.room || {}); this.o = o; this.scene = K.scene; this.g = new T.Group(); this.shut = new T.Group(); this.kit = K.kit; this.strap = this.kit.strap = new Strap(this.kit); this.sw = { belt: true, smoke: true, cabin: true }; this.night = 0; this.next = 0;
    this.seats = K.seats; for (const s of K.seats) { s.p = seatAt(s); s.L = s.l; s.pitch = s.c === 'FC' ? 1.5 : .8; s.who = null; } this.plan = aisles(K, o.plan); this.plan2 = o.plan2 ? aisles(K, o.plan2) : null; if (o.open) for (const c of K.curtains) c.to = c.v = 0;
    this.fit = { read: () => { }, shade: s => this.blind(s) };
  }
  // ---------------------------------------------------------------- every frame
  frame(dt, E, q, t, S) { const K = this.K; turnBias(this.scene, E.r.capabilities.reversedDepthBuffer); this.e = 1 / E.exposure; K.update(this.info(S, E), dt, E, q, t, this.sw); if (this.crowd) { const c = this.crowd.o.uIn?.value; if (c) { const e = .56 / E.exposure; c.setRGB(e, e * .9, e * .74).multiplyScalar(this.sw.cabin ? 1 : .15); } } }
  /** the film screen's route map wants to know how the flight stands */
  info(S, E) { const I = this.I ||= { wpt: '', lat: 0, lon: 0 }; Object.assign(I, { alt: S.alt, ias: S.ias, gs: S.gs, hdg: S.hdg, trk: S.trk ?? S.hdg, lat: E.lat0 ?? I.lat, lon: E.lon0 ?? I.lon, tat: S.tat, utc: S.utc, wpt: S.toName, wd: S.dme, dme: S.dme, mach: S.mach || 0 }); return I; }
  tick(dt, cam) { this.K.animate(dt); this.kit.update(dt, this.e || 1, this.sw); if (!this.crowd) return; this.crowd.tick(dt, cam); if ((this.next -= dt) < 0) { this.next = 1.4; const L = this.crowd.L, a = L[Math.random() * L.length | 0]; if (a && !a.d.crew && a.b !== 'sleep') { a.look = Math.random() < .5 ? [(Math.random() - .5) * 1.2, -.1] : [0, 0]; if (Math.random() < .4) this.crowd.pose(a, ['lap', 'arms', 'read', 'talk'][Math.random() * 4 | 0]); } } }
  light(n) { this.night = n; }
  mine() { }
  // ---------------------------------------------------------------- people
  async people(small) {
    const [{ Crowd }, { People }, roster] = await Promise.all([import('../cabin/crowd.js'), import('../aircraft/people.js'), fetch('data/cast.json').then(r => r.json())]); const lib = await People.load('data/'), K = this.K, C = this.crowd = new Crowd({ lib, scene: K.g, probes: K.pr, patch: m => K.pr.patch(m, 0, 1), live: 0, shells: small ? 4 : 7, cap: 64 });
    const S = this.seats, mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; }, by = new Map(S.map(s => [s.row + s.l, s])), keep = new Set(this.o.keep || []), free = s => s && !s.who && !keep.has(s.row + s.l), N = small ? 90 : this.o.pax || 170; let n = 0; const rest = mix(S.filter(free)), P = ['lap', 'arms', 'read', 'sleep', 'talk', 'lap', 'read'];
    for (const d of mix(roster.filter(d => d.s))) { if (n >= N) break; let s = by.get(d.s[0] + d.s[1]); if (!free(s)) { while (rest.length && !free(rest.at(-1))) rest.pop(); s = rest.pop(); } if (!s) break; const fc = s.c === 'FC', p = s.p, a = C.add(d, p[0] + (fc ? .035 : .025) + (d.kid ? .06 : 0), p[1] + (fc ? .022 : 0), s.z, 0); if (!a) continue; n++; s.who = a; this.kit.setBelt(s, d.kid === 2 ? 'open' : 'lap'); K.comfort(s, false); C.pose(a, d.kid ? 'lap' : P[Math.random() * P.length | 0], 9); }
    this.staff = []; for (const [nm, m, s, z, yaw, sk, y] of this.o.staff) { const p = A(s, y ?? -.67, z), a = C.add({ m, n: nm, crew: 1, sk, hr: '#120d0a', c: ['#a3271f', '#c8932e', '#e6c46a'], z: .98, q: 'Namaste. Do ask if you need anything.' }, p[0], p[1], z, yaw); if (a) { C.pose(a, 'clasp', 9); this.staff.push(a); } } this.host = this.staff[0]; K.sun.shadow.needsUpdate = true; return C;
  }
  // ---------------------------------------------------------------- hands
  /** things in reach of somebody on their feet */
  things(w) {
    const K = this.K, M = K.mover, L = [], c = w.c, add = (id, p, r, far, name, f, on) => L.push({ id: 'do', k: id, p: v3(p), r, far, name, f, on: () => !w.low && (!on || on()) }), click = () => c.snd.click();
    for (const b of K.binCells) add('bin', [A(b.s, 0, 0)[0], b.y + .1, b.z], .26, 1.6, () => M.get(b.id) ? 'Close the locker' : 'Open the locker', () => { M.set(b.id, M.get(b.id) ? 0 : 1); c.snd.clunk(); if (M.get(b.id)) c.note(LOCKER[Math.abs(b.id * 7) % LOCKER.length]); });
    for (const b of K.blinds) add('blind', this.blindAt(b), .16, 1.2, () => M.get(b.id) > .01 ? 'Raise the blind' : 'Lower the blind', () => { M.set(b.id, M.get(b.id) > .01 ? 0 : b.max); c.snd.hit(700, .25, .3, 'bandpass'); });
    for (const u of K.use) { const id = u.mv?.id ?? u.mv; if (typeof id !== 'number') continue; const P = v3(u.p); if (u.kind === 'fdoor') continue; add('use', P, (u.r || .22) * .9, 1.45, () => (M.get(id) ? 'Close ' : 'Open ') + (u.name || 'it'), () => { M.set(id, M.get(id) ? 0 : 1); c.snd.clunk(); }); }
    for (const k of K.curtains) if (k.at) add('curtain', k.at, .3, 1.5, () => k.to ? 'Draw the curtain back' : 'Draw the curtain', () => { k.to = k.to ? 0 : 1; click(); });
    for (const l of K.lavs) { l.busy = Math.random() < .12; add('lavd', l.door, .45, 1.7, () => l.busy ? 'Occupied' : l.to ? 'Step into the lavatory' : 'Open the lavatory', () => { if (l.busy) return c.note('OCCUPIED. Somebody is humming in there.'); if (!l.to) { l.to = 1; click(); } else this.enter(w, l); }); }
    return L;
  }
  /** inside a lavatory: the bolt, the tap, the lid, the flush, the mirror */
  enter(w, l) {
    const c = w.c, F = w.foot, y = F.p[1]; w.back = [l.out.x, y, l.out.z]; w.low = { lav: l }; F.p = [l.p.x, y, l.p.z]; F.yaw = Math.atan2(l.mir.z - l.p.z, l.mir.x - l.p.x); F.pit = -.12; l.to = 0; c.snd.click(); c.note('Slide the bolt to lock the door. Walk to step out.');
    const it = (p, r, name, f) => ({ id: 'do', p: v3(p), r, far: 1.6, name, f }); w.lavL = [it(l.door, .26, () => l.locked ? 'Unlock the door' : 'Lock the door', () => { l.locked = !l.locked; c.snd.click(); c.note(l.locked ? 'Locked. The sign outside says OCCUPIED, and the light comes up.' : 'Unlocked.'); }), it(l.tapP, .13, () => l.tap > 0 ? 'Close the tap' : 'Wash your hands', () => { l.tap = l.tap > 0 ? 0 : 7; c.snd.hit(1900, l.tap ? 3 : .1, .22, 'bandpass'); }), it(l.flushP, .13, 'Flush', () => { if (l.flush > 0) return; l.flush = 3; c.snd.hit(900, 2.2, .8, 'bandpass'); c.snd.hit(260, 2.4, .8); }), it(l.seatP, .2, () => l.lidTo ? 'Close the lid' : 'Lift the lid', () => { l.lidTo = l.lidTo ? 0 : 1; c.snd.click(); }), it(l.mir, .2, 'Look in the mirror', () => c.note('Tired eyes, good hair. Ready for the next leg.'))];
  }
  /** out again; false while the bolt is shut */
  out(w) { const l = w.low?.lav; if (!l) return true; if (l.locked) { w.c.note('The door is locked. Slide the bolt back first.'); return false; } l.to = 1; const F = w.foot; F.yaw = Math.atan2(l.out.z - l.p.z, l.out.x - l.p.x); setTimeout(() => { if (w.low?.lav !== l) l.to = 0; }, 1600); let b = w.back, s = 9; if (!w.free(b[0], b[2])) for (let a = -1.2; a <= 1.2; a += .05) for (let k = -1.2; k <= 1.2; k += .05) { const d = Math.hypot(a, k); if (d < s && w.free(w.back[0] + a, w.back[2] + k)) { s = d; b = [w.back[0] + a, w.back[1], w.back[2] + k]; } } w.back = b; return true; }
  blindAt(b) { return this.o.blind ? this.o.blind(b) : [A(b.s, 0, 0)[0], .61, 2.62 * b.sg]; }
  blind(s) { const sg = Math.sign(s.z); let b = null, d = 1.1; for (const q of this.K.blinds) { if (q.sg !== sg) continue; const e = Math.abs(q.s - s.s + .15) + (Math.abs(this.blindAt(q)[1] - s.p[1] - 1.15) > 1 ? 9 : 0); if (e < d) { d = e; b = q; } } return b; }
  /** what a seated passenger reaches; every point is asked again each frame, because trays and belts move */
  seatThings() {
    const k = this.kit, W = s => Math.abs(s.z) > this.o.wall; return [
      { id: 'lamp', r: .035, far: 1.7, at: s => s.lampP || OFF, name: s => s.light ? 'Reading light off' : 'Reading light on', f: (s, c) => { k.setLight(s, !s.light); c.snd.click(); } },
      { id: 'air', r: .03, far: 1.7, at: s => s.ventP || OFF, name: s => s.vent > .7 ? 'Close the air nozzle' : 'Open the air nozzle', f: (s, c) => { k.vent(s, s.vent > .7 ? 0 : 1); c.snd.hit(s.vent ? 1600 : 500, .8, .22, 'bandpass'); c.note(s.vent ? 'Cool air on your face.' : 'The nozzle is shut.'); } },
      { id: 'call', r: .03, far: 1.7, at: s => k.calls[s.callN]?.o || OFF, name: s => k.calls[s.callN]?.on ? 'Cancel the call' : 'Call the attendant', f: (s, c, w) => { const n = s.callN, on = !k.calls[n].on; k.setCall(n, on); if (!on) return; c.snd.chime('pa'); w.say('Cabin attendant', ['Yes? I will bring you some tea in a moment.', 'जी? मैं अभी आपके लिए चाय लाती हूँ।']); setTimeout(() => k.setCall(n, 0), 9000); } },
      { id: 'tray', r: .10, far: 1.4, at: s => k.trayAt(s), name: s => s.trTo ? 'Fold the table away' : 'Fold the table down', f: (s, c) => { k.tray(s, s.trTo ? 0 : 1); c.snd.click(); } },
      { id: 'buckle', r: .06, far: 1.4, at: s => this.strap.q === s ? this.strap.at() : OFF, name: () => this.strap.to ? 'Undo your seat belt' : 'Fasten your seat belt', f: (s, c) => { this.strap.to = this.strap.to ? 0 : 1; c.snd.clunk(); c.note(this.strap.to ? 'Low and tight across the hips.' : 'The buckle lifts and lets go.'); } },
      { id: 'rec', r: .05, far: 1.2, at: s => [s.p[0] + .20, s.p[1] + .62, s.p[2] - .24], name: s => s.recTo ? 'Seat back upright' : 'Lean the seat back', f: (s, c) => { k.recline(s, s.recTo ? 0 : 1); c.snd.hit(420, .5, .25); } },
      { id: 'shade', r: .13, far: 1.6, at: s => { const b = W(s) && this.blind(s); return b ? this.blindAt(b) : OFF; }, name: s => { const b = this.blind(s); return b && this.K.mover.get(b.id) > .01 ? 'Raise the blind' : 'Lower the blind'; }, f: (s, c) => { const b = this.blind(s), M = this.K.mover; if (!b) return; M.set(b.id, M.get(b.id) > .01 ? 0 : b.max); c.snd.hit(700, .25, .3, 'bandpass'); } },
      { id: 'mag', r: .09, far: 1.4, at: s => k.pocketAt(s) || OFF, name: 'Look in the seat pocket', f: (s, c) => c.note(POCKET[(s.pk = (s.pk || 0) + 1) % POCKET.length]) }];
  }
  seated(s) { this.K.comfort(s, false); this.strap.take(s); this.kit.me = s; this.kit.setLight(s, s.light); }
  /** up from the seat; the table has to be out of the way */
  left(s) { if (!s) return; if (s.trTo) this.kit.tray(s, 0); this.strap.to = 0; this.strap.leave(); this.kit.me = null; this.kit.on = false; this.kit.lamp.intensity = 0; }
  /** where the eyes are in this seat, following the seat back */
  eyeOf(s) { const r = s.rec || 0; return [s.p[0] + .02 - .10 * r, s.p[1] + (s.c === 'FC' ? 1.10 : 1.16) - .03 * r, s.z]; }
}
const OFF = [0, -99, 0], LOCKER = ['Two briefcases, a duty-free bag and a folded shawl.', 'A cricket bat, a harmonium case and somebody’s umbrella.', 'Blankets, pillows and a box of sweets tied with string.', 'Rexine bags, packed to the hinge. Close it gently.', 'A VCR in its carton, wrapped in a bedsheet.', 'Overcoats for the north, and a hat box.'], POCKET = ['The airline’s magazine: palaces, a crossword, and a map of the routes.', 'The safety card. Exits front and rear, slides, life vest under your seat.', 'A paper bag, unused, with a rummy score pencilled on it.', 'Yesterday’s newspaper, folded to the cricket page.'];
void clamp; void Q0;
