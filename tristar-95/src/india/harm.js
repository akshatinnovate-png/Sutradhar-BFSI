// What can be broken on an aircraft. The flight models read this sheet at every step; src/india/trouble.js writes it.
import { clamp } from '../geo.js';
export class Harm {
  constructor(n) { this.n = n; this.reset(); }
  reset() {
    const a = v => Array(this.n).fill(v); this.any = false;
    /* engines: top = most power it gives, dead = will not run, stick = spool frozen here, surge = bangs, gone = fell off, norev = no reverse, shut = lever held closed, prop = drag of a propeller that will not feather */
    this.top = a(1); this.dead = a(0); this.stick = a(null); this.surge = a(0); this.gone = a(0); this.norev = a(0); this.drag = a(0);
    /* gear: how far each leg goes (nose, left, right), whether the lever works, tyres, brakes left and right, steering */
    this.leg = [1, 1, 1]; this.gearK = 1; this.tyre = [0, 0, 0]; this.brk = [1, 1]; this.nws = 1;
    /* flaps, controls: k = how much is left, b = pushed off by, jam = held here */
    this.flapK = 1; this.kE = this.kA = this.kR = 1; this.bE = this.bA = this.bR = 0; this.jE = this.jA = this.jR = null; this.run = 0; this.slow = 1; this.pow = 1; this.spoil = null; this.cg = 0;
    /* air: extra drag, share of lift left, rolling and yawing moments of damage */
    this.cd = 0; this.lift = 1; this.roll = 0; this.yaw = 0; this.leak = 0; this.shake = 0; this.revAir = a(0);
  }
  /** how fast the surfaces still move: broken lines, and what drives the pumps */
  get rate() { return this.slow * this.pow; }
  /** thrust of engine i after what happened to it */
  push(i, F, t) { if (this.gone[i]) return 0; if (this.surge[i]) { const u = (t * 1.7 + i * .37) % 1; F *= u < .12 ? -.12 : 1 - .45 * this.surge[i]; } return F - this.drag[i]; }
  /** surfaces after jams, weak hydraulics and bent hinges */
  hold(d) { d[0] = this.jE ?? clamp(d[0] * this.kE + this.bE, -1, 1); d[1] = this.jA ?? clamp(d[1] * this.kA + this.bA, -1, 1); d[2] = this.jR ?? clamp(d[2] * this.kR + this.bR, -1, 1); return d; }
}
/** what the hull does when it meets the ground with no wheel in between: it slides, if it is let down gently and level */
export function slide(self, t, h, w, F, Mb, m, b, qrot, qinv, cross) {
  const hard = self.vs < (self.touchVs < -4.6 && self.touchVs > -9 ? -9 : -4.6) || Math.abs(self.bank) > (t[3] === 'wing tip' ? 24 : 17) || self.pitch < -13 || h < -1.6 || self.gs > 125; if (hard) return false;
  const r = [t[0], t[1], t[2]], g = 9.80665, vr = qrot(self.q, cross(self.w, r)), v = [0, 1, 2].map(k => self.vel[k] + vr[k]), vu = v[0] * b.u[0] + v[1] * b.u[1] + v[2] * b.u[2], hv = v.map((x, k) => x - vu * b.u[k]), s = Math.hypot(...hv), N = clamp(m * g * (-h * 3.2 - vu * .55), 0, m * g * 2.2), mu = t[3] === 'wing tip' ? .22 : .34;
  const f = b.u.map((u, k) => u * N - hv[k] / Math.max(1, s) * N * mu), T = cross(r, qrot(qinv(self.q), f)); for (let k = 0; k < 3; k++) { F[k] += f[k]; Mb[k] += T[k]; self.w[k] *= .9985; } self.slid = (self.slid || 0) + 1; self.sliding = self.t; if (s > 4 && self.slid % 6 === 0) self.events.push(['scrape', t[3], r]); return true;
}
/** Water. Let down gently, level and slowly with the wheels up, she stays in one piece and floats for a while; not quite so gently, the tail comes off; hard or banked, she breaks up. True while she is on it. */
export function float(self, agl, F, b, m) {
  const y = self.keel ||= Math.min(...(self.belly || [-2.6])), S = self.sea; if (!S) { if (agl > Math.max(-y * .96, (self.pods ||= Math.max(0, ...self.low)) * 1.02)) return false; const v = -self.vs, k = (self.ctl.gear || self.gear > .3 ? 1.6 : 0) + Math.max(0, v - 1.8) * .85 + Math.max(0, Math.abs(self.bank) - 3) * .22 + Math.max(0, self.gs - 78) * .075 + Math.max(0, 2.5 - self.pitch) * .32 + Math.max(0, self.pitch - 14) * .3; self.sea = { k, t: 0, whole: k < 1.2, life: k < 1.2 ? 1500 : 260 - 30 * Math.min(4, k), v, gs: self.gs, bank: self.bank, pitch: self.pitch }; if (k > 4.2) { self.crash = { why: 'the water', vs: self.vs, gs: self.gs }; return true; } self.touchVs = self.vs; self.touchAt = [self.lat, self.lon]; self.events.push(['splash', k]); }
  const s = self.sea; s.t += 1 / 60; self.ctl.engOn.fill(0); const H0 = -y * (.42 + (y > -2 ? .5 : 0) - .36 * clamp((s.t - s.life * .35) / (s.life * .65), 0, 1)), vu = self.vel[0] * b.u[0] + self.vel[1] * b.u[1] + self.vel[2] * b.u[2], h = self.vel.map((v, i) => v - vu * b.u[i]), sp = Math.hypot(...h), N = m * 9.80665 * clamp(1 + (H0 - agl) * 1.1, 0, 5) - m * vu * 2.6, D = m * (sp > 1 ? .5 + sp * .135 : sp * .6); for (let i = 0; i < 3; i++) F[i] += b.u[i] * N - h[i] / Math.max(.5, sp) * D; const r = Math.PI / 180, w = self.w, sw = Math.sin(s.t * .8) * .8; w[0] += ((-self.bank + sw) * r * .9 - w[0] * 1.5) / 60; w[2] += (((s.whole ? 1.2 : 3.5) - self.pitch) * r * .9 - w[2] * 1.5) / 60; w[1] *= .985; return true;
}
