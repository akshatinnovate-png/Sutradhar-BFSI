// Other people's flights at Delhi: they come in over the west, land on the second runway, taxi round and leave again.
import { R, clamp } from '../geo.js';
const G = 3.05 * Math.PI / 180, V = 68, smooth = t => t * t * (3 - 2 * t);
export class Traffic {
  /** a, b: runway ends; back: taxi route from b to a, all in the ground frame */
  constructor(a, b, back, jets) {
    this.a = a; this.b = b; const l = this.L = Math.hypot(b[0] - a[0], b[1] - a[1]); this.d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; this.th = Math.atan2(this.d[1], this.d[0]); const P = []; back.forEach((p, i) => { if (!i || i === back.length - 1) { P.push(p); return; } const A = back[i - 1], B = back[i + 1], la = Math.hypot(p[0] - A[0], p[1] - A[1]), lb = Math.hypot(B[0] - p[0], B[1] - p[1]), r = Math.min(46, la * .45, lb * .45), u = [(A[0] - p[0]) / la * r, (A[1] - p[1]) / la * r], v = [(B[0] - p[0]) / lb * r, (B[1] - p[1]) / lb * r]; for (let k = 0; k <= 8; k++) { const t = k / 8, q = 1 - t; P.push([p[0] + u[0] * q * q + v[0] * t * t, p[1] + u[1] * q * q + v[1] * t * t]); } }); this.P = P; this.D = [0]; for (let i = 1; i < P.length; i++) this.D.push(this.D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    // the times: final, landing roll, taxi with a hold at the end, take-off roll and climb, a long way round out of sight
    this.t1 = 150; this.t2 = this.t1 + 52; this.t3 = this.t2 + this.D[this.D.length - 1] / 8.5 + 25; this.t4 = this.t3 + 34; this.t5 = this.t4 + 120; this.T = this.t5 + 30; this.J = jets; this.t = 60;
  }
  at(t) {
    const go = (l, h, p) => [this.a[0] + this.d[0] * l, this.a[1] + this.d[1] * l, h, this.th, p]; t = ((t % this.T) + this.T) % this.T; const td = 420;
    if (t < this.t1) { const d = (this.t1 - t) * V, h = d * Math.tan(G), f = Math.exp(-d / 260); return go(td - d, h * (1 - f), .055 + f * .03); }
    if (t < this.t2) { const q = (t - this.t1) / (this.t2 - this.t1), D = this.L - td, S = V * (this.t2 - this.t1), k = D / S; const x = q + (k * 0), l = td + D * (1 - Math.pow(1 - x, 1 / k)); return go(l, 0, .085 * clamp(1 - q * 6, 0, 1)); }
    if (t < this.t3) { const D = this.D, E = D[D.length - 1], q = clamp((t - this.t2) / (this.t3 - this.t2 - 25), 0, 1), l = E * (q < .04 ? q * q * 12.5 : q > .96 ? 1 - (1 - q) * (1 - q) * 12.5 : .02 + (q - .04) * .96 / .92); let i = 0; while (i < D.length - 2 && D[i + 1] < l) i++; const u = (l - D[i]) / (D[i + 1] - D[i] || 1), A = this.P[i], B = this.P[i + 1], C = this.P[Math.min(i + 2, this.P.length - 1)], h = Math.atan2(B[1] - A[1], B[0] - A[0]); let h2 = C === B ? h : Math.atan2(C[1] - B[1], C[0] - B[0]), e = h2 - h; while (e > Math.PI) e -= 6.28318; while (e < -Math.PI) e += 6.28318; return [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, 0, h + e * smooth(u), 0]; }
    if (t < this.t4) { const q = t - this.t3; return go(1.05 * q * q, 0, .12 * smooth(clamp((q - 29) / 5, 0, 1))); }
    if (t < this.t5) { const q = t - this.t4, l0 = 1.05 * 34 * 34; return go(l0 + 73 * q, 8.5 * Math.max(0, q - 2.2 * (1 - Math.exp(-q / 2.2))), .20); }
    return null;
  }
  update(dt) { this.t += Math.min(dt, 1); this.J.forEach((j, i) => { const s = this.at(this.t + i * this.T / this.J.length); j.g.visible = !!s; if (!s) return; const [x, z, h, a, p] = s; j.g.position.set(x, h - (x * x + z * z) / (2 * R), z); j.g.rotation.set(0, -a, p, 'YZX'); }); }
}
