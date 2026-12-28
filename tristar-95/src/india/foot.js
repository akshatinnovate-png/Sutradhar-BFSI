// On foot in the India world: out of doors in an airport's own frame, up the steps, and along the aisle of the aircraft, on the ground or in the air.
import { qrot } from '../fdm.js';
import { clamp, distance } from '../geo.js';
import { FLOOR, ROWS, rowS } from '../atr/cabin.js';
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], conj = q => [-q[0], -q[1], -q[2], q[3]], EYE = 1.62, SILL = FLOOR - .22;
/** the ATR in its own axes: nose +X, up +Y, right +Z. where the steps are, where the aisle runs */
export const ATR = {
  door: { x: [-5.68, -4.96], z: -1.16, foot: -2.52 }, eye: 1.55,
  hull: [[-12.4, 9.9, 1.5], [-3.2, 1.4, 2.6]],
  /** half width free at x, or 0 */
  aisle(x) { const s = 10.02 - x; return s < 2.95 ? 0 : s < 3.5 ? .16 : s < 5.3 ? .20 : s < 14.80 ? .13 : s < 14.95 ? .17 : s < 15.74 ? .62 : s < 16.0 ? .17 : s < 16.75 ? .15 : 0; },
};
export class Foot {
  constructor(o) { Object.assign(this, o); this.sp = 'f'; this.p = [0, 0, 0]; this.yaw = 0; this.pit = -.04; this.step = 0; this.v = 0; this.site = null; this.aim = null; this.bob = 0; }
  // ------------------------------------------------------------ frames
  get B() { return this.site.basis; }
  toE(p) { const b = this.B; return [0, 1, 2].map(i => b.o[i] + b.x[i] * p[0] + b.y[i] * p[1] + b.z[i] * p[2]); }
  fromE(e) { const b = this.B, d = sub(e, b.o); return [dot(d, b.x), dot(d, b.y), dot(d, b.z)]; }
  dirE(v) { const b = this.B; return [0, 1, 2].map(i => b.x[i] * v[0] + b.y[i] * v[1] + b.z[i] * v[2]); }
  /** field point as the aircraft sees it */
  body(p) { return qrot(conj(this.f.q), sub(this.toE(p), this.f.pos)); }
  field(b) { const w = qrot(this.f.q, b); return this.fromE(w.map((v, i) => v + this.f.pos[i])); }
  get dir() { const c = Math.cos(this.pit); return [Math.cos(this.yaw) * c, Math.sin(this.pit), Math.sin(this.yaw) * c]; }
  open() { return this.door() > .85; }
  /** height of the floor under a field point, null where nobody can stand */
  floor(p) {
    const f = this.f, b = this.body(p), D = this.ac.door; this.lane = b[0] > D.x[0] && b[0] < D.x[1] && b[2] < D.z + .3 && b[2] > D.foot - .5 ? b : null;
    if (Math.hypot(b[0], b[2]) < 40 && Math.abs(b[1]) < 6) { if (this.lane && this.open() && f.onGround) { const t = clamp((D.z - b[2]) / (D.z - D.foot), 0, 1); return p[1] + (SILL - (SILL + 2.35) * t) - b[1]; } const s = Math.abs(b[2]); for (const [x0, x1, w] of this.ac.hull) if (b[0] > x0 && b[0] < x1 && s < w) return null; if (this.moving && Math.abs(b[0] - 3.3) < 1.0 && Math.abs(s - 4.05) < 2.4) return null; if (this.lane && !this.open()) return null; }
    return this.site.floor(p[0], p[2], p[1]);
  }
  /** put somebody down in the open air */
  land(x, z, yaw) { this.sp = 'f'; this.p = [x, 0, z]; this.p[1] = this.site.floor(x, z, 0) ?? 0; this.yaw = yaw; this.pit = -.03; this.v = 0; }
  /** in the aisle beside station s */
  aboard(s, yaw = 0) { this.sp = 'c'; const x = 10.02 - s; this.p = [clamp(x, -6.65, 6.95), SILL, 0]; this.yaw = yaw; this.pit = -.08; this.v = 0; }
  turn(dx, dy) { this.yaw += dx; this.pit = clamp(this.pit - dy, -1.35, 1.3); }
  move(dt, fw, rt, run) {
    const n = Math.hypot(fw, rt), want = n > .05 ? (this.sp === 'c' ? 1.15 : run ? 5.2 : 1.75) * Math.min(1, n) : 0; this.v += (want - this.v) * Math.min(1, dt * 9); if (this.v < .02) { this.v = 0; this.bob *= .9; return; } if (n > .05) this.h = Math.atan2(fw * Math.sin(this.yaw) + rt * Math.cos(this.yaw), fw * Math.cos(this.yaw) - rt * Math.sin(this.yaw)); const d = this.v * dt, dx = Math.cos(this.h) * d, dz = Math.sin(this.h) * d;
    this.step += d / (run ? 1.5 : .74); if (Math.floor(this.step) !== this.lastS) { this.lastS = Math.floor(this.step); this.onStep?.(this.sp === 'c' ? 'cabin' : this.site.under?.(this.p) || 'stone'); } this.bob = Math.sin(this.step * Math.PI) * .012;
    if (this.sp === 'f') { const at = q => { const h = this.floor(q); return h == null || Math.abs(h - this.p[1]) > .52 ? null : h; }, go = (a, b) => { const q = [this.p[0] + a, this.p[1], this.p[2] + b]; const h = at(q); if (h == null) return false; const r = .24, l = Math.hypot(a, b) || 1; if (!this.lane && at([q[0] + a / l * r, q[1], q[2] + b / l * r]) == null) return false; q[1] = h; this.p = q; return true; }; go(dx, dz) || go(dx, 0) || go(0, dz); const h = this.floor(this.p); if (h != null) this.p[1] = h; if (this.lane && this.open() && this.lane[2] > this.ac.door.z) this.enter(); }
    else { const w = this.ac.aisle(this.p[0] + dx); if (w && (!this.shut || !this.shut(this.p[0], this.p[0] + dx))) this.p[0] += dx; const W = this.ac.aisle(this.p[0]); const lim = this.p[0] > this.ac.door.x[0] && this.p[0] < this.ac.door.x[1] && this.open() && this.f.onGround ? -1.35 : -W; this.p[2] = clamp(this.p[2] + dz, lim, W); if (this.p[2] < this.ac.door.z - .04) this.leave(); }
  }
  enter() { const b = this.body(this.p), D = this.dirB(); this.sp = 'c'; this.p = [clamp(b[0], -5.6, -5.05), SILL, this.ac.door.z + .05]; this.yaw = Math.atan2(D[2], D[0]); this.onBoard?.(true); }
  leave() { const w = qrot(this.f.q, this.dir), b = this.B, l = [dot(w, b.x), dot(w, b.y), dot(w, b.z)]; const q = this.field([this.p[0], SILL, this.ac.door.z - .02]); this.sp = 'f'; this.p = q; this.yaw = Math.atan2(l[2], l[0]); this.onBoard?.(false); }
  dirB() { return qrot(conj(this.f.q), this.dirE(this.dir)); }
  /** eye position: in the aircraft's axes when aboard, in the field's otherwise */
  get eye() { return [this.p[0], this.p[1] + (this.sp === 'c' ? this.ac.eye : EYE) + this.bob, this.p[2]]; }
  /** what the middle of the view rests on: {p, r, name, act}; L is in the frame the feet are in */
  seek(L, reach = 2.3) { const E = this.eye, D = this.dir; let b = -1, best = null; for (const u of L) { if (u.on && !u.on()) continue; const d = sub(u.p, E), l = Math.hypot(...d); if (l > (u.far || reach) || l < .05) continue; const c = dot(d, D) / l, lim = Math.cos(Math.atan((u.r + .08) / l)); const k = (c - lim) / (1 - lim); if (c > lim && k > b) { b = k; best = u; } } return this.aim = best; }
}
void distance; void ROWS; void rowS;
