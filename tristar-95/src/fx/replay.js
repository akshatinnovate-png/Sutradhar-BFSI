// The last minutes once more: remembers where the aircraft was and how its parts stood, and plays that back.
const HZ = 15, MAX = HZ * 100, ONE = ['flap', 'gear', 'spoil', 'elev', 'ail', 'rud', 'revp', 'steer', 'wheel', 'gz'], ARR = ['n1', 'np', 'nh', 'blade', 'comp'];
const slerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const s = d < 0 ? -1 : 1, q = a.map((v, i) => v + (b[i] * s - v) * t), l = Math.hypot(...q); return q.map(v => v / l); };
export class Replay {
  constructor(f) { this.f = f; this.L = []; this.acc = 0; this.on = false; this.rate = 1; }
  clear() { this.L.length = 0; this.on = false; }
  snap() { const f = this.f, o = { t: f.t, p: f.pos.slice(), v: f.vel.slice(), q: f.q.slice(), g: f.onGround }; for (const k of ONE) o[k] = f[k] || 0; for (const k of ARR) o[k] = f[k] ? f[k].slice() : null; return o; }
  rec(dt) { if ((this.acc += dt) < 1 / HZ) return; this.acc = 0; this.L.push(this.snap()); if (this.L.length > MAX) this.L.shift(); }
  get ok() { return this.L.length > HZ * 4; }
  /** back: how many seconds before the end to begin */
  start(back = 40) { this.keep = this.snap(); this.on = true; const L = this.L; this.t0 = L[0].t; this.t1 = L.at(-1).t; this.t = Math.max(this.t0, this.t1 - back); this.i = 0; }
  put(a, b, k) { const f = this.f; for (let i = 0; i < 3; i++) { f.pos[i] = a.p[i] + (b.p[i] - a.p[i]) * k; f.vel[i] = a.v[i] + (b.v[i] - a.v[i]) * k; } f.q = slerp(a.q, b.q, k); for (const n of ONE) f[n] = a[n] + (b[n] - a[n]) * k; for (const n of ARR) if (a[n]) for (let i = 0; i < a[n].length; i++) f[n][i] = a[n][i] + (b[n][i] - a[n][i]) * k; f.onGround = a.g; f.derive(); }
  /** true as long as there is something to show */
  tick(dt) { const L = this.L; this.t += dt * this.rate; if (this.t >= this.t1) { this.t = this.t0 > this.t1 - 40 ? this.t0 : this.t1 - 40; this.i = 0; this.loop = 1; } while (this.i < L.length - 2 && L[this.i + 1].t < this.t) this.i++; while (this.i > 0 && L[this.i].t > this.t) this.i--; const a = L[this.i], b = L[this.i + 1]; this.put(a, b, Math.max(0, Math.min(1, (this.t - a.t) / Math.max(1e-3, b.t - a.t)))); const f = this.f; f.agl = f.alt - f.ground(f.lat, f.lon); }
  stop() { if (!this.on) return; this.on = false; this.put(this.keep, this.keep, 0); this.f.t = this.keep.t; }
  /** where the wheels touched, else where it ended */
  touch() { const L = this.L; for (let i = L.length - 1; i > 0; i--) if (L[i].g && !L[i - 1].g) return L[i]; return L.at(-1); }
}
