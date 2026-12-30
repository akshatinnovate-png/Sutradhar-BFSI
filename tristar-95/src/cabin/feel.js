// What the body notices: pushed into the seat when the thrust comes on, thrown forward by the brakes, bumped by rough air and by the joints of the runway,
// and ears that close on the way down. Head and neck are a damped spring that is shaken by the aircraft.
import * as T from '../../lib/three.module.min.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), PI2 = Math.PI * 2;
/** smooth noise with a period of about a second */
const wob = (t, k) => Math.sin(t * 2.1 + k) * .5 + Math.sin(t * 3.7 + k * 2.3) * .32 + Math.sin(t * 6.1 + k * 4.1) * .18;
export class Feel {
  constructor() { this.p = [0, 0, 0]; this.v = [0, 0, 0]; this.a = 0; this.v0 = 0; this.t = 0; this.rough = 0; this.to = 0; this.gust = 0; this.tg = 1; this.ears = 0; this.h0 = 0; this.q = new T.Quaternion(); this.e = new T.Euler(); this.on = true; }
  /** wheels on the runway: sink in m/s */
  bump(sink) { this.v[1] -= clamp(sink, .3, 4) * .16; this.v[0] += .10; }
  jolt(k = 1) { this.v[1] += (Math.random() - .6) * .34 * k; this.v[2] += (Math.random() - .5) * .22 * k; this.v[0] += (Math.random() - .5) * .10 * k; }
  /** the bottom drops out: half a second of falling, then the floor comes back */
  drop(k) { this.fall = .28 + .22 * k; this.fk = k; this.n0 = (this.n0 || 0) + 1; }
  /** s: {v speed, moving, ground, alt m, sit: seated and strapped} ; dt real seconds, k how fast time runs */
  tick(dt, s, k = 1) {
    this.t += dt; const h = Math.min(dt, .05), acc = s.moving && dt > 0 ? clamp((s.v - this.v0) / (dt * k), -6, 6) : 0; this.v0 = s.v; this.a += ((k > 2 ? acc * .4 : acc) - this.a) * Math.min(1, dt * 5); this.rough += (this.to - this.rough) * Math.min(1, dt * .8); const R = this.rough;
    if (R > .02 && (this.tg -= dt) < 0) { this.tg = .25 + Math.random() * 1.5 / (.4 + R); this.gust = (Math.random() - .5) * 2; this.jolt(R * (.6 + Math.random())); if (R > .55 && Math.random() < .16 + R * .10) this.drop(Math.min(2.8, R * (.6 + Math.random() * .6))); }
    if (this.fall > 0) { this.fall -= dt; this.v[1] += 2.6 * this.fk * h; this.sink = (this.sink || 0) + (this.fk * 1.0 - (this.sink || 0)) * Math.min(1, dt * 7); if (this.fall <= 0) { this.v[1] -= .42 * this.fk; this.hit = this.fk; } } else this.sink = (this.sink || 0) * (1 - Math.min(1, dt * 1.6)); const lim = .045 + Math.min(.17, R * .06), g = s.sit ? 1 : 1.35, f = [-this.a * 1.15, R * (wob(this.t * 1.9, 1) * 1.7 + wob(this.t * 4.6, 5) * 1.5), R * (wob(this.t * 1.5, 4) * 1.2 + wob(this.t * 3.9, 2) * .7)], w = 6.6, c = 5.2; if (s.moving && s.ground) { const q = Math.min(1, s.v / 45); f[1] += q * 1.5 * Math.sin(this.t * 61) * Math.sin(this.t * 23); f[2] += q * .5 * Math.sin(this.t * 17.3) * Math.sin(this.t * 5.1); const n = Math.floor((this.d = (this.d || 0) + s.v * dt) / 7.5); if (n !== this.n) { this.n = n; this.v[1] -= .012 * Math.min(1, s.v / 12); } }
    for (let i = 0; i < 3; i++) { this.v[i] += (f[i] * g - w * w * this.p[i] * .9 - c * this.v[i]) * h; this.p[i] = clamp(this.p[i] + this.v[i] * h, i ? -lim : -.10, i ? lim : .13); }
    // ears: cabin pressure follows the aircraft at a fraction of its speed; a swallow clears them
    const dh = s.moving && !s.ground ? (s.alt - this.h0) / Math.max(dt * k, .001) : 0; this.h0 = s.alt; if (s.away && dh < -3.2 && s.alt < 5200 && !this.clear) this.ears = Math.min(1, this.ears + dt * .05); else this.ears = Math.max(0, this.ears - dt * (this.clear ? 2.4 : .02)); if (this.clear && (this.clear -= dt) <= 0) this.clear = 0;
    this.e.set(R * (.034 * wob(this.t * .62, 7) + .012 * wob(this.t * 1.7, 2)), R * .012 * wob(this.t * .5, 3), -this.a * .0065 + R * .016 * wob(this.t * .8, 9) - (this.sink || 0) * .030); this.q.setFromEuler(this.e);
  }
  swallow() { if (this.ears < .12) return false; this.clear = 14; return true; }
  /** head: forward, up, right in metres, then nod and tilt */
  get head() { return [this.p[0], this.p[1] - Math.abs(this.p[0]) * .10, this.p[2], this.p[0] * -.42 + this.p[1] * .5, this.p[2] * .35 + this.e.x * .35]; }
}
void PI2;
