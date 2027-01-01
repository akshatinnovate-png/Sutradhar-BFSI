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
    this.flapK = 1; this.kE = this.kA = this.kR = 1; this.bE = this.bA = this.bR = 0; this.jE = this.jA = this.jR = null; this.run = 0; this.slow = 1; this.spoil = null; this.cg = 0;
    /* air: extra drag, share of lift left, rolling and yawing moments of damage */
    this.cd = 0; this.lift = 1; this.roll = 0; this.yaw = 0; this.leak = 0; this.shake = 0; this.revAir = a(0);
  }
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
