// What fire, metal, speed and hard knocks do to the aircraft, side by side: which wing burns, how long it lasts, what has come off.
// trouble.js feeds it, harm.js carries the result into the flight models, wreck.js shows it, the checklist page draws it.
import { X } from './craft.js'; import { clamp } from '../geo.js';
const R = Math.random, NAME = ['left wing', 'right wing', 'tail', 'hold'], HOLD = 2;
export class Wounds {
  constructor(T) { this.T = T; this.reset(); }
  reset() {
    this.d = [0, 0, 0, 0]; /* 0 whole .. 2 gone: left wing, right wing, tail, hull */ this.rate = [0, 0, 0, 0]; this.said = [0, 0, 0, 0]; this.tank = [0, 0]; /* 0 tight, 1 leaks, 2 the leak burns */ this.spots = []; this.cut = [1, 1]; this.aft = 1e3; /* metres behind the middle where the body ends now */ this.lost = []; this.st = 0; this.g = 1; this.own = { roll: 0, yaw: 0, cd: 0, lift: 1, shake: 0, leak: 0, cg: 0 }; this.bt = 6; this.was = false; this.hits = []; this.notes = []; this.kt = undefined; this.off = {}; this.bits = []; this.knock = 0; this.worst = [1, -1]; this.ver = (this.ver || 0) + 1; this.wroll = this.wyaw = this.wcd = this.wleak = this.wshake = 0; this.wl = 1; this.t0 = this.t1 = null;
  }
  /** which part of the aircraft engine i hangs on */
  side(i) { const e = X.AC.eng?.[i]; return e ? (Math.abs(e[1]) < 1 ? 2 : e[1] < 0 ? 0 : 1) : i ? 1 : 0; }
  get any() { return this.d.some(v => v > .05) || this.lost.length > 0 || this.notes.length > 0 || this.tank[0] + this.tank[1] > 0; }
  /** level of play: how unforgiving metal is */
  get lv() { return this.T.G.lv ?? 1; }
  spot(p, r, k = 1) { this.spots.push({ p, r, k }); if (this.spots.length > 10) this.spots.splice(Math.max(0, this.spots.findIndex(s => !s.fire && s.kind !== 4)), 1); this.ver++; return this.spots.at(-1); }
  /** part of engine i's own wing: where its fire eats */
  root(i) { const a = this.T.at(i), s = this.side(i); return s === 2 ? [a[0] + 1, a[1] + 1, 0] : [a[0] - (X.big ? 5 : 2.6), a[1] + (X.id === 'atr' ? .5 : X.big ? 2.2 : 1), a[2]]; }
  /** an engine has come apart. Where its pieces go is luck */
  burst(i) {
    const T = this.T, h = T.h, s = this.side(i), q = R(), H = this.hits = [], hi = X.AC.eng?.[i], A = this.root(i); this.spot(A, X.big ? 2.2 : 1.4, .55);
    if (s < 2) { const t = R(); if (t < (this.lv > 1 ? .02 : .006)) { this.tank[s] = 2; this.d[s] = 1.3; H.push('the fuel in the ' + NAME[s] + ' has gone up'); T.bang(2.4); T.torchW = 3; } else if (t < .20) { this.tank[s] = 2; H.push('fuel is leaking from the ' + NAME[s] + ', and it burns'); } else if (t < .46) { this.tank[s] = 1; H.push('fuel is leaking from the ' + NAME[s]); } else H.push('the fuel tank is tight'); }
    if (q < .42) { T.hyd('GREEN', 0); h.gearK = 0; h.slow = Math.min(h.slow, .7); H.push('one hydraulic system is empty, the gear must go down by hand'); } else if (q < .52) { T.hyd('BLUE', 0); h.flapK = 0; h.slow = Math.min(h.slow, .7); H.push('one hydraulic system is empty, the flaps stand still'); }
    if (R() < (s === 2 ? .7 : .16)) { this.d[2] = Math.max(this.d[2], .6); h.kE *= .75; h.kR *= .7; H.push('the tail is hit'); this.spot([-(X.foot.s0 > 20 ? 24 : 12), 2, 0], X.big ? 2.6 : 1.5, .5); }
    if (X.ne > 3 && hi && R() < .12) { const o = [1, 0, 3, 2][i]; if (!h.dead[o]) { h.dead[o] = 1; H.push(`engine ${o + 1} has swallowed some of it and stopped`); this.also = o; } }
    if (R() < .12) { const l = s === 1 ? 2 : 1; h.tyre[l] = 1; H.push(`the ${l === 1 ? 'left' : 'right'} tyres are cut`); } if (R() < .12 && T.f.alt > 4500 && X.id !== 'b737') { T.prate = Math.max(T.prate, 7000); T.fogIn = 1; H.push('there is a hole in the cabin'); }
    T.later(3.5, () => { if (!T.f.crash) T.say(`Engine ${i + 1} burst: ${H.slice(0, 4).join(', ')}.`); }); this.fly(A, 14); return H;
  }
  /** pieces that come off and fall behind */
  fly(p, n) { for (let k = 0; k < n; k++) this.bits.push(p); }
  /** the wheels met the ground with v metres a second */
  touch(v) {
    const T = this.T, h = T.h, f = T.f; v = Math.abs(v); if (v < 3 || f.crash || T.t - (this.kt ?? -9) < 2) return 0; this.kt = T.t; this.knock = Math.max(this.knock, v); const fpm = Math.round(v * 196.85 / 10) * 10, L = [[0, 1, 2][1 + (f.bank > 0 ? 1 : 0)]]; h.any = true; T.bang(.5 + v * .25);
    if (v > 5.9) { const l = f.bank > .6 ? 2 : f.bank < -.6 ? 1 : 1 + (R() * 2 | 0); h.leg[l] = .3; if (v > 7.2) h.leg[3 - l] = .3; h.tyre[l] = 2; this.spot([X.wheels[0][0], -1.2, (l === 1 ? -1 : 1) * Math.abs(X.wheels[0][2])], X.big ? 2.6 : 1.5, .45); if (R() < .35) this.tank[l - 1] = 1; this.notes.push(v > 7.2 ? 'Both main gear legs have collapsed in a very hard landing.' : `The ${l === 1 ? 'left' : 'right'} main gear leg has broken in a hard landing.`); T.say(v > 7.2 ? 'The gear has collapsed! Hold on!' : `The ${l === 1 ? 'left' : 'right'} gear leg has broken!`); this.lost.push(`${l === 1 ? 'left' : 'right'} landing gear`); this.fly([X.wheels[0][0], X.wheels[0][1], (l === 1 ? -1 : 1) * Math.abs(X.wheels[0][2])], 10); this.ver++; return 3; }
    if (v > 4.4) { for (const l of L) { if (R() < .75) { h.tyre[l] = 1.2; T.burst(l); } } this.d[L[0] - 1] = Math.max(this.d[L[0] - 1], .3); this.notes.push('Hard landing: tyres burst, gear and wing roots need an inspection.'); T.say(`That was very hard, ${fpm} feet a minute. Tyres are gone, and she needs an inspection.`); return 2; }
    this.notes.push('Hard landing: gear and wing roots need an inspection.'); T.say(`A hard landing, ${fpm} feet a minute. The engineers have to look at her.`); return 1;
  }
  /** something tears off */
  tear(what, side = R() < .5 ? 0 : 1) {
    const T = this.T, h = T.h, o = this.own, sg = side ? 1 : -1, tip = X.AC.b / 2, n = ['left ', 'right '][side]; h.any = true; this.ver++; T.bang(1.7);
    if (what === 'flap') { this.lost.push(n + 'flap panel'); o.roll += sg * .006; o.cd += .006; o.shake += .15; this.spot([X.wash[0] - 2, .3, sg * tip * .42], X.big ? 2.3 : 1.2, 1.5); }
    if (what === 'elevator') { this.lost.push('part of an elevator'); h.kE *= .6; o.shake += .25; this.spot([-(X.foot.s0 > 20 ? X.AC.b * .5 : 11.5), 2.2, sg * tip * .2], X.big ? 2 : 1.1, 1.5); this.d[2] = Math.max(this.d[2], .8); }
    if (what === 'tip') { this.cut[side] = Math.min(this.cut[side], .84); this.lost.push(n + 'wing tip'); o.roll += sg * .018; o.lift *= .94; o.cd += .008; o.shake += .2; this.d[side] = Math.max(this.d[side], 1); this.fly([X.wash[0] - 4, .6, sg * tip * .9], 26); }
    if (what === 'tail') { this.aft = X.id === 'atr' ? 6.6 : X.id === 'b737' ? 9.5 : X.id === 'b747' ? 21 : X.id === 'a320' ? 12 : 15.5; this.lost.push('the tail'); this.d[2] = 2; this.fly([-this.aft - 2, .5, 0], 20); return 'the tail'; }
    if (what === 'rudder') { this.lost.push('part of the rudder'); h.kR *= .4; o.shake += .2; this.d[2] = Math.max(this.d[2], .8); } this.fly([-6, .4, sg * tip * .5], 10); return this.lost.at(-1);
  }
  /** minutes until a part gives way, or null when nothing eats at it */
  left(k) { return this.rate[k] > 1e-5 ? (2 - this.d[k]) / this.rate[k] / 60 : null; }
  tick(dt) {
    const T = this.T, f = T.f, h = T.h, c = f.ctl, d = this.d, rt = this.rate.fill(0), air = !f.onGround, AC = X.AC, easy = this.lv < 1; if (f.crash) return;
    for (let i = 0; i < X.ne; i++) { const F = T.fire[i]; if (F) { rt[this.side(i)] += F.heat / (F.n > 5 ? 900 : 420); if (!F.sp && !h.gone[i]) { F.sp = this.spot(this.root(i), 1, 0); F.sp.fire = 1; } } }
    if (T.burn) { rt[3] += T.burn.heat / 620; const q = T.fireAt; if (q && !q.sp) { q.sp = this.spot([q.p[0], q.p[1] + (q.low ? 0 : .9), q.p[2] * 1.5], .8, .1); q.sp.fire = 1; q.sp.part = 3; } } for (const s of [0, 1]) if (this.tank[s] === 2) { rt[s] += 1 / 300; if (!this['t' + s]) { this['t' + s] = this.spot([X.wash[0] - 3, .3, (s ? 1 : -1) * X.AC.b * .24], 1, 0); this['t' + s].fire = 1; } } const fast = Math.max(f.ias / AC.vmo, AC.mmo ? f.mach / AC.mmo : 0), slow = easy ? .55 : 1;
    for (let k = 0; k < 4; k++) { rt[k] *= slow; if (rt[k]) { d[k] = Math.min(2, d[k] + rt[k] * dt); h.any = true; } } for (const s of this.spots) if (s.fire) { const k = s.part ?? (Math.abs(s.p[2]) < 1 ? 2 : s.p[2] < 0 ? 0 : 1), v = d[k]; if (rt[k]) { s.r = Math.max(s.r, (X.big ? 1.6 : 1) + v * (X.big ? 3.1 : 1.8)); s.k = Math.max(s.k, v * .9); s.hot = 1; } else s.hot = Math.max(0, (s.hot || 0) - dt * .05); }
    const burning = rt.some(v => v > 0), wing = rt[0] + rt[1] + rt[2] > 0;
    // a fast dive can blow a fire out, or feed it
    if (wing && air && fast > .9 && (this.bt -= dt) < 0) { this.bt = 7; const r = R(); for (let i = 0; i < X.ne; i++) { const F = T.fire[i]; if (!F) continue; if (r < (F.n > 5 ? .10 : .26)) { T.fire[i] = null; T.trail[i] = .5; T.say(`The dive has blown out the fire in engine ${i + 1}!`); } else if (r > .78) { F.heat = Math.min(1.7, F.heat * 1.25); T.say('The wind is feeding it. The fire is bigger.'); } } for (const s of [0, 1]) if (this.tank[s] === 2 && r < .3) { this.tank[s] = 1; T.say('The burning fuel is out. It still leaks.'); } } else if (!wing) this.bt = 6;
    // an honest warning, with the time that is left
    for (let k = 0; k < 4; k++) if (rt[k]) { const n = d[k] > 1.6 ? 4 : d[k] > 1.15 ? 3 : d[k] > .7 ? 2 : d[k] > .25 ? 1 : 0; if (n > this.said[k]) { this.said[k] = n; const m = this.left(k), w = m > 1.4 ? `about ${Math.round(m)} minutes` : m > .7 ? 'a minute' : 'seconds'; T.say([, `The fire is in the ${NAME[k]} now. If it does not go out we have ${w}.`, `The ${NAME[k]} is getting soft. We have ${w}. Land anywhere you can.`, `The ${NAME[k]} will not hold much longer. ${w[0].toUpperCase() + w.slice(1)}!`, `The ${NAME[k]} is going!`][n]); } }
    if (this.was && !burning && d.some(v => v > .15)) { const k = d.indexOf(Math.max(...d)); this.said.fill(0); T.say(`The fire is out. The ${NAME[k]} is ${d[k] > 1.2 ? 'badly hurt' : d[k] > .6 ? 'damaged' : 'scorched'}, but it will not get worse. Keep her slow and gentle.`); } this.was = burning;
    // what the damage does: towards the side that is hurt, no more when the fire is out
    const o = this.own, y = v => clamp(v - .55, 0, 1.45), L = y(d[0]), Rr = y(d[1]), add = (k, v) => { const n = 'w' + k, p = this[n] ?? 0; if (Math.abs(v - p) > 1e-7) { h[k] += v - p; this[n] = v; h.any = true; } }; add('roll', (Rr - L) * .021 + o.roll); add('yaw', o.yaw + (Rr - L) * .0018); add('cd', (L + Rr) * .006 + o.cd); add('leak', (this.tank[0] ? 2.2 : 0) + (this.tank[1] ? 2.2 : 0)); { const v = (1 - .09 * (L + Rr)) * o.lift, p = this.wl ?? 1; if (v !== p) { h.lift *= v / p; this.wl = v; } }
    const top = Math.max(L, Rr); if (top > 0) h.kA = Math.min(h.kA, 1 - .42 * top / 1.45); if (d[2] > .55) { h.kE = Math.min(h.kE, 1 - .5 * y(d[2])); h.kR = Math.min(h.kR, 1 - .5 * y(d[2])); } if (d[3] > .9) h.slow = Math.min(h.slow, .6);
    // too fast, or pulled too hard
    this.g += (f.gz - this.g) * Math.min(1, dt * 9); const weak = Math.max(...d) * .09, lim = (easy ? 1.24 : 1.13) - weak, gl = (easy ? 4.6 : 3.7) - weak * 6; let s = 0; if (air) { if (fast > lim) s += (fast - lim) * .62; if (this.g > gl) s += (this.g - gl) * .30; if (this.g < -1.7) s += (-1.7 - this.g) * .3; } this.over = air && fast > lim - .09 ? fast : 0;
    add('shake', o.shake + (this.over ? clamp((fast - lim + .09) * 5, .1, 1.5) : 0)); if (s) { h.any = true; const a = this.st; this.st += s * dt; if (s > .4 && this.lv > 0) this.pulled = 1; const P = (v, fn) => a < v && this.st >= v && fn(); P(.02, () => T.say(this.g > gl ? 'Easy! You will pull the wings off!' : 'Too fast! She is shaking herself to pieces!')); P(.22, () => T.say(`We have lost ${art(this.tear('flap'))}!`)); P(.45, () => T.say(`${cap(this.tear(R() < .5 ? 'elevator' : 'rudder'))} is gone!`)); P(.7, () => T.say(`The ${this.tear('tip')} has broken off!`)); if (this.st >= 1) return this.end(this.g > gl ? 'the load on the wings' : 'speed'); }
    for (let k = 0; k < 4; k++) if (d[k] >= 2) { if (T.c.role() !== 'pilot') { d[k] = 1.95; continue; } return this.end('fire', k); }
  }
  end(why, k = -1) { const f = this.T.f; if (k === 0 || k === 1) this.cut[k] = .45; this.ver++; this.T.bang(2.4); f.crash = { why, vs: f.vs, gs: f.gs, air: !f.onGround, part: k >= 0 ? NAME[k] : why === 'speed' ? 'tail' : 'wing', alt: f.alt }; }
  // ------------------------------------------------------------------ the little picture on the checklist page
  svg() {
    const T = this.T, h = T.h, C = v => v > 1.15 ? '#b3141b' : v > .6 ? '#e0701a' : v > .12 ? '#e8b92c' : '#c9b98e', d = this.d, E = X.AC.eng || [[0, -4.05], [0, 4.05]], sp = X.AC.b / 2, W = 92, kx = W / sp, e = E.map((q, i) => { const tail = Math.abs(q[1]) < 1, x = 100 + q[1] * kx, y = tail ? 103 : X.id === 'atr' ? 42 : 46 + Math.abs(q[1]) * kx * .36 - 8, f = T.fire[i], col = f ? '#b3141b' : h.gone[i] ? 'none' : h.dead[i] || !T.f.ctl.engOn[i] ? '#3a2a20' : '#c9b98e'; return `<rect x="${x - 3.5}" y="${y}" width="7" height="14" rx="3" fill="${col}" stroke="#3a1a0c"/>${f ? `<path d="M${x - 3} ${y + 15}q3 12 3 12t3-12z" fill="#e0701a"/>` : ''}`; }).join(''), atr = X.id === 'atr', w = (s, v, cut, tk) => { const g = s ? 1 : -1, t = W * (cut < 1 ? cut : 1), a = atr ? [42, 54, 46, 52] : [44, 66, 44 + .42 * t, 50 + .45 * t]; return `<path d="M${100 + g * 6} ${a[0]}L${100 + g * t} ${a[2]}V${a[3]}L${100 + g * 6} ${a[1]}Z" fill="${C(v)}" stroke="#3a1a0c"/>${tk ? `<path d="M${100 + g * W * .45} 78q-4 7 0 9q4-2 0-9" fill="${tk > 1 ? '#b3141b' : '#2d6c9c'}"/>` : ''}`; }, ty = atr ? 100 : 104, tl = C(d[2]);
    return `<svg viewBox="0 0 200 124" width="172" height="107" role="img" aria-label="${this.words().join('. ') || 'No damage'}">${w(0, d[0], this.cut[0], this.tank[0])}${w(1, d[1], this.cut[1], this.tank[1])}<path d="M100 4q7 4 7 18v72l-4 24h-6l-4-24v-72q0-14 7-18z" fill="${C(d[3])}" stroke="#3a1a0c"/><path d="M94 ${ty}L70 ${ty + 9}v5l24-4zM106 ${ty}L130 ${ty + 9}v5l-24-4z" fill="${tl}" stroke="#3a1a0c"/>${e}</svg>`;
  }
  /** the same in words */
  words() {
    const a = [], T = this.T; for (let k = 0; k < 4; k++) { const v = this.d[k], m = this.left(k); if (m != null) a.push(`${cap(NAME[k])} burns, ${m > 1.4 ? `${Math.round(m)} minutes left` : 'less than a minute left'}`); else if (v > .15) a.push(`${cap(NAME[k])} ${v > 1.15 ? 'badly hurt' : v > .6 ? 'damaged' : 'scorched'}`); } for (const s of [0, 1]) if (this.tank[s]) a.push(`${s ? 'Right' : 'Left'} tank leaks${this.tank[s] > 1 ? ' and burns' : ''}`); for (const l of this.lost) a.push('Lost: ' + l); if (!T.deck.sw.GREEN && T.h.gearK === 0) a.push('Gear by hand only'); for (const t of this.notes.slice(-3)) a.push(t); return a;
  }
}
const cap = s => s[0].toUpperCase() + s.slice(1), art = s => /^part/.test(s) ? s : 'the ' + s;
void HOLD;
