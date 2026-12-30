// Six-degree-of-freedom flight model for the Lockheed L-1011-385-3 TriStar 500 (3 x RB211-524B4).
// Model axes: X forward, Y up, Z starboard. Position / velocity in ECEF metres (non-rotating earth).
import { gust } from './india/gust.js';
import { R, D2R, R2D, KT, FT, clamp, lerp, smooth, enu, geodetic, ecef, wrap180, wrap360 } from './geo.js';
export const AC = {
  S: 329, b: 50.09, c: 7.46, oew: 111300, mtow: 231330, mlw: 166920, mzfw: 153300, fuelMax: 96900, T0: 222400,
  I: [2.05e7, 5.0e7, 3.15e7],   // roll, yaw, pitch at 180 t
  flaps: [0, 4, 10, 14, 18, 22, 27, 33], vfe: [365, 260, 240, 230, 220, 210, 190, 180], vmo: 365, mmo: .88, vle: 270,
  dCL: [0, .16, .30, .36, .42, .48, .58, .68], dCD: [0, .006, .014, .018, .024, .034, .052, .074], cls: [1.32, 1.72, 1.92, 2.02, 2.12, 2.24, 2.40, 2.55],
  gear: [{ p: [17.64, -5.02, 0], k: 1.3e6, c: 2.6e5, n: 1 }, { p: [-1.15, -5.10, -5.49], k: 4.8e6, c: 8.5e5 }, { p: [-1.15, -5.10, 5.49], k: 4.8e6, c: 8.5e5 }],
  touch: [[-14.5, -1.75, 0, 'tail'], [-11, -.5, -24.9, 'wing tip'], [-11, -.5, 24.9, 'wing tip'], [3.4, -4.15, -10, 'engine pod'], [3.4, -4.15, 10, 'engine pod'], [25, -1.7, 0, 'nose'], [0, -3.0, 0, 'belly']]
};
export function isa(h) { let T, p; if (h < 11000) { T = 288.15 - .0065 * h; p = 101325 * Math.pow(T / 288.15, 5.25588); } else { T = 216.65; p = 22632.06 * Math.exp(-(h - 11000) / 6341.62); } return { T, p, rho: p / (287.053 * T), a: Math.sqrt(1.4 * 287.053 * T) }; }
export const cas = (v, at) => { const M = v / at.a, q = at.p * (Math.pow(1 + .2 * M * M, 3.5) - 1); return 340.294 * Math.sqrt(5 * (Math.pow(q / 101325 + 1, 1 / 3.5) - 1)); };
export const tasFromCas = (c, at) => { const q = 101325 * (Math.pow(1 + .2 * (c / 340.294) ** 2, 3.5) - 1); return at.a * Math.sqrt(5 * (Math.pow(q / at.p + 1, 1 / 3.5) - 1)); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const qrot = (q, v) => { const [x, y, z, w] = q, t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
const qinv = q => [-q[0], -q[1], -q[2], q[3]];
export function basisQuat(f, u, r) { const m00 = f[0], m10 = f[1], m20 = f[2], m01 = u[0], m11 = u[1], m21 = u[2], m02 = r[0], m12 = r[1], m22 = r[2], t = m00 + m11 + m22; let s; if (t > 0) { s = .5 / Math.sqrt(t + 1); return [(m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, .25 / s]; } if (m00 > m11 && m00 > m22) { s = 2 * Math.sqrt(1 + m00 - m11 - m22); return [.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; } if (m11 > m22) { s = 2 * Math.sqrt(1 + m11 - m00 - m22); return [(m01 + m10) / s, .25 * s, (m12 + m21) / s, (m02 - m20) / s]; } s = 2 * Math.sqrt(1 + m22 - m00 - m11); return [(m02 + m20) / s, (m12 + m21) / s, .25 * s, (m10 - m01) / s]; }
export function attitude(lat, lon, hdg, pitch, bank) { const { e, n, u } = enu(lat, lon), h = hdg * D2R, p = pitch * D2R, b = bank * D2R, sh = Math.sin(h), ch = Math.cos(h), cp = Math.cos(p), sp = Math.sin(p); const L = [0, 1, 2].map(i => n[i] * ch + e[i] * sh), r0 = [0, 1, 2].map(i => e[i] * ch - n[i] * sh), f = L.map((v, i) => v * cp + u[i] * sp), u0 = L.map((v, i) => -v * sp + u[i] * cp); const U = u0.map((v, i) => v * Math.cos(b) + r0[i] * Math.sin(b)), Rr = r0.map((v, i) => v * Math.cos(b) - u0[i] * Math.sin(b)); return basisQuat(f, U, Rr); }
export class FDM {
  constructor() {
    this.ctl = { pitch: 0, roll: 0, yaw: 0, thr: [0, 0, 0], rev: false, brake: 0, park: true, flap: 0, gear: 1, spoiler: 0, armSpoil: false, trim: 0, dlc: 1, cws: true, engOn: [1, 1, 1] };
    this.pos = [0, 0, 0]; this.vel = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.w = [0, 0, 0]; this.fuel = 40000; this.payload = 24000; this.n1 = [.24, .24, .24]; this.revp = 0; this.flap = 0; this.gear = 1; this.spoil = 0; this.elev = 0; this.ail = 0; this.rud = 0; this.stab = 0; this.wind = [0, 0, 0]; this.turb = 0; this.t = 0; this.ground = () => 0; this.crash = null; this.onGround = true; this.gz = 1; this.comp = [0, 0, 0]; this.hold = { th: 0, ph: 0 }; this.touchVs = 0; this.events = []; this.steer = 0; this.wheel = 0; this.dlcp = 0;
  }
  get mass() { return AC.oew + this.payload + this.fuel; }
  place(lat, lon, alt, hdg, { pitch = 0, speed = 0, gamma = 0, onGround = false } = {}) {
    const { e, n, u } = enu(lat, lon), h = hdg * D2R, g = gamma * D2R; this.pos = ecef(lat, lon, onGround ? alt + 5.05 - .32 : alt); this.q = attitude(lat, lon, hdg, onGround ? .3 : pitch, 0); this.vel = [0, 1, 2].map(i => ((n[i] * Math.cos(h) + e[i] * Math.sin(h)) * Math.cos(g) + u[i] * Math.sin(g)) * speed); this.w = [0, 0, 0]; this.crash = null; this.onGround = onGround; this.comp = [0, 0, 0]; this.hold.th = onGround ? .3 : pitch; this.hold.ph = 0; this.flap = AC.flaps[this.ctl.flap]; this.gear = this.ctl.gear; this.stab = onGround ? 1.5 : 0; this.derive();
  }
  derive() {
    const g = geodetic(this.pos), b = enu(g.lat, g.lon); this.lat = g.lat; this.lon = g.lon; this.alt = g.alt; this.b = b; const f = this.f = qrot(this.q, [1, 0, 0]), up = this.uB = qrot(this.q, [0, 1, 0]), r = this.r = qrot(this.q, [0, 0, 1]); const fu = dot(f, b.u); this.pitch = Math.asin(clamp(fu, -1, 1)) * R2D; this.hdg = wrap360(Math.atan2(dot(f, b.e), dot(f, b.n)) * R2D); this.bank = Math.atan2(-dot(r, b.u), dot(up, b.u)) * R2D; const ve = dot(this.vel, b.e), vn = dot(this.vel, b.n); this.vs = dot(this.vel, b.u); this.gs = Math.hypot(ve, vn); this.trk = this.gs > 1 ? wrap360(Math.atan2(ve, vn) * R2D) : this.hdg; this.gamma = Math.atan2(this.vs, Math.max(this.gs, .1)) * R2D; const at = this.at = isa(this.alt); const va = this.va = [0, 1, 2].map(i => this.vel[i] - this.wind[i]); this.tas = Math.hypot(...va); this.mach = this.tas / at.a; this.ias = cas(this.tas, at) / KT;
  }
  step(dt) { const n = Math.max(1, Math.ceil(dt / (1 / 100))), h = dt / n; for (let i = 0; i < n && !this.crash; i++) this.sub(h); this.derive(); }
  sub(dt) {
    this.t += dt; this.derive(); const c = this.ctl, { b, at } = this, m = this.mass, mk = m / 180000, I = AC.I.map(v => v * (.35 + .65 * mk)), agl = this.agl = this.alt - this.ground(this.lat, this.lon); const rate = (v, t, r) => v + clamp(t - v, -r * dt, r * dt);
    // --- systems
    this.flap = rate(this.flap, AC.flaps[c.flap], 1.5); this.gear = rate(this.gear, c.gear, 1 / 14); const fi = AC.flaps.findIndex(x => x >= this.flap - 1e-6), f0 = Math.max(0, fi - 1), ft = fi > 0 ? (this.flap - AC.flaps[f0]) / (AC.flaps[fi] - AC.flaps[f0]) : 0, tab = a => lerp(a[f0], a[fi], ft); if (this.flap === 0) this.slat = 0; this.slat = rate(this.slat || 0, c.flap > 0 ? 1 : 0, .12);
    let sp = c.spoiler; if (c.armSpoil && this.onGround && Math.max(...c.thr) < .15 && this.gs > 20) { sp = 1; } this.spoil = rate(this.spoil, sp, 1.1); this.revp = rate(this.revp, c.rev && this.onGround ? 1 : 0, .7);
    // --- engines
    const M = this.mach, sig = at.rho / 1.225; let Fx = 0, Mz = 0, My = 0; this.ff = 0; const thrust = this.thrust = [0, 0, 0];
    for (let i = 0; i < 3; i++) { const idle = .235 + .30 * Math.min(1, this.alt / 11000), cmd = c.engOn[i] && this.fuel > 0 ? idle + (1 - idle) * (c.rev ? Math.max(this.revp > .9 ? .72 : 0, 0) * (c.thr[i] > .02 ? 1 : .55) : c.thr[i]) : .06 + Math.min(.12, M * .2); const tau = this.n1[i] < .5 ? 2.6 : 1.1; this.n1[i] += (cmd - this.n1[i]) * dt / tau; const n = this.n1[i], x = clamp((n - .2) / .8, 0, 1); let F = AC.T0 * Math.pow(sig, .78) * (1 - .62 * M + .30 * M * M) * Math.pow(x, 1.65); if (!c.engOn[i]) F = -2500 * M; this.ff += Math.max(0, F) * (.0000098 + .0000082 * M) + (c.engOn[i] ? .16 * (.4 + .6 * sig) : 0); if (i !== 1) F *= 1 - 1.42 * this.revp; else F *= 1 - 1.3 * this.revp; thrust[i] = F; Fx += F; Mz += F * (i === 1 ? -1.5 : 2.77); My += F * [-10, 0, 10][i]; }
    this.fuel = Math.max(0, this.fuel - this.ff * dt);
    // --- air data in model axes
    const v = qrot(qinv(this.q), this.va); let V = Math.max(this.tas, .5); const gu = this.gu || (this.gu = [0, 0, 0, 0]); if (this.turb > 0 && V > 30) { gust(this.t, this.turb, V, agl, gu); v[0] += gu[0]; v[1] += gu[1]; v[2] += gu[2]; } else gu.fill(0);
    const al = Math.atan2(-v[1], Math.max(v[0], .1)), be = Math.asin(clamp(v[2] / V, -1, 1)); this.alpha = al * R2D; this.beta = be * R2D; const q = .5 * at.rho * V * V, [p, , r0] = this.w, yr = -this.w[1], qr = r0, ch = AC.c / (2 * V), bh = AC.b / (2 * V);
    // --- controls: CWS (control-wheel steering) converts stick into attitude rate, as the TriStar's AFCS could
    let de, da, dr = c.yaw; const qS = clamp(9000 / Math.max(q, 1500), .32, 2.6);
    if (c.cws && !(this.onGround && this.ias < 60)) {
      const H = this.hold; if (c.easy && !this.onGround && !(this.ap && this.apOn)) { // point where you want to go: the yoke asks for a climb angle and a bank, the aircraft works out the rest
        this.alF = lerp(this.alF ?? al * R2D, al * R2D, Math.min(1, dt * 1.3)); if (H.gm === undefined) H.gm = this.gamma; if (c.aim) H.gm += clamp((c.pitch > 0 ? c.pitch * 13 : c.pitch * 9) - H.gm, -4.5 * dt, 4.5 * dt); else if (Math.abs(c.pitch) > .02) H.gm = clamp(H.gm + c.pitch * 3.6 * dt, -10, 15); else if (Math.abs(H.gm) < .8) H.gm *= 1 - dt;
        if (this.stall || this.lift > .9) H.gm = Math.min(H.gm, this.gamma - 1); H.th = clamp(H.gm + this.alF + clamp((H.gm - this.gamma) * .55, -3, 3) + (1 / Math.max(.6, Math.cos(this.bank * D2R)) - 1) * (this.alF + 3.5), -14, 22); H.ph += clamp(c.roll * 33 - H.ph, -20 * dt, 20 * dt);
      } else { H.gm = undefined; if (Math.abs(c.pitch) > .02) H.th = clamp(H.th + c.pitch * 3.2 * dt, -16, 26);       if (Math.abs(c.roll) > .02) H.ph = clamp(H.ph + c.roll * 14 * dt, -60, 60); else if (Math.abs(H.ph) < 1.2) H.ph *= 1 - dt; } if (this.onGround) { if (this.onGround) { if (Math.abs(c.pitch) < .02) H.th = lerp(H.th, this.pitch, Math.min(1, dt * 3)); H.th = Math.min(H.th, this.pitch + 4); } H.ph = 0; }
      H.th = clamp(H.th, this.pitch - 8, this.pitch + 8); const qd = clamp((H.th - this.pitch) * .62, -4, 4) * D2R + (Math.abs(this.bank) < 75 ? 9.81 / V * Math.sin(this.bank * D2R) ** 2 / Math.max(.3, Math.cos(this.bank * D2R)) : 0), pd = clamp((H.ph - this.bank) * .85, -14, 14) * D2R; de = clamp((qd - qr) * 5.2 * qS, -1, 1); this.stab += clamp(de * 2.2, -1, 1) * dt * (this.onGround ? .0 : .9); da = clamp((pd - p) * 4.2 * qS, -1, 1);
      dr = clamp(c.yaw + (this.onGround ? 0 : -be * 1.6 - yr * 1.0 + 9.81 / V * Math.sin(this.bank * D2R) * 1.0), -1, 1);
    } else { de = c.pitch; da = c.roll; this.hold.th = this.pitch; this.hold.ph = this.bank; this.hold.gm = undefined; this.stab += c.trim * dt * 1.1; dr = clamp(c.yaw - yr * .8, -1, 1); }
    if (this.ap) { const o = this.ap(dt); if (o) { if (o.pitch != null) this.hold.th = o.pitch; if (o.bank != null) this.hold.ph = o.bank; } }
    if (q < 900) { const k = q / 900; de *= k; da *= k; } this.stab = clamp(this.stab, -9, 9); this.elev = rate(this.elev, de, 2.4); this.ail = rate(this.ail, da, 2.6); this.rud = rate(this.rud, dr, 1.8);
    // --- aerodynamics
    const pg = 1 / Math.sqrt(1 - Math.min(M, .82) ** 2 * .72), ge = clamp(agl / AC.b, .03, 1), gef = 1 - .55 * Math.exp(-3.8 * ge), dcl = tab(AC.dCL), clm = (tab(AC.cls) - Math.max(0, M - .5) * .9) * (1 - .22 * this.spoil), a0 = .30 + 4.75 * pg * al + dcl * (1 + .08 * (1 - ge)); const lin = a0 - .42 * this.spoil * (1 + .5 * dcl) + this.dlcp; let CL; const kn = clm - .22; if (lin > kn) { const o = lin - kn; CL = o < .44 ? kn + o - o * o / .88 : Math.max(.55, clm - (o - .44) * .62); } else CL = Math.max(lin, -.9);
    this.stall = lin > clm - .17 && !this.onGround; this.lift = lin / clm; const Mdd = .868 - .09 * Math.max(0, CL - .3), cw = M > Mdd - .06 ? 18 * Math.pow(Math.max(0, M - (Mdd - .06)), 3.0) + (M > Mdd ? (M - Mdd) * .35 : 0) : 0; const CD = .0163 + .0505 * CL * CL * gef + tab(AC.dCD) + .0195 * this.gear + .058 * this.spoil + cw + .5 * be * be + (lin > clm ? (lin - clm) * .35 : 0); this.cl = CL; this.cd = CD;
    // direct lift control: spoilers modulate about a bias with landing flap, giving lift without pitching (L-1011 feature)
    this.dlcp = c.dlc && this.flap > 29 && !this.onGround ? lerp(this.dlcp, clamp((this.hold.th - this.pitch) * .05, -.10, .10), Math.min(1, dt * 6)) : this.dlcp * .9;
    const CY = -.86 * be + .16 * this.rud * .4, ca = Math.cos(al), sa = Math.sin(al), qSn = q * AC.S; const Fb = [qSn * (CL * sa - CD * ca) + Fx, qSn * (CL * ca + CD * sa), qSn * CY];
    const cg = .02; const Cl = -.15 * be - .46 * p * bh + .16 * (CL + .2) * yr * bh + .058 * this.ail * (1 - .3 * Math.max(0, M - .7)) + .010 * this.rud + gu[3], Cn = .17 * be - .034 * p * bh * CL - .30 * yr * bh + .062 * this.rud - .003 * this.ail, Cm = .035 - (1.05 + cg) * al - 24 * qr * ch - .012 * dcl + this.stab * .030 + .30 * this.elev + (lin > clm ? -.28 * (lin - clm) : 0) - .014 * this.gear + .01 * this.spoil;
    const Mb = [qSn * AC.b * Cl, -(qSn * AC.b * Cn) + My, qSn * AC.c * Cm + Mz]; // yaw moment is about -Y for nose-right
    // --- ground reaction
    const F = qrot(this.q, Fb); let any = false; const gh = this.alt - agl; let compMain = 0;
    if (agl < 14) for (let i = 0; i < 3; i++) { const g = AC.gear[i]; if (this.gear < .97) { this.comp[i] = 0; continue; } const w = qrot(this.q, g.p), h = agl + dot(w, b.u) , d = -h; if (d <= 0) { this.comp[i] = 0; continue; } any = true; const vp = [0, 1, 2].map(k => this.vel[k]), wl = cross(this.w, g.p), wv = qrot(this.q, wl); for (let k = 0; k < 3; k++) vp[k] += wv[k]; const vu = dot(vp, b.u); if (!this.comp[i] && vu < -.4 && i) { this.touchVs = vu; this.events.push(['touchdown', vu]); } this.comp[i] = d; if (i) compMain += d; const N = clamp(g.k * d - g.c * vu * (vu < 0 ? 1 : .55), 0, 7e6);
      let fw = this.f, rt = this.r; if (g.n) { const st = this.steer = clamp((c.steer != null ? c.steer : c.yaw) * lerp(68, 5, smooth(3, 38, this.gs)), -68, 68) * D2R; fw = [0, 1, 2].map(k => this.f[k] * Math.cos(st) + this.r[k] * Math.sin(st)); rt = [0, 1, 2].map(k => this.r[k] * Math.cos(st) - this.f[k] * Math.sin(st)); }
      const vf = dot(vp, fw), vr = dot(vp, rt), br = g.n ? 0 : Math.max(c.park ? 1 : 0, c.brake) * .42, wet = this.wet ? .7 : 1; let fx = -(.012 + br * wet) * N * clamp(vf / .6, -1, 1), fy = -clamp(vr / Math.max(1.2, Math.abs(vf) * .10), -1, 1) * N * .62 * wet; const G = [0, 1, 2].map(k => b.u[k] * N + fw[k] * fx + rt[k] * fy); for (let k = 0; k < 3; k++) F[k] += G[k]; const gl = qrot(qinv(this.q), G), t = cross([g.p[0], g.p[1] + d, g.p[2]], gl); for (let k = 0; k < 3; k++) Mb[k] += t[k]; }
    this.onGround = any && compMain > .02 || (any && this.gs < 30); this.wheel += this.gs * dt / .64 * (any ? 1 : .98);
    if (agl < 40) for (const t of AC.touch) { const w = qrot(this.q, [t[0], t[1], t[2]]), h = agl + dot(w, b.u); if (h < 0) { const soft = t[3] === 'tail' || t[3] === 'engine pod' || t[3] === 'wing tip'; if (soft && h > -.6 && this.vs > -4) { this.events.push(['scrape', t[3]]); const up = b.u.map(x => x * -h * 2.2e6); for (let k = 0; k < 3; k++) F[k] += up[k] - this.vel[k] * 9000; const gl = qrot(qinv(this.q), up), T2 = cross([t[0], t[1], t[2]], gl); for (let k = 0; k < 3; k++) Mb[k] += T2[k]; } else { this.crash = { why: t[3], vs: this.vs, gs: this.gs }; return; } } }
    if (any && this.touchVs < -9) { this.crash = { why: 'landing gear collapse', vs: this.touchVs, gs: this.gs }; return; }
    // --- integrate
    const gz = 9.80665; this.gz = dot(F, this.uB) / (m * gz); for (let k = 0; k < 3; k++) { this.vel[k] += (F[k] / m - gz * b.u[k]) * dt; } for (let k = 0; k < 3; k++) this.pos[k] += this.vel[k] * dt;
    const L = [I[0] * this.w[0], I[1] * this.w[1], I[2] * this.w[2]], gy = cross(this.w, L); for (let k = 0; k < 3; k++) this.w[k] = clamp(this.w[k] + (Mb[k] - gy[k]) / I[k] * dt, -2, 2);
    const [x, y, z, w] = this.q, [a, d2, e] = this.w, h = dt / 2, Q = [x + h * (a * w + e * y - d2 * z), y + h * (d2 * w + a * z - e * x), z + h * (e * w + d2 * x - a * y), w - h * (a * x + d2 * y + e * z)], l = 1 / Math.hypot(...Q); this.q = Q.map(k => k * l);
    if (this.onGround && this.gs < .05 && (c.park || c.brake > .3) && Math.max(...this.n1) < .5) { const u = dot(this.vel, b.u); this.vel = b.u.map(k => k * u); this.w[1] *= .9; }
  }
  vref() { return 1.3 * Math.sqrt(2 * this.mass * 9.80665 / (1.225 * AC.S * AC.cls[AC.cls.length - 1])) / KT; }
  vstall(f = this.ctl.flap) { return Math.sqrt(2 * this.mass * 9.80665 / (1.225 * AC.S * AC.cls[f])) / KT; }
  v2() { return 1.2 * this.vstall(2); }
}
