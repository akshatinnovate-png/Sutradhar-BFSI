// The warning sounds of the flight deck and the box that decides when they sound. Watch is the box: it only reads numbers. Horns makes the sounds; the spoken words and the overspeed clacker are recordings in data/alarms.json (docs/SOUNDS.md says whose).
const cl = (v, a, b) => Math.min(b, Math.max(a, v)), TAU = Math.PI * 2;
/** which noise each flight deck makes for what: French and European aircraft chime, the Americans of the sixties have bells, horns and clackers */
export const DECKS = {
  atr: { red: 'crc', amb: 'sc', over: 'clack', stall: ['shaker', 'cricket'], ap: 'charge', cfg: 'crc', gear: 'crc', cab: 'crc', alt: 'tone' },
  a300: { red: 'crc', amb: 'sc', over: 'clack', stall: ['shaker', 'cricket'], ap: 'charge', cfg: 'crc', gear: 'crc', cab: 'crc', alt: 'tone' },
  a320: { red: 'crc', amb: 'sc', over: 'crc', stall: ['cricket'], ap: 'charge', cfg: 'crc', gear: 'crc', cab: 'crc', alt: 'tone' },
  b737: { red: 'pulse', amb: 'beep', over: 'clack', stall: ['shaker'], ap: 'wail', cfg: 'pulse', gear: 'horn', cab: 'pulse', alt: 'chord' },
  b747: { red: 'siren', amb: 'beep', over: 'clack', stall: ['shaker'], ap: 'siren', cfg: 'pulse', gear: 'horn', cab: 'pulse', alt: 'chord' },
  dc10: { red: 'pulse', amb: 'beep', over: 'clack', stall: ['shaker'], ap: 'wail', cfg: 'horn', gear: 'horn', cab: 'pulse', alt: 'chord' },
  tristar: { red: 'pulse', amb: 'beep', over: 'clack', stall: ['shaker'], ap: 'warble', cfg: 'pulse', gear: 'horn', cab: 'pulse', alt: 'chord' }
};
/** spoken alerts, most urgent first: what is said, how often, what the panel writes */
const SAY = [['wind', 9, 'Windshear. Full power, hold the nose up.'], ['pull', 0, 'Pull up! Full power, nose up.'], ['terrain', 2.2, 'Terrain. Climb.'], ['low', 3, 'Too low for this speed. Climb.'], ['gear', 3, 'Too low. Gear is still up.'], ['flaps', 3, 'Too low. Flaps are not set for landing.'], ['sink', 2.6, 'Sinking too fast. Raise the nose.'], ['dont', 2.8, 'Losing height after take-off. Climb.'], ['gs', 3, 'Below the glide slope.'], ['bank', 3.2, 'Bank angle. Roll the wings level.']];
export class Watch {
  constructor(set = 'atr') { this.set = DECKS[set] || DECKS.atr; this.reset(); }
  reset() { this.h = {}; this.cool = {}; this.ack = new Set(); this.amb = new Set(); this.loops = new Map(); this.shots = []; this.voice = null; this.text = ''; this.red = this.amber = false; this.clo = 0; this.ra0 = null; this.hi = 0; this.top = 0; this.app = false; this.disc = 0; this.capt = false; this.near = false; this.wind = 0; this.quiet = 1.5; this.log = {}; this.t = 0; this.raw = ''; }
  /** a condition counts once it has lasted `on` seconds and lingers `off` seconds */
  held(k, v, dt, on = .4, off = .5) { let q = this.h[k] || 0; q = v ? Math.max(0, q) + dt : q > 0 ? (q >= on ? -off : 0) : Math.min(0, q + dt); this.h[k] = q; return q >= on || q < 0; }
  /** the autopilot has let go. self: nobody asked it to, so it keeps calling until someone answers */
  dropped(self) { this.disc = self ? 9 : 1.6; this.auto = self; }
  /** the pilot presses the light: horns stop, lights go out, spoken terrain alerts stay */
  cancel() { this.disc = 0; for (const k of this.on || []) this.ack.add(k); this.amber = this.red = false; }
  /** x: { air, ra, vs (ft, ft/min), ias, vmo, stall, bank, gear 0..1, flap 0..1 (1: landing), gs (degrees above the slope, or null), thr 0..1, idle, park, spoil, rev, gspd (kt), alt, sel, ahead, gust, shear, ap, red: [names], amber: [names], cab } */
  step(dt, x) {
    this.t += dt; const S = this.set, L = this.loops, on = new Set(); L.clear(); if (this.quiet > 0) this.quiet -= dt; const calm = this.quiet > 0;
    // height over the ground and how fast it closes in
    if (this.ra0 != null && dt > 0) { const r = (this.ra0 - x.ra) / dt * 60; if (Math.abs(r) < 14000) this.clo += (r - this.clo) * Math.min(1, dt / 1.2); } else if (x.air) this.app = true; this.ra0 = x.ra;
    if (!x.air) { this.hi = 0; this.app = false; this.top = 0; this.dep = true; this.capt = this.near = false; this.clo = 0; } else { this.hi = Math.max(this.hi, x.ra); if (x.ra > 1300) { this.app = true; this.dep = false; } if (this.app && x.ra < 700 && x.thr > .8 && x.vs > 600) { this.dep = true; this.app = false; this.top = 0; } if (this.dep) this.top = Math.max(this.top, x.alt); }
    const land = x.gear > .97 && x.flap >= .99, slope = x.gs != null && Math.abs(x.gs) < .75, fpm = -x.vs, V = {}, H = (k, v, a, b) => { V[k] = this.held(k, v, dt, a, b) && x.air && !calm; };
    H('wind', x.air && x.ra < 1500 && x.ra > 40 && (x.shear || 0) > 1, .3, 3);
    H('p1', x.ra > 30 && x.ra < 2450 && fpm > (x.ra < 284 ? 1455 + x.ra * .898 : 1000 + x.ra * 2.5), .7, .4);
    H('t2', !slope && x.ra > 30 && (land ? x.ra < 789 && this.clo > 2600 + x.ra * 1.6 : x.ra < (x.ias > 220 ? 2450 : 1650) && this.clo > 1970 + x.ra * 1.2), .8, .6);
    H('p2', V.t2 && this.h.t2 > 2.4, .1, .6); H('ahead', !!x.ahead, 1.2, 1);
    V.pull = V.p1 || V.p2; V.terrain = V.t2 || V.ahead;
    H('gear', this.app && !this.dep && x.gear < .5 && x.ra < 500 && x.ra > 30 && x.ias < 190 && x.vs < 200, .8, .5); H('flaps', this.app && !this.dep && x.gear > .9 && !land && x.ra < 245 && x.ra > 30 && x.ias < 160 && x.vs < 200, .8, .5);
    H('low', this.app && !this.dep && !land && x.ra > 30 && (x.gear < .5 ? x.ias >= 190 && x.ra < cl(500 + (x.ias - 190) * 8.3, 500, 1000) : x.ias >= 160 && x.ra < cl(245 + (x.ias - 160) * 8.4, 245, 1000)) && !slope && x.vs < 200, .8, .5);
    H('sink', x.ra > 30 && x.ra < 2450 && fpm > 948 + x.ra * 1.657, .8, .4); H('dont', this.dep && x.ra > 30 && x.ra < 1500 && this.top - x.alt > 8 + .092 * x.ra && x.vs < -100 && !this.app, .5, .4);
    H('gs', x.gs != null && x.gear > .9 && x.ra < 1000 && x.ra > 60 && x.gs < -.455, 1.2, .5); H('bank', x.ra > 30 && Math.abs(x.bank) > (x.ra < 150 ? 10 + (x.ra - 30) * .25 : 40), .3, .3);
    // red: warnings with a horn, a bell or a shaker
    const red = (k, v, a, b) => { if (this.held('r' + k, v, dt, a, b) && !calm) on.add(k); }; red('fire', x.fire, .1, .2); red('stall', x.air && x.stall && x.ra > 6, .15, .5); red('over', x.air && x.ias > x.vmo + 6, .5, .4); red('cab', !!x.cab, 1, .5); red('engines', x.air && x.dead, .6, .5);
    red('config', !x.air && x.thr > .55 && !x.rev && x.gspd < 70 && (x.flap <= 0 || x.park || x.spoil > .3), .5, .2); red('nogear', x.air && this.app && !this.dep && x.gear < .5 && ((x.idle && x.ra < 800 && x.ias < 200) || x.flap >= .99), .8, .4); for (const k of x.red || []) on.add(k);
    for (const k of [...this.ack]) if (!on.has(k) && !this.amb.has(k)) this.ack.delete(k); const live = k => on.has(k) && !this.ack.has(k);
    if (live('fire')) L.set('bell', 1); if (on.has('stall')) for (const k of S.stall) L.set(k, 1); if (on.has('over')) L.set(S.over, 1); if (live('config')) L.set(S.cfg, 1); if (live('nogear')) L.set(S.gear, 1); if (live('cab')) L.set(S.cab, 1); if (live('engines')) L.set(S.red, 1); for (const k of x.red || []) if (live(k)) L.set(S.red, 1);
    if (this.disc > 0) { this.disc -= x.wall ?? dt; L.set(S.ap, 1); }
    // amber: one stroke for each new one
    const am = new Set(x.amber || []); for (const k of am) if (!this.amb.has(k)) { this.ack.delete(k); if (!calm) this.shots.push(S.amb); } this.amb = am; this.on = [...on, ...am]; this.red = [...on].some(k => !this.ack.has(k)); this.amber = [...am].some(k => !this.ack.has(k));
    // height selected on the panel: a note when it comes near, another when it is left
    if (x.air && x.sel != null && !slope && !(x.gear > .5)) { const d = Math.abs(x.alt - x.sel); if (this.sel !== x.sel) { this.sel = x.sel; this.capt = false; this.near = d < 1000; } if (d < 900 && d > 300 && !this.near) { this.near = true; this.shots.push(S.alt); } if (d < 150) this.capt = this.near = true; if (this.capt && d > 300 && d < 900) { this.capt = false; this.shots.push(S.alt); } if (d > 1100) this.near = false; }
    // the radio altimeter counts the last feet
    if (x.air && x.vs < -60 && x.gear > .5 && this.rl != null) { for (const n of [1000, 500, 200, 100, 50, 40, 30, 20, 10]) if (x.ra < n && this.rl >= n) this.count = n === 200 ? slope ? 'min' : null : '' + n; } this.rl = x.ra;
    // one voice at a time, the most urgent
    this.voice = null; let text = ''; for (const [k, gap, s] of SAY) if (V[k]) { if (!text) text = s; if (this.voice == null && this.t - (this.cool[k] ?? -99) >= gap) { this.voice = k; this.gap = gap; } if (this.voice || k === 'pull') break; } this.pullOn = V.pull;
    const r = on.has('stall') ? 'Stall. Nose down, full power.' : on.has('over') ? 'Too fast. Reduce power.' : ''; this.text = (V.pull || V.wind ? text : r || text) || (on.has('config') ? 'Not set for take-off: ' + (x.park ? 'parking brake is on.' : x.flap <= 0 ? 'flaps are up.' : 'speed brake is out.') : on.has('nogear') ? 'Gear is still up.' : on.has('cab') ? 'No cabin pressure. Switch a pack on or descend below 10,000 feet.' : on.has('engines') ? 'Engines are out. Hold the glide speed.' : this.disc > 0 && this.auto ? 'Autopilot off. Fly by hand.' : '');
    for (const k in V) if (V[k]) this.log[k] = (this.log[k] || 0) + dt; for (const k of on) this.log[k] = (this.log[k] || 0) + dt;
  }
  said(k) { this.cool[k] = this.t; }
}
// ------------------------------------------------------------------ the sounds
const R = 22050;
/** what each alert consists of: recorded words, or a made sound first */
const SEQ = { pull: ['pull'], terrain: ['terrain', 'terrain'], bank: ['bank', 'bank'], wind: ['~shear', 'wind', 'wind', 'wind'] };
const sq = (p, n = 9) => { let s = 0; for (let k = 1; k <= n; k += 2) s += Math.sin(TAU * p * k) / k; return s; }, saw = (p, n = 8) => { let s = 0; for (let k = 1; k <= n; k++) s += Math.sin(TAU * p * k) / k; return s * .7; }, edge = (t, d, a = .006) => cl(t / a, 0, 1) * cl((d - t) / a, 0, 1), ding = (t, f, k) => t < 0 ? 0 : Math.exp(-t * k) * cl(t / .003, 0, 1) * (Math.sin(TAU * f * t) + .35 * Math.sin(TAU * f * 2.01 * t) * Math.exp(-t * 3) + .16 * Math.sin(TAU * f * 3.03 * t) * Math.exp(-t * 7));
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
/** a tone whose pitch follows f(t) */
const sweep = (d, f, w, g) => { let p = 0; return [d, t => { p += f(t) / R; return w(p) * g(t); }]; };
const MAKE = { // [seconds, sound at t]; loops join end to start
  bell: () => { const st = 1 / 15; return [st * 15, t => { let s = 0; for (let i = 0; i < 6; i++) { const u = (t % st) + i * st; for (const [f, a, k] of [[1130, .5, 9], [2260, .45, 12], [3390, .5, 16], [4710, .28, 22], [6050, .15, 30]]) s += a * Math.sin(TAU * f * u + i * f) * Math.exp(-u * k) * cl(u / .0012, 0, 1); } return s * .42; }]; },
  clack: () => { const st = .072; let lp = 0; return [st * 14, t => { const u = t % st, v = Math.max(0, u - .021), n = rnd(); lp += (n - lp) * .5; return (Math.exp(-u * 420) * (Math.sin(TAU * 1750 * u) + .8 * lp + .4 * Math.sin(TAU * 3300 * u)) + (u > .021 ? Math.exp(-v * 520) * (.55 * Math.sin(TAU * 1300 * v) + .5 * lp) : 0)) * 1.1; }]; },
  shaker: () => { const st = 1 / 22; let lp = 0; return [st * 22, t => { const u = t % st; lp += (rnd() - lp) * .22; return Math.exp(-u * 60) * (1.1 * Math.sin(TAU * 74 * u) + .55 * Math.sin(TAU * 210 * u) + 1.5 * lp) + .35 * lp * (u > .024 && u < .034 ? 1 : .15); }]; },
  cricket: () => [.36, t => { let s = 0; for (const a of [0, .055, .11]) { const u = t - a; if (u > 0 && u < .042) s = edge(u, .042, .004) * (Math.sin(TAU * 3150 * u) + .4 * Math.sin(TAU * 4720 * u)) * (.75 + .25 * Math.sin(TAU * 160 * u)); } return s * .7; }],
  crc: () => [.62, t => (ding(t, 1046, 5.5) + ding(t + .62, 1046, 5.5) * .8 + ding(t, 785, 6) * .5) * .62], sc: () => [1.5, t => (ding(t, 1046, 3.6) + ding(t, 785, 3.8) * .5) * .62 * edge(t, 1.5, .01)],
  beep: () => [.62, t => (edge(t, .17) + (t > .27 ? edge(t - .27, .17) : 0)) * (.6 * Math.sin(TAU * 880 * t) + .3 * Math.sin(TAU * 1760 * t))],
  horn: () => [.5, t => (sq(t * 252, 13) * .5 + sq(t * 316, 11) * .42) * .75], pulse: () => [.72, t => t < .38 ? edge(t, .38, .008) * (sq(t * 252, 13) * .5 + sq(t * 316, 11) * .42) * .8 : 0],
  siren: () => sweep(1, t => 1000 - 420 * Math.cos(TAU * t), p => .6 * Math.sin(TAU * p) + .3 * Math.sin(TAU * p * 2) + .15 * Math.sin(TAU * p * 3), () => .85), wail: () => sweep(.88, t => 520 + 620 * (((t * 2.2727) % 1)), p => saw(p, 6), t => .7 * edge(t % .44, .44, .01)), warble: () => sweep(.48, t => (t % .16) < .08 ? 775 : 1037.5, p => sq(p, 5), () => .62),
  charge: () => { const N = [[0, .11, 392], [.12, .11, 523], [.24, .11, 659], [.36, .20, 784], [.60, .11, 659], [.72, .42, 784]]; return [1.45, t => { for (const [a, d, f] of N) { const u = t - a; if (u >= 0 && u < d) return edge(u, d, .008) * saw(u * f, 9) * .8; } return 0; }]; },
  chord: () => [1.25, t => edge(t, 1.25, .03) * .34 * (Math.sin(TAU * 523 * t) + Math.sin(TAU * 659 * t) + Math.sin(TAU * 784 * t))], tone: () => [1.4, t => edge(t, 1.4, .02) * .5 * Math.sin(TAU * 750 * t)],
  shear: () => sweep(1.05, t => (t % .35) < .175 ? 600 + 3400 * (t % .35) : 1195 - 3400 * (t % .35 - .175), p => sq(p, 5), t => .62 * edge(t, 1.05, .01))
};
const LV = { bell: .34, clack: .5, shaker: .62, cricket: .20, crc: .34, sc: .36, beep: .26, horn: .26, pulse: .26, siren: .30, wail: .27, warble: .24, charge: .30, chord: .34, tone: .26, shear: .34 };
export class Horns {
  /** get: () => [audio context, node to play into, sound is on] */
  constructor(get) { this.get = get; this.b = {}; this.l = {}; this.free = 0; }
  buf(c, k) { if (k === 'clack' && this.w) return this.word(c, k); if (this.b[k]) return this.b[k]; const [d, f] = MAKE[k](), n = Math.round(d * R), b = c.createBuffer(1, n, R), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = cl(f(i / R), -1.2, 1.2) * .8; return this.b[k] = b; }
  /** the words: eight-bit telephone sound, as the boxes of the time had it */
  async load() { if (this.w || this.asked) return; this.asked = 1; try { const r = await fetch(new URL('../../data/alarms.json', import.meta.url)); if (!r.ok) throw new Error(r.status); const j = await r.json(); this.at = j.at; this.w = Uint8Array.from(atob(j.mulaw), q => q.charCodeAt(0)); } catch { this.asked = 0; } }
  word(c, k) { const id = 'w ' + k; if (this.b[id]) return this.b[id]; const [o, n] = this.at[k], b = c.createBuffer(1, n, 11025), a = b.getChannelData(0); for (let i = 0; i < n; i++) { const y = this.w[o + i] / 127.5 - 1; a[i] = Math.sign(y) * (Math.pow(256, Math.abs(y)) - 1) / 255; } return this.b[id] = b; }
  out() { const [c, to, on] = this.get(); if (!c) return null; if (this.c !== c) { this.c = c; this.l = {}; this.bus = c.createGain(); this.duck = c.createGain(); this.duck.connect(this.bus); this.bus.gain.value = 0; this.bus.connect(to); this.load(); for (const k of ['crc', 'horn', 'bell']) this.buf(c, k); } this.on = on; return c; }
  play(b, g, at, to) { const c = this.c, s = c.createBufferSource(), a = c.createGain(); s.buffer = b; a.gain.value = g; s.connect(a).connect(to); s.start(at); return s; }
  shot(k, wait = 0) { const c = this.out(); if (!c || !this.on) return 0; const b = this.buf(c, k); this.play(b, LV[k], c.currentTime + wait, this.duck); return b.duration; }
  loop(k, v) { const c = this.c, l = this.l[k]; if (!v) { if (l) { l.a.gain.setTargetAtTime(0, c.currentTime, .012); l.s.stop(c.currentTime + .08); delete this.l[k]; } return; } if (l) return; const s = c.createBufferSource(), a = c.createGain(); s.buffer = this.buf(c, k); s.loop = true; a.gain.value = LV[k]; s.connect(a).connect(this.duck); s.start(); this.l[k] = { s, a }; }
  /** say one of the alerts, with what goes before it; returns how long it takes */
  speak(k) { const c = this.out(); if (!c || !this.on) return 0; let t = c.currentTime + .02; const t0 = t; for (const s of SEQ[k] || [k]) { if (s[0] === '~') { const b = this.buf(c, s.slice(1)); this.play(b, LV[s.slice(1)], t, this.bus); t += b.duration + .05; } else if (this.w) { const b = this.word(c, s); this.play(b, k === 'gs' ? .5 : .9, t, this.bus); t += b.duration + .06; } else t += .8; } const g = this.duck.gain; g.cancelScheduledValues(c.currentTime); g.setTargetAtTime(.32, c.currentTime, .03); g.setTargetAtTime(1, t, .08); this.free = t + .12; return t - t0; }
  /** each frame. w: the Watch, vol: how much of the flight deck is heard from here */
  tick(w, vol) {
    const c = this.out(); if (!c) return; this.bus.gain.setTargetAtTime(!this.on ? 0 : this.test ? Math.max(vol, .7) : vol, c.currentTime, .05); if (this.test) { if (c.currentTime > this.test.t) this.next(); w.shots.length = 0; return; }
    const need = vol > .001 && this.on ? w.loops : new Map(); for (const k of Object.keys(this.l)) if (!need.has(k)) this.loop(k, 0); for (const k of need.keys()) this.loop(k, 1);
    if (w.shots.length) { const s = [...new Set(w.shots)]; w.shots.length = 0; if (vol > .001) s.reduce((t, k) => t + this.shot(k, t), 0); } if (w.count && !w.voice && this.w) { if (vol > .001 && c.currentTime >= this.free) { const b = this.word(c, w.count); this.play(b, .7, c.currentTime + .01, this.bus); this.free = c.currentTime + b.duration + .04; } w.count = null; } if (w.voice && c.currentTime >= this.free) { const k = w.voice; if (vol > .001) this.speak(k); w.said(k); }
  }
  /** the test button: every sound of this flight deck, one after another. note(name) says what is heard */
  check(set, note) { const c = this.out(); if (!c) return; if (this.test) { this.stop(); return note(''); } for (const k of Object.keys(this.l)) this.loop(k, 0); const D = DECKS[set] || DECKS.atr; this.note = note; const L = [['Fire', 'bell', 2], ['Master warning', D.red, 2.2], ['Master caution', D.amb, 0], ['Take-off configuration', D.cfg, 1.6], ['Landing gear', D.gear, 1.6], ['Cabin altitude', D.cab, 1.6], ['Overspeed', D.over, 1.8], ...D.stall.map((k, i) => [i ? 'Stall, second sound' : 'Stall, stick shaker', k, 1.6]), ['Autopilot disconnected', D.ap, 1.8], ['Altitude alert', D.alt, 0], ...[['Glide slope', 'gs'], ['Sink rate', 'sink'], ["Don't sink", 'dont'], ['Too low, gear', 'gear'], ['Too low, flaps', 'flaps'], ['Too low, terrain', 'low'], ['Bank angle', 'bank'], ['Terrain', 'terrain'], ['Pull up', 'pull'], ['Pull up', 'pull'], ['Windshear', 'wind'], ['Height, 100 feet', '100'], ['Height, 50 feet', '50'], ['Minimums', 'min']].map(q => [q[0], '', q[1]])]; this.test = { L, i: -1, t: 0, k: null }; this.next(); }
  next() { const q = this.test, c = this.c; if (q.k) this.loop(q.k, 0); q.k = null; const s = q.L[++q.i]; if (!s) { this.stop(); return this.note('Alarm test finished.'); } this.note('Alarm test: ' + s[0]); const d = !s[1] ? this.speak(s[2]) || 1 : s[2] ? (this.loop(s[1], 1), q.k = s[1], s[2]) : this.shot(s[1]) || 1; q.t = c.currentTime + d + .45; }
  stop() { if (this.test?.k) this.loop(this.test.k, 0); this.test = null; }
}
