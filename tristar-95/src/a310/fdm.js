// Six-degree-of-freedom flight model of the Airbus A310-300 (2 x CF6-80C2): same frame and controls as the other two, its own aerodynamics and turbofans.
// Model axes: X forward, Y up, Z starboard. Position and velocity in ECEF metres.
import { R, D2R, R2D, KT, FT, clamp, lerp, smooth, enu, geodetic, ecef, wrap180, wrap360, noise2 } from '../geo.js';
import { isa, cas, qrot, attitude } from '../fdm.js';
export const AC = {
  S: 219, b: 43.9, c: 5.83, oew: 80500, mtow: 150000, mlw: 123000, mzfw: 113000, fuelMax: 48000, T0: 222000,
  I: [8.6e6, 2.3e7, 1.5e7], m0: 110000,
  flaps: [0, 15, 20, 40], names: ['0 / 0', '15 / 15', '15 / 20', '30 / 40'], vfe: [360, 210, 195, 180], vmo: 360, mmo: .84, vle: 270,
  dCL: [0, .44, .58, .88], dCD: [0, .016, .026, .064], cls: [1.45, 2.35, 2.50, 2.85],
  gear: [{ p: [14, -4.458, 0], k: 8.0e5, c: 1.6e5, n: 1 }, { p: [-1.2, -4.49, -4.8], k: 3.7e6, c: 5.6e5 }, { p: [-1.2, -4.49, 4.8], k: 3.7e6, c: 5.6e5 }],
  touch: [[-15.3, -.05, 0, 'tail'], [-7, 1.2, -21.9, 'wing tip'], [-7, 1.2, 21.9, 'wing tip'], [6, -3.35, -8.1, 'engine pod'], [6, -3.35, 8.1, 'engine pod'], [20, -1, 0, 'nose'], [0, -2.4, 0, 'belly']]
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], qinv = q => [-q[0], -q[1], -q[2], q[3]];
export class FDM {
  constructor() {
    this.ctl = { pitch: 0, roll: 0, yaw: 0, thr: [0, 0], rev: false, brake: 0, park: true, flap: 0, gear: 1, spoiler: 0, armSpoil: false, trim: 0, dlc: 1, cws: true, engOn: [1, 1], cond: 1 };
    this.pos = [0, 0, 0]; this.vel = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.w = [0, 0, 0]; this.fuel = 15000; this.payload = 19500; this.n1 = [.2, .2]; this.nh = [.68, .68]; this.np = [.8, .8]; this.tq = [.05, .05]; this.itt = [520, 520]; this.oilT = [70, 70]; this.blade = [8, 8]; this.gh = 4.35; this.flareH = 17; this.revp = 0; this.flap = 0; this.gear = 1; this.spoil = 0; this.elev = 0; this.ail = 0; this.rud = 0; this.stab = 0; this.wind = [0, 0, 0]; this.turb = 0; this.t = 0; this.ground = () => 0; this.crash = null; this.onGround = true; this.gz = 1; this.comp = [0, 0, 0]; this.hold = { th: 0, ph: 0 }; this.touchVs = 0; this.events = []; this.steer = 0; this.wheel = 0; this.dlcp = 0;
  }
  get mass() { return AC.oew + this.payload + this.fuel; }
  place(lat, lon, alt, hdg, { pitch = 0, speed = 0, gamma = 0, onGround = false } = {}) {
    const { e, n, u } = enu(lat, lon), h = hdg * D2R, g = gamma * D2R; this.pos = ecef(lat, lon, onGround ? alt + 4.35 : alt); this.q = attitude(lat, lon, hdg, onGround ? 0 : pitch, 0); this.vel = [0, 1, 2].map(i => ((n[i] * Math.cos(h) + e[i] * Math.sin(h)) * Math.cos(g) + u[i] * Math.sin(g)) * speed); this.w = [0, 0, 0]; this.crash = null; this.onGround = onGround; this.comp = [0, 0, 0]; this.hold.th = onGround ? 0 : pitch; this.hold.ph = 0; this.flap = AC.flaps[this.ctl.flap]; this.gear = this.ctl.gear; this.stab = 0; this.derive();
  }
  derive() {
    const g = geodetic(this.pos), b = enu(g.lat, g.lon); this.lat = g.lat; this.lon = g.lon; this.alt = g.alt; this.b = b; const f = this.f = qrot(this.q, [1, 0, 0]), up = this.uB = qrot(this.q, [0, 1, 0]), r = this.r = qrot(this.q, [0, 0, 1]); const fu = dot(f, b.u); this.pitch = Math.asin(clamp(fu, -1, 1)) * R2D; this.hdg = wrap360(Math.atan2(dot(f, b.e), dot(f, b.n)) * R2D); this.bank = Math.atan2(-dot(r, b.u), dot(up, b.u)) * R2D; const ve = dot(this.vel, b.e), vn = dot(this.vel, b.n); this.vs = dot(this.vel, b.u); this.gs = Math.hypot(ve, vn); this.trk = this.gs > 1 ? wrap360(Math.atan2(ve, vn) * R2D) : this.hdg; this.gamma = Math.atan2(this.vs, Math.max(this.gs, .1)) * R2D; const at = this.at = isa(this.alt); const va = this.va = [0, 1, 2].map(i => this.vel[i] - this.wind[i]); this.tas = Math.hypot(...va); this.mach = this.tas / at.a; this.ias = cas(this.tas, at) / KT;
  }
  step(dt) { const n = Math.max(1, Math.ceil(dt / (1 / 100))), h = dt / n; for (let i = 0; i < n && !this.crash; i++) this.sub(h); this.derive(); }
  sub(dt) {
    this.t += dt; this.derive(); const c = this.ctl, { b, at } = this, m = this.mass, mk = m / AC.m0, I = AC.I.map(v => v * (.35 + .65 * mk)), agl = this.agl = this.alt - this.ground(this.lat, this.lon); const rate = (v, t, r) => v + clamp(t - v, -r * dt, r * dt);
    // --- systems
    this.flap = rate(this.flap, AC.flaps[c.flap], 1.6); this.gear = rate(this.gear, c.gear, 1 / 12); const fi = AC.flaps.findIndex(x => x >= this.flap - 1e-6), f0 = Math.max(0, fi - 1), ft = fi > 0 ? (this.flap - AC.flaps[f0]) / (AC.flaps[fi] - AC.flaps[f0]) : 0, tab = a => lerp(a[f0], a[fi], ft); if (this.flap === 0) this.slat = 0; this.slat = rate(this.slat || 0, c.flap > 0 ? 1 : 0, .12);
    { let sp = c.spoiler; if (this.onGround && this.gs > 20 && Math.max(...c.thr) < .15 || (this.onGround && c.rev)) sp = 1; this.spoil = rate(this.spoil, sp, 1.1); } this.revp = rate(this.revp, c.rev && this.onGround ? 1 : 0, .7);
    // --- engines
    const M = this.mach, sig = at.rho / 1.225; let Fx = 0, Mz = 0, My = 0; this.ff = 0; const thrust = this.thrust = [0, 0], V0 = Math.max(0, dot(this.va, this.f));
    for (let i = 0; i < 2; i++) { // thrust lever -> low-pressure spool -> thrust that thins with height and speed; reverse turns the fan stream round
      const on = c.engOn[i] && this.fuel > 0, rv = c.rev && this.onGround, idle = .235 + .28 * Math.min(1, this.alt / 11000), cmd = on ? idle + (1 - idle) * (rv ? (this.revp > .9 ? .72 : 0) * (c.thr[i] > .02 ? 1 : .55) : clamp(c.thr[i], 0, 1)) : V0 > 40 ? .05 + Math.min(.12, M * .2) : 0; this.n1[i] += (cmd - this.n1[i]) * dt / (!on ? 6 : this.n1[i] < .2 ? 5.5 : this.n1[i] < .5 ? 2.6 : 1.1);
      const n = this.n1[i], x = clamp((n - .2) / .8, 0, 1); let F = on ? AC.T0 * Math.pow(sig, .76) * (1 - .60 * M + .29 * M * M) * Math.pow(x, 1.6) : -2600 * M; this.ff += on ? Math.max(0, F) * (.0000094 + .0000080 * M) + .15 * (.4 + .6 * sig) : 0; F *= 1 - 1.40 * this.revp; thrust[i] = F; Fx += F; Mz += F * 1.93; My += F * [-8.1, 8.1][i];
      this.nh[i] += ((on ? .60 + .42 * Math.pow(x, .55) + .06 * clamp(n / .23, 0, 1) : Math.min(.12, V0 * .001)) * (on ? clamp(n / .2, 0, 1) : 1) - this.nh[i]) * dt / 1.8; this.np[i] = Math.min(1, n / .23 * .8); this.tq[i] = n; this.itt[i] += ((on ? 420 + 440 * Math.pow(x, 1.2) + (n < .2 ? 160 : 0) : 20) - this.itt[i]) * dt / 2.5; this.oilT[i] += ((on ? 80 + 25 * x : 15) - this.oilT[i]) * dt / 60; }
    this.fuel = Math.max(0, this.fuel - this.ff * dt);
    // --- air data in model axes
    const v = qrot(qinv(this.q), this.va); let V = Math.max(this.tas, .5); const tb = this.turb; if (tb > 0 && V > 30) { const t = this.t, k = tb * (agl < 300 ? .6 + agl / 750 : 1) * 1.2; v[1] += (noise2(t * .55, 3) * 1.6 + noise2(t * 1.7, 9) * .8 + noise2(t * 4.1, 1) * .3) * k * 2; v[2] += (noise2(t * .5, 77) * 1.4 + noise2(t * 1.9, 41) * .6) * k * 1.6; }
    const al = Math.atan2(-v[1], Math.max(v[0], .1)), be = Math.asin(clamp(v[2] / V, -1, 1)); this.alpha = al * R2D; this.beta = be * R2D; const q = .5 * at.rho * V * V, [p, , r0] = this.w, yr = -this.w[1], qr = r0, ch = AC.c / (2 * V), bh = AC.b / (2 * V);
    // --- controls: CWS (control-wheel steering) converts stick into attitude rate, as the TriStar's AFCS could
    let de, da, dr = c.yaw; const qS = clamp(8000 / Math.max(q, 1400), .32, 2.6);
    if (c.cws && !(this.onGround && this.ias < 60)) {
      const H = this.hold; if (c.easy && !this.onGround && !(this.ap && this.apOn)) { // point where you want to go: the yoke asks for a climb angle and a bank, the aircraft works out the rest
        this.alF = lerp(this.alF ?? al * R2D, al * R2D, Math.min(1, dt * 1.3)); if (H.gm === undefined) H.gm = this.gamma; if (c.aim) H.gm += clamp((c.pitch > 0 ? c.pitch * 13 : c.pitch * 9) - H.gm, -4.5 * dt, 4.5 * dt); else if (Math.abs(c.pitch) > .02) H.gm = clamp(H.gm + c.pitch * 3.6 * dt, -10, 15); else if (Math.abs(H.gm) < .8) H.gm *= 1 - dt;
        if (this.agl < 22 && this.ctl.gear && V > 20) H.gm = Math.max(H.gm, -(.6 + Math.max(0, this.agl - 4.3) * .17) / V * R2D); // low down with the wheels out the nose comes up by itself: a flare
        if (this.stall || this.lift > .9) H.gm = Math.min(H.gm, this.gamma - 1); H.th = clamp(H.gm + this.alF + clamp((H.gm - this.gamma) * .55, -3, 3) + (1 / Math.max(.6, Math.cos(this.bank * D2R)) - 1) * (this.alF + 3.5), -14, 22); H.ph += clamp(c.roll * 33 - H.ph, -20 * dt, 20 * dt);
      } else { H.gm = undefined; if (Math.abs(c.pitch) > .02) H.th = clamp(H.th + c.pitch * 3.2 * dt, -16, 26);       if (Math.abs(c.roll) > .02) H.ph = clamp(H.ph + c.roll * 14 * dt, -60, 60); else if (Math.abs(H.ph) < 1.2) H.ph *= 1 - dt; } if (this.onGround) { if (this.onGround) { if (Math.abs(c.pitch) < .02) H.th = lerp(H.th, this.pitch, Math.min(1, dt * 3)); H.th = Math.min(H.th, this.pitch + 4); } H.ph = 0; }
      H.th = clamp(H.th, this.pitch - 8, this.pitch + 8); const qd = clamp((H.th - this.pitch) * .62, -4, 4) * D2R + (Math.abs(this.bank) < 75 ? 9.81 / V * Math.sin(this.bank * D2R) ** 2 / Math.max(.3, Math.cos(this.bank * D2R)) : 0), pd = clamp((H.ph - this.bank) * .85, -14, 14) * D2R; de = clamp((qd - qr) * 5.2 * qS, -1, 1); this.stab += clamp(de * 2.2, -1, 1) * dt * (this.onGround ? .0 : .9); da = clamp((pd - p) * 4.2 * qS, -1, 1);
      dr = clamp(c.yaw + (this.onGround ? 0 : -be * 1.6 - yr * 1.0 + 9.81 / V * Math.sin(this.bank * D2R) * 1.0), -1, 1);
    } else { de = c.pitch; da = c.roll; this.hold.th = this.pitch; this.hold.ph = this.bank; this.hold.gm = undefined; this.stab += c.trim * dt * 1.1; dr = clamp(c.yaw - yr * .8, -1, 1); }
    if (this.ap) { const o = this.ap(dt); if (o) { if (o.pitch != null) this.hold.th = o.pitch; if (o.bank != null) this.hold.ph = o.bank; } }
    if (q < 900) { const k = q / 900; de *= k; da *= k; } if (c.lock) de = da = 0; this.stab = clamp(this.stab, -9, 9); this.elev = rate(this.elev, de, 2.4); this.ail = rate(this.ail, da, 2.6); this.rud = rate(this.rud, dr, 1.8);
    // --- aerodynamics
    const pg = 1 / Math.sqrt(1 - Math.min(M, .82) ** 2 * .72), ge = clamp(agl / AC.b, .03, 1), gef = 1 - .55 * Math.exp(-3.8 * ge), dcl = tab(AC.dCL), clm = (tab(AC.cls) - Math.max(0, M - .5) * .9) * (1 - .22 * this.spoil), a0 = .28 + 5.0 * pg * al + dcl * (1 + .08 * (1 - ge)); const lin = a0 - .42 * this.spoil * (1 + .5 * dcl); let CL; const kn = clm - .22; if (lin > kn) { const o = lin - kn; CL = o < .44 ? kn + o - o * o / .88 : Math.max(.55, clm - (o - .44) * .62); } else CL = Math.max(lin, -.9);
    this.stall = lin > clm - .17 && !this.onGround; this.lift = lin / clm; const Mdd = .858 - .09 * Math.max(0, CL - .3), cw = M > Mdd - .06 ? 18 * Math.pow(Math.max(0, M - (Mdd - .06)), 3) + (M > Mdd ? (M - Mdd) * .35 : 0) : 0, CD = .0178 + .044 * CL * CL * gef + tab(AC.dCD) + .0190 * this.gear + .055 * this.spoil + cw + .5 * be * be + (lin > clm ? (lin - clm) * .35 : 0); this.cl = CL; this.cd = CD;
    const CY = -.90 * be + .07 * this.rud, ca = Math.cos(al), sa = Math.sin(al), qSn = q * AC.S; const Fb = [qSn * (CL * sa - CD * ca) + Fx, qSn * (CL * ca + CD * sa), qSn * CY];
    const Cl = -.14 * be - .46 * p * bh + .16 * (CL + .2) * yr * bh + .058 * this.ail + .009 * this.rud, Cn = .16 * be - .034 * p * bh * CL - .28 * yr * bh + .066 * this.rud - .003 * this.ail, Cm = .034 - 1.10 * al - 25 * qr * ch - .012 * dcl + this.stab * .031 + .32 * this.elev + (lin > clm ? -.28 * (lin - clm) : 0) - .012 * this.gear + .01 * this.spoil;
    const Mb = [qSn * AC.b * Cl, -(qSn * AC.b * Cn) + My, qSn * AC.c * Cm + Mz]; // yaw moment is about -Y for nose-right
    // --- ground reaction
    const F = qrot(this.q, Fb); let any = false; const gh = this.alt - agl; let compMain = 0;
    if (agl < 12) for (let i = 0; i < 3; i++) { const g = AC.gear[i]; if (this.gear < .97) { this.comp[i] = 0; continue; } const w = qrot(this.q, g.p), h = agl + dot(w, b.u) , d = -h; if (d <= 0) { this.comp[i] = 0; continue; } any = true; const vp = [0, 1, 2].map(k => this.vel[k]), wl = cross(this.w, g.p), wv = qrot(this.q, wl); for (let k = 0; k < 3; k++) vp[k] += wv[k]; const vu = dot(vp, b.u); if (!this.comp[i] && vu < -.4 && i) { this.touchVs = vu; this.events.push(['touchdown', vu]); } this.comp[i] = d; if (i) compMain += d; const N = clamp(g.k * d - g.c * vu * (vu < 0 ? 1 : .55), 0, 6e6);
      let fw = this.f, rt = this.r; if (g.n) { const st = this.steer = clamp((c.steer != null ? c.steer : c.yaw) * lerp(60, 4, smooth(3, 30, this.gs)), -60, 60) * D2R; fw = [0, 1, 2].map(k => this.f[k] * Math.cos(st) + this.r[k] * Math.sin(st)); rt = [0, 1, 2].map(k => this.r[k] * Math.cos(st) - this.f[k] * Math.sin(st)); }
      const vf = dot(vp, fw), vr = dot(vp, rt), br = g.n ? 0 : Math.max(c.park ? 1 : 0, c.brake) * .46, wet = this.wet ? .7 : 1; let fx = -(.012 + br * wet) * N * clamp(vf / .6, -1, 1), fy = -clamp(vr / Math.max(1.2, Math.abs(vf) * .10), -1, 1) * N * .62 * wet; const G = [0, 1, 2].map(k => b.u[k] * N + fw[k] * fx + rt[k] * fy); for (let k = 0; k < 3; k++) F[k] += G[k]; const gl = qrot(qinv(this.q), G), t = cross([g.p[0], g.p[1] + d, g.p[2]], gl); for (let k = 0; k < 3; k++) Mb[k] += t[k]; }
    this.onGround = any && compMain > .02 || (any && this.gs < 30); this.wheel += this.gs * dt / .60 * (any ? 1 : .98);
    if (agl < 34) for (const t of AC.touch) { const w = qrot(this.q, [t[0], t[1], t[2]]), h = agl + dot(w, b.u); if (h < 0) { const soft = t[3] === 'tail' ||  t[3] === 'wing tip'; if (soft && h > -.6 && this.vs > -4) { this.events.push(['scrape', t[3]]); const up = b.u.map(x => x * -h * 2.4e6); for (let k = 0; k < 3; k++) F[k] += up[k] - this.vel[k] * 9000; const gl = qrot(qinv(this.q), up), T2 = cross([t[0], t[1], t[2]], gl); for (let k = 0; k < 3; k++) Mb[k] += T2[k]; } else { this.crash = { why: t[3], vs: this.vs, gs: this.gs }; return; } } }
    if (any && this.touchVs < -6) { this.crash = { why: 'landing gear collapse', vs: this.touchVs, gs: this.gs }; return; }
    // --- integrate
    const gz = 9.80665; this.gz = dot(F, this.uB) / (m * gz); for (let k = 0; k < 3; k++) { this.vel[k] += (F[k] / m - gz * b.u[k]) * dt; } for (let k = 0; k < 3; k++) this.pos[k] += this.vel[k] * dt;
    const L = [I[0] * this.w[0], I[1] * this.w[1], I[2] * this.w[2]], gy = cross(this.w, L); for (let k = 0; k < 3; k++) this.w[k] = clamp(this.w[k] + (Mb[k] - gy[k]) / I[k] * dt, -2, 2);
    const [x, y, z, w] = this.q, [a, d2, e] = this.w, h = dt / 2, Q = [x + h * (a * w + e * y - d2 * z), y + h * (d2 * w + a * z - e * x), z + h * (e * w + d2 * x - a * y), w - h * (a * x + d2 * y + e * z)], l = 1 / Math.hypot(...Q); this.q = Q.map(k => k * l);
    if (this.onGround && this.gs < .05 && (c.park || c.brake > .3) && Math.max(...this.n1) < .30) { const u = dot(this.vel, b.u); this.vel = b.u.map(k => k * u); this.w[1] *= .9; }
  }
  vref() { return 1.3 * Math.sqrt(2 * this.mass * 9.80665 / (1.225 * AC.S * AC.cls[AC.cls.length - 1])) / KT; }
  vstall(f = this.ctl.flap) { return Math.sqrt(2 * this.mass * 9.80665 / (1.225 * AC.S * AC.cls[f])) / KT; }
  v2() { return 1.2 * this.vstall(1); }
}
