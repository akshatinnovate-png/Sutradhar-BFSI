// Things that break by themselves, and things the pilot breaks. Nearly everything gives a sign first: a needle, a smell, a word from the crew. Who sees the sign and acts gets a smaller problem, or none.
import { X } from './craft.js'; import { clamp, FT } from '../geo.js'; const R = Math.random;
/** how many faults an hour of flying brings, on average */
const RATE = { never: 0, real: .35, some: 1.6, often: 6 };
/** sign first, then the fault. e: needs an engine; cure(f, i): what takes the trouble away while there is still time */
const SIGN = [
  { w: 3, e: 1, s: 'Oil pressure of number {n} is a little low. I keep an eye on it.', f: ['Engine {n} low oil pressure', 'Engine {n} bearing breaks up'], mild: 'Engine {n} oil filter blocked', cure: (f, i) => f.ctl.thr[i] < .62 },
  { w: 3, e: 1, s: 'Number {n} runs hotter than the others.', f: ['Engine {n} too hot', 'Engine {n} surges', 'Engine {n} fire'], mild: null, cure: (f, i) => f.ctl.thr[i] < .7 },
  { w: 2, e: 1, s: 'I feel a tremble. The vibration needle of number {n} moves.', f: ['Engine {n} high vibration', 'Engine {n} loses a fan blade', 'Engine {n} bursts'], mild: 'Engine {n} high vibration', cure: (f, i) => f.ctl.thr[i] < .6 },
  { w: 2, s: 'The cabin height creeps up, slowly.', f: [/^Slow loss of cabin|^Pressure controller|^Outflow valve/i, /^Sudden loss of cabin|^Cabin window blows/i], mild: null, cure: f => f.alt < 7000 },
  { w: 2, s: 'Do you smell that? Something electric.', f: [/^Smoke from the (front|rear) (galley|lavatory)|^Smoke.*panel/], mild: null, cure: () => false },
  { w: 2, s: 'A hydraulic quantity needle is going down.', f: [/^Hydraulic leak|hydraulic pump fails|^Hydraulic fluid/i, /^(Main|Second) hydraulic system/i], mild: null, cure: () => false },
  { w: 2, s: 'Fuel does not agree with my sums. Less than there should be.', f: [/fuel leak/i], mild: null, cure: () => false },
  { w: 2, s: '', f: [/generator/i, /radio/i, /airspeed|pitot|altimeter/i], mild: null, cure: () => false },
  { w: 1, s: '', f: [/^False|false/], mild: null, cure: () => false },
  { w: 1.4, pax: 1, s: 'The purser says somebody in the back does not feel well.', f: [/heart|faint|sick|baby|chok|allerg/i], mild: null, cure: () => false }
];
export class Wear {
  /** o: { f, tr, G, say(text), rate(): word from the settings, storms, note, pilot() } */
  constructor(o) { Object.assign(this, o); this.reset(); }
  reset() { this.hot = [0, 0]; this.full = 0; this.vf = this.vg = 0; this.told = {}; this.sg = null; this.t = 0; this.ate = 0; const r = RATE[this.rate?.()] || 0; this.next = r ? 90 + -Math.log(1 - R()) * 3600 / r : 1e9; this.r0 = this.rate?.(); this.hail = 0; }
  find(q, i) { const L = this.tr.list.filter(m => (typeof q === 'string' ? m.name === q.replace('{n}', i + 1) : q.test(m.name)) && /[a*h]/.test(m.ph) && (m.i == null || i == null || m.i === i) && m.sev < (this.G.lv === 2 ? 4 : 3) + (typeof q === 'string' ? 1 : 0)); return L[R() * L.length | 0]; }
  once(k, t) { if (this.told[k]) return; this.told[k] = 1; this.say(t); }
  do(q, i, why) { const m = this.find(q, i) || this.tr.list.find(m => typeof q === 'string' && m.name === q); if (!m || this.tr.on.length > 2) return; if (why) this.G.rep?.add(why, 'f'); this.tr.take(m); }
  tick(dt) {
    const f = this.f, c = f.ctl, tr = this.tr; if (!this.pilot() || f.crash) return; this.t += dt; if (this.r0 !== this.rate()) this.reset();
    if (this.open?.length && f.agl > 700 && !f.onGround) this.live();
    // ---- by itself: a sign, time to act, then the fault
    if (this.sg) { const s = this.sg; s.t -= dt; if (s.q.cure(f, s.i)) { s.ok += dt; if (s.ok > 25) { this.say(s.i != null ? `Number ${s.i + 1} has settled down. Good.` : 'That has stopped. Good.'); if (s.q.mild && R() < .3) this.do(s.q.mild, s.i); this.sg = null; } } else if (s.t <= 0) { this.sg = null; const L = s.q.f, k = Math.min(L.length - 1, Math.floor(R() ** 1.7 * L.length)); this.do(L[k], s.i); } }
    else if (this.t > this.next && !f.onGround && f.agl > 500 && !tr.on.length && tr.mode === 'off') { const L = SIGN.filter(s => !s.pax || X.id !== 'b737'); let w = R() * L.reduce((a, s) => a + s.w, 0), q = L[0]; for (const s of L) if ((w -= s.w) < 0) { q = s; break; } const i = q.e ? R() * X.ne | 0 : null; if (q.s) this.say(q.s.replace('{n}', i + 1)); this.sg = { q, i, t: q.s ? 35 + R() * 90 : 1, ok: 0 }; const r = RATE[this.rate()] || 0; this.next = this.t + 240 + -Math.log(1 - R()) * 3600 / r; }
    if (this.G.lv === 0) return;
    // ---- by the pilot: flaps and wheels out too fast
    const v = X.AC.vfe?.[c.flap]; if (c.flap && v && f.flap > 2 && f.ias > v + 12) { this.vf += dt * (f.ias - v) / 12; if (this.vf > 5) { this.vf = -60; tr.w.tear('flap'); this.say('A flap has torn! We were too fast for it.'); this.G.rep?.add('Flap torn by speed', 'f'); } } else this.vf = Math.min(this.vf, 0) + Math.min(dt, -Math.min(0, this.vf)); const vl = X.id === 'atr' ? 185 : X.id === 'b737' ? 260 : 280; if (f.gear > .05 && f.ias > vl) { this.vg += dt * (f.ias - vl) / 14; if (this.vg > 5) { this.vg = -99; tr.h.any = true; tr.h.cd += .004; tr.h.shake += .2; this.say('Something broke at the wheels. A gear door is gone.'); this.G.rep?.add('Gear door lost by speed', 'f'); } else if (this.vg > 1.2) this.once('vg', 'Too fast for the gear!'); }
    // ---- full power for too long
    const P = Math.max(...c.thr); this.full = P > .97 && Math.min(...f.nh) > .6 ? this.full + dt : Math.max(0, this.full - dt * 2); if (this.full > 300) this.once('fp', 'Five minutes at full power. Bring it back a little, or something melts.'); if (this.full > 480 && R() < dt / 120) { this.full = 0; this.do(R() < .6 ? 'Engine {n} too hot' : 'Engine {n} surges', R() * X.ne | 0, 'Full power for more than eight minutes'); }
    // ---- brakes: what they swallow makes them hot
    if (f.onGround && f.gs > 2 && !f.sea) { const b = Math.max(c.park ? 1 : 0, c.brake) * (c.rev ? .7 : 1), e = b * f.gs * f.gs * dt / (X.big ? 2.25e4 : X.id === 'atr' ? 9.5e3 : 1.9e4); for (const i of [0, 1]) this.hot[i] = this.hot[i] + e * (.92 + .16 * i); } for (const i of [0, 1]) this.hot[i] = Math.max(0, this.hot[i] - dt * (f.onGround ? .0011 : .005 * (.3 + f.gear))); const h = Math.max(...this.hot); tr.brakeT = Math.max(tr.brakeT, h > .8 ? (h - .6) * 1.1 : 0);
    if (h > .85) this.once('bh', 'The brakes are smoking hot. Let them cool before the next take-off.'); if (h > 1.15 && !this.burst) { this.burst = this.t + 4 + R() * 14; } if (this.burst && this.t > this.burst) { this.burst = 0; const l = this.hot[0] > this.hot[1] ? 1 : 2; this.hot = [.6, .6]; if (!f.onGround) return; if (h > 1.6 && R() < .6) { const m = tr.list.find(m => /brake burns/.test(m.name) && m.l === l); if (m) tr.begin(m); } else { tr.h.any = true; tr.h.tyre[l] = 1.1; tr.burst(l); this.say('Tyre! The hot brakes have burst a tyre.'); } this.G.rep?.add('Brakes overheated', 'f'); }
    // ---- the heart of a storm
    const s = this.storms.here; if (s > .7 && !f.onGround && f.alt < 11000) { this.hail += dt; this.once('st', 'We are in the middle of the cell. Get out of it, to the side!'); if (this.hail > 25 && R() < dt / 70) { this.hail = 0; this.do(R() < .45 ? /^Lightning strike$/ : R() < .6 ? /^Hail$/ : /flame-out in rain/, undefined, 'Flew into the heart of a storm'); } } else this.hail = Math.max(0, this.hail - dt);
    // ---- birds, low down, when they fly most
    if (!f.onGround && f.agl < 450 && f.gs > 50 && R() < dt / 9000) this.do(/^Bird|birds/i, undefined, 'Birds');
  }
  // ---------------------------------------------------------------- the technical log: what is not mended stays broken
  key() { return 'g5tech' + X.id; }
  book() { try { return JSON.parse(localStorage.getItem(this.key()) || '[]'); } catch { return []; } }
  /** at the end of a flight */
  keep(names, lost) { if (this.G.lv === 0 || lost) { this.mend(); return; } const L = names.filter(n => { const m = this.tr.list.find(q => q.name === n); return m && m.sev < 3 && !/Passenger|medical|Hail|Light|Bird|weather|runway|False|false|fuel|engine \d (fire|fails|bursts)|ill|sick/i.test(n) && /generator|radio|hydraulic|pump|altimeter|airspeed|pack|brake|heater|light|compass|autopilot|slat|flap|trim|gear|oil|vibration/i.test(n); }).slice(0, 3); try { localStorage.setItem(this.key(), JSON.stringify(L)); } catch { } }
  mend() { try { localStorage.removeItem(this.key()); } catch { } }
  /** at the gate or on the runway of the next one */
  brief() { const L = this.G.lv > 0 ? this.book() : []; this.open = L; if (L.length) this.say(`The technical log: ${L.join(', ').toLowerCase()}. Not mended yet. We can fly with it, or have the engineers fix it: Talk to crew.`); }
  live() { for (const n of this.open || []) { const m = this.tr.list.find(q => q.name === n); if (m && m.sev < 2) { this.tr.take({ ...m, ph: '*', what: m.name + ', still from the last flight.' }); } } this.open = []; }
}
void clamp; void FT;
