// Six-degree-of-freedom flight model of the ATR 42-320 (2 x PW121, 14SF-5 propellers): same frame and controls as the TriStar's model, its own aerodynamics,
// free-turbine power and constant-speed propellers. Model axes: X forward, Y up, Z starboard. Position and velocity in ECEF metres.
import { gust } from '../india/gust.js'; import { Harm, slide } from '../india/harm.js';
import { R, D2R, R2D, KT, FT, clamp, lerp, smooth, enu, geodetic, ecef, wrap180, wrap360 } from '../geo.js';
import { isa, cas, qrot, attitude } from '../fdm.js';
const HP = 745.7, DISC = Math.PI * 1.98 * 1.98;
export const AC = {
  S: 54.5, b: 24.57, c: 2.285, oew: 10290, mtow: 16700, mlw: 16400, mzfw: 15200, fuelMax: 4500, P0: 2100 * HP,
  I: [1.15e5, 3.35e5, 2.35e5], m0: 15000,
  flaps: [0, 15, 30, 45], vfe: [250, 180, 160, 140], vmo: 250, mmo: .55, vle: 170,
  dCL: [0, .42, .80, 1.12], dCD: [0, .014, .036, .082], cls: [1.62, 2.06, 2.48, 2.80],
  gear: [{ p: [8.25, -2.44, 0], k: 1.3e5, c: 2.4e4, n: 1 }, { p: [-.53, -2.475, -2.05], k: 6.1e5, c: 6.6e4 }, { p: [-.53, -2.475, 2.05], k: 6.1e5, c: 6.6e4 }],
  touch: [[-9.6, -.35, 0, 'tail'], [-1, 1.6, -12.2, 'wing tip'], [-1, 1.6, 12.2, 'wing tip'], [3.3, -1.02, -4.05, 'propeller'], [3.3, -1.02, 4.05, 'propeller'], [9.6, -1.0, 0, 'nose'], [0, -1.7, 0, 'belly']]
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], qinv = q => [-q[0], -q[1], -q[2], q[3]];
export class FDM {
  constructor() {
    this.ctl = { pitch: 0, roll: 0, yaw: 0, thr: [0, 0], rev: false, brake: 0, park: true, flap: 0, gear: 1, spoiler: 0, armSpoil: false, trim: 0, dlc: 1, cws: true, engOn: [1, 1], cond: 1 };
    this.pos = [0, 0, 0]; this.vel = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.w = [0, 0, 0]; this.fuel = 2200; this.payload = 3900; this.n1 = [.2, .2]; this.nh = [.68, .68]; this.np = [.7, .7]; this.tq = [.05, .05]; this.itt = [520, 520]; this.oilT = [70, 70]; this.blade = [8, 8]; this.gh = 2.35; this.flareH = 9; this.revp = 0; this.flap = 0; this.gear = 1; this.spoil = 0; this.elev = 0; this.ail = 0; this.rud = 0; this.stab = 0; this.wind = [0, 0, 0]; this.turb = 0; this.t = 0; this.ground = () => 0; this.crash = null; this.onGround = true; this.gz = 1; this.comp = [0, 0, 0]; this.hold = { th: 0, ph: 0 }; this.touchVs = 0; this.events = []; this.steer = 0; this.wheel = 0; this.dlcp = 0; this.mu = 1; this.harm = new Harm(2);
  }
  get mass() { return AC.oew + this.payload + this.fuel; }
  place(lat, lon, alt, hdg, { pitch = 0, speed = 0, gamma = 0, onGround = false } = {}) {
    const { e, n, u } = enu(lat, lon), h = hdg * D2R, g = gamma * D2R; this.pos = ecef(lat, lon, onGround ? alt + 2.35 : alt); this.slid = 0; this.touchAt = null; this.q = attitude(lat, lon, hdg, onGround ? 0 : pitch, 0); this.vel = [0, 1, 2].map(i => ((n[i] * Math.cos(h) + e[i] * Math.sin(h)) * Math.cos(g) + u[i] * Math.sin(g)) * speed); this.w = [0, 0, 0]; this.crash = null; this.onGround = onGround; this.comp = [0, 0, 0]; this.hold.th = onGround ? 0 : pitch; this.hold.ph = 0; this.flap = AC.flaps[this.ctl.flap]; this.gear = this.ctl.gear; this.stab = 0; this.derive();
  }
  derive() {
    const g = geodetic(this.pos), b = enu(g.lat, g.lon); this.lat = g.lat; this.lon = g.lon; this.alt = g.alt; this.b = b; const f = this.f = qrot(this.q, [1, 0, 0]), up = this.uB = qrot(this.q, [0, 1, 0]), r = this.r = qrot(this.q, [0, 0, 1]); const fu = dot(f, b.u); this.pitch = Math.asin(clamp(fu, -1, 1)) * R2D; this.hdg = wrap360(Math.atan2(dot(f, b.e), dot(f, b.n)) * R2D); this.bank = Math.atan2(-dot(r, b.u), dot(up, b.u)) * R2D; const ve = dot(this.vel, b.e), vn = dot(this.vel, b.n); this.vs = dot(this.vel, b.u); this.gs = Math.hypot(ve, vn); this.trk = this.gs > 1 ? wrap360(Math.atan2(ve, vn) * R2D) : this.hdg; this.gamma = Math.atan2(this.vs, Math.max(this.gs, .1)) * R2D; const at = this.at = isa(this.alt); const va = this.va = [0, 1, 2].map(i => this.vel[i] - this.wind[i]); this.tas = Math.hypot(...va); this.mach = this.tas / at.a; this.ias = cas(this.tas, at) / KT;
  }
  step(dt) { const n = Math.max(1, Math.ceil(dt / (1 / 100))), h = dt / n; for (let i = 0; i < n && !this.crash; i++) this.sub(h); this.derive(); }
  sub(dt) {
    this.t += dt; this.derive(); const c = this.ctl, hm = this.harm, { b, at } = this, m = this.mass, mk = m / AC.m0, I = AC.I.map(v => v * (.35 + .65 * mk)), agl = this.agl = this.alt - this.ground(this.lat, this.lon); const rate = (v, t, r) => v + clamp(t - v, -r * dt, r * dt);
    // --- systems
    this.flap = rate(this.flap, AC.flaps[c.flap], 3.2 * hm.flapK); this.gear = rate(this.gear, c.gear, hm.gearK / 8); const fi = AC.flaps.findIndex(x => x >= this.flap - 1e-6), f0 = Math.max(0, fi - 1), ft = fi > 0 ? (this.flap - AC.flaps[f0]) / (AC.flaps[fi] - AC.flaps[f0]) : 0, tab = a => lerp(a[f0], a[fi], ft); if (this.flap === 0) this.slat = 0; this.slat = rate(this.slat || 0, c.flap > 0 ? 1 : 0, .12);
    this.spoil = 0; this.revp = rate(this.revp, c.rev && this.onGround ? 1 : 0, .7);
    // --- engines
    const M = this.mach, sig = at.rho / 1.225; let Fx = 0, Mz = 0, My = 0, Mx = 0; this.ff = 0; const thrust = this.thrust = [0, 0], V0 = Math.max(0, dot(this.va, this.f));
    for (let i = 0; i < 2; i++) { // power lever -> gas generator -> shaft power -> propeller at governed speed
      const on = c.engOn[i] && !hm.dead[i] && this.fuel > 0, lever = Math.min(clamp(c.thr[i], 0, 1), hm.top[i]), rv = this.revp > .5 && this.onGround && !hm.norev[i]; const pw = on ? (rv ? .10 + .42 * Math.max(.35, lever) : .035 + .965 * Math.pow(lever, 1.25)) : 0, flat = Math.min(1, 1.18 * Math.pow(sig, .82) * (1 + .20 * M)); const tau = pw > this.n1[i] ? 1.0 : .75; this.n1[i] += ((on ? hm.stick[i] : null) ?? Math.min(pw, flat)) * dt / tau - this.n1[i] * dt / tau;
      const p = this.n1[i], cond = on ? (this.flap > 1 || lever > .93 || this.gear > .5 ? 1 : c.cond > .9 ? .86 : .8) : 0, npT = on ? (p < .09 && V0 < 45 ? .71 : cond) : Math.max(0, c.engOn[i] ? .3 : V0 > 40 ? .02 : 0); this.np[i] += clamp(npT - this.np[i], -.22 * dt, .16 * dt); this.nh[i] += ((on ? .66 + .345 * Math.pow(p, .55) : Math.min(.1, V0 * .001)) - this.nh[i]) * dt / 1.6; this.tq[i] = p / Math.max(.5, this.np[i]); this.itt[i] += ((on ? 500 + 285 * p / Math.max(.6, flat) + (1 - sig) * 40 : 20) - this.itt[i]) * dt / 2.5; this.oilT[i] += ((on ? 72 + 28 * p : 15) - this.oilT[i]) * dt / 60;
      const Ps = p * AC.P0, eta = .86 * (1 - .35 * smooth(.62, .8, M)), rA = 2 * at.rho * DISC; let F = 0; if (Ps > 0 && this.np[i] > .3) { let vi = 12; F = 1; for (let k = 0; k < 5; k++) { vi = .5 * (-V0 + Math.sqrt(V0 * V0 + 2 * F / (.5 * rA))); F = .5 * F + .5 * eta * Ps / (V0 + 1.32 * vi + 3); } }
      const disc = .5 * at.rho * V0 * V0 * DISC * (on ? .045 * (1 - smooth(.04, .3, p)) : this.np[i] > .15 ? .10 : .006); if (rv) F = -F * .62 * this.revp; F -= disc; const flt = this.onGround ? 1 : 0; void flt;
      this.ff += on ? (.028 + .118 * p * (1.06 - .06 * sig)) : 0; F = hm.push(i, F, this.t); thrust[i] = F; Fx += F; Mz += -F * .98; My += F * [-4.05, 4.05][i]; Mx -= p * AC.P0 / (125.7 * Math.max(.5, this.np[i])) * .35; const J = V0 / (20 * Math.max(.3, this.np[i]) * 3.96), bt = on ? (rv ? -14 : p < .09 && this.onGround ? 4 : 10 + 26 * clamp(J / 1.9, 0, 1) * 1.25 + 9 * p) : this.np[i] < .1 && this.onGround ? 78 : 80; this.blade[i] += clamp(bt - this.blade[i], -40 * dt, 40 * dt); }
    this.fuel = Math.max(0, this.fuel - (this.ff + hm.leak) * dt); this.yawE = My;
    // --- air data in model axes
    const v = qrot(qinv(this.q), this.va); let V = Math.max(this.tas, .5); const gu = this.gu || (this.gu = [0, 0, 0, 0]); if (this.turb > 0 && V > 30) { gust(this.t, this.turb, V, agl, gu); v[0] += gu[0]; v[1] += gu[1]; v[2] += gu[2]; } else gu.fill(0);
    const al = Math.atan2(-v[1], Math.max(v[0], .1)), be = Math.asin(clamp(v[2] / V, -1, 1)); this.alpha = al * R2D; this.beta = be * R2D; const q = .5 * at.rho * V * V, [p, , r0] = this.w, yr = -this.w[1], qr = r0, ch = AC.c / (2 * V), bh = AC.b / (2 * V);
    // --- controls: CWS (control-wheel steering) converts stick into attitude rate, as the TriStar's AFCS could
    let de, da, dr = c.yaw; const qS = clamp(4300 / Math.max(q, 900), .45, 2.4);
    if (c.cws && !(this.onGround && this.ias < 45)) {
      const H = this.hold; if (c.easy && !this.onGround && !(this.ap && this.apOn)) { // point where you want to go: the yoke asks for a climb angle and a bank, the aircraft works out the rest
        this.alF = lerp(this.alF ?? al * R2D, al * R2D, Math.min(1, dt * 1.3)); if (H.gm === undefined) H.gm = this.gamma; if (c.aim) H.gm += clamp((c.pitch > 0 ? c.pitch * 13 : c.pitch * 9) - H.gm, -4.5 * dt, 4.5 * dt); else if (Math.abs(c.pitch) > .02) H.gm = clamp(H.gm + c.pitch * 3.6 * dt, -10, 15); else if (Math.abs(H.gm) < .8) H.gm *= 1 - dt;
        if (this.agl < 17 && this.ctl.gear && V > 20) H.gm = Math.max(H.gm, -(.55 + Math.max(0, this.agl - 2.2) * .19) / V * R2D); // low down with the wheels out the nose comes up by itself: a flare
        if (this.stall || this.lift > .9) H.gm = Math.min(H.gm, this.gamma - 1); H.th = clamp(H.gm + this.alF + clamp((H.gm - this.gamma) * .55, -3, 3) + (1 / Math.max(.6, Math.cos(this.bank * D2R)) - 1) * (this.alF + 3.5), -14, 22); H.ph += clamp(c.roll * 33 - H.ph, -20 * dt, 20 * dt);
      } else { H.gm = undefined; if (Math.abs(c.pitch) > .02) H.th = clamp(H.th + c.pitch * 3.2 * dt, -16, 26);       if (Math.abs(c.roll) > .02) H.ph = clamp(H.ph + c.roll * 14 * dt, -60, 60); else if (Math.abs(H.ph) < 1.2) H.ph *= 1 - dt; } if (this.onGround) { if (this.onGround) { if (Math.abs(c.pitch) < .02) H.th = lerp(H.th, this.pitch, Math.min(1, dt * 3)); H.th = Math.min(H.th, this.pitch + 7); } H.ph = 0; }
      H.th = clamp(H.th, this.pitch - 8, this.pitch + 8); const qd = clamp((H.th - this.pitch) * .62, -4, 4) * D2R + (Math.abs(this.bank) < 75 ? 9.81 / V * Math.sin(this.bank * D2R) ** 2 / Math.max(.3, Math.cos(this.bank * D2R)) : 0), pd = clamp((H.ph - this.bank) * .85, -14, 14) * D2R; de = clamp((qd - qr) * 5.2 * qS, -1, 1); this.stab += clamp(de * 2.2, -1, 1) * dt * (this.onGround ? .0 : .9); da = clamp((pd - p) * 4.2 * qS, -1, 1);
      dr = clamp(c.yaw + (this.onGround ? 0 : -be * 1.6 - yr * 1.0 + 9.81 / V * Math.sin(this.bank * D2R) * 1.0), -1, 1);
    } else { de = c.pitch; da = c.roll; this.hold.th = this.pitch; this.hold.ph = this.bank; this.hold.gm = undefined; this.stab += c.trim * dt * 1.1; dr = clamp(c.yaw - yr * .8, -1, 1); }
    if (this.ap) { const o = this.ap(dt); if (o) { if (o.pitch != null) this.hold.th = o.pitch; if (o.bank != null) this.hold.ph = o.bank; } }
    if (q < 500) { const k = q / 500; de *= k; da *= k; } if (c.lock) de = da = 0; if (hm.any) { if (c.easy || this.apOn) dr = clamp(dr + (this.onGround ? 0 : be * 2.4) + (My / Math.max(q * AC.S * AC.b * .085, 1) - hm.yaw / .085) * (this.onGround ? .55 : .85), -1, 1); const o = hm.hold([de, da, dr]); de = o[0]; da = o[1]; dr = o[2]; this.stab += hm.run * dt; } this.stab = clamp(this.stab, -9, 9); this.elev = rate(this.elev, de, 2.4 * hm.slow); this.ail = rate(this.ail, da, 2.6 * hm.slow); this.rud = rate(this.rud, dr, 1.8 * hm.slow);
    // --- aerodynamics
    const slip = clamp((Fx > 0 ? Fx : 0) / (Math.max(q, 250) * AC.S), 0, 1.1), pg = 1 / Math.sqrt(1 - Math.min(M, .6) ** 2 * .72), ge = clamp(agl / AC.b, .03, 1), gef = 1 - .55 * Math.exp(-3.8 * ge), dcl = tab(AC.dCL), clm = (tab(AC.cls) + .55 * slip) * hm.lift, a0 = .36 + (5.35 + 1.0 * slip) * pg * al + (dcl + .30 * slip * (.3 + dcl)) * (1 + .08 * (1 - ge)); const lin = a0; let CL; const kn = clm - .22; if (lin > kn) { const o = lin - kn; CL = o < .44 ? kn + o - o * o / .88 : Math.max(.55, clm - (o - .44) * .62); } else CL = Math.max(lin, -.9);
    this.stall = lin > clm - .17 && !this.onGround; this.lift = lin / clm; const CD = .0288 + hm.cd + .0365 * CL * CL * gef + tab(AC.dCD) + .0165 * this.gear + (M > .54 ? (M - .54) * .5 : 0) + .4 * be * be + (lin > clm ? (lin - clm) * .4 : 0); this.cl = CL; this.cd = CD;
    const CY = -.95 * be + .10 * this.rud, ca = Math.cos(al), sa = Math.sin(al), qSn = q * AC.S; const Fb = [qSn * (CL * sa - CD * ca) + Fx, qSn * (CL * ca + CD * sa), qSn * CY];
    const Cl = -.11 * be - .52 * p * bh + .17 * (CL + .2) * yr * bh + .072 * this.ail + .008 * this.rud + gu[3] + hm.roll, Cn = .14 * be - .05 * p * bh * CL - .24 * yr * bh + .085 * this.rud - .004 * this.ail + hm.yaw, Cm = hm.cg + .02 - 1.55 * al - 34 * qr * ch - .03 * dcl + this.stab * .042 + .62 * this.elev + (lin > clm ? -.30 * (lin - clm) : 0) - .01 * this.gear;
    const Mb = [qSn * AC.b * Cl + Mx, -(qSn * AC.b * Cn) + My, qSn * AC.c * Cm + Mz]; // yaw moment is about -Y for nose-right
    // --- ground reaction
    const F = qrot(this.q, Fb); let any = false; const gh = this.alt - agl; let compMain = 0;
    if (agl < 7) for (let i = 0; i < 3; i++) { const g = AC.gear[i]; if (Math.min(this.gear, hm.leg[i]) < .97) { this.comp[i] = 0; continue; } const w = qrot(this.q, g.p), h = agl + dot(w, b.u) , d = -h; if (d <= 0) { this.comp[i] = 0; continue; } any = true; const vp = [0, 1, 2].map(k => this.vel[k]), wl = cross(this.w, g.p), wv = qrot(this.q, wl); for (let k = 0; k < 3; k++) vp[k] += wv[k]; const vu = dot(vp, b.u); if (!this.comp[i] && vu < -.4 && i) { this.touchAt = [this.lat, this.lon]; this.touchVs = vu; this.events.push(['touchdown', vu]); } this.comp[i] = d; if (i) compMain += d; const N = clamp(g.k * d - g.c * vu * (vu < 0 ? 1 : .55), 0, 7e5);
      let fw = this.f, rt = this.r; if (g.n) { const st = this.steer = clamp((c.steer != null ? c.steer : c.yaw) * lerp(60, 4, smooth(3, 30, this.gs)), -60, 60) * D2R * hm.nws; fw = [0, 1, 2].map(k => this.f[k] * Math.cos(st) + this.r[k] * Math.sin(st)); rt = [0, 1, 2].map(k => this.r[k] * Math.cos(st) - this.f[k] * Math.sin(st)); }
      const vf = dot(vp, fw), vr = dot(vp, rt), br = g.n ? 0 : Math.max(c.park ? 1 : 0, c.brake) * .46 * hm.brk[i - 1], wet = this.mu; let fx = -(.012 + hm.tyre[i] * .10 + br * wet * (1 - .5 * hm.tyre[i])) * N * clamp(vf / .6, -1, 1), fy = -clamp(vr / Math.max(1.2, Math.abs(vf) * .10), -1, 1) * N * .62 * wet * (1 - .35 * hm.tyre[i]); const G = [0, 1, 2].map(k => b.u[k] * N + fw[k] * fx + rt[k] * fy); for (let k = 0; k < 3; k++) F[k] += G[k]; const gl = qrot(qinv(this.q), G), t = cross([g.p[0], g.p[1] + d, g.p[2]], gl); for (let k = 0; k < 3; k++) Mb[k] += t[k]; }
    this.onGround = any && compMain > .02 || (any && this.gs < 30); this.wheel += this.gs * dt / .425 * (any ? 1 : .98);
    if (agl < 16) for (const t of AC.touch) { const w = qrot(this.q, [t[0], t[1], t[2]]), h = agl + dot(w, b.u); if (h < 0) { const soft = t[3] === 'tail' ||  t[3] === 'wing tip'; if (soft && h > -.6 && this.vs > -4) { this.events.push(['scrape', t[3]]); const up = b.u.map(x => x * -h * 3e5); for (let k = 0; k < 3; k++) F[k] += up[k] - this.vel[k] * 1500; const gl = qrot(qinv(this.q), up), T2 = cross([t[0], t[1], t[2]], gl); for (let k = 0; k < 3; k++) Mb[k] += T2[k]; } else if (slide(this, t, h, w, F, Mb, m, b, qrot, qinv, cross)) { any = true; if (t[3] !== 'wing tip' && t[3] !== 'tail') compMain += .05; } else { this.crash = { why: t[3], vs: this.vs, gs: this.gs }; return; } } }
    if (compMain > .02) this.onGround = true;
    if (any && this.touchVs < -6) { this.crash = { why: 'landing gear collapse', vs: this.touchVs, gs: this.gs }; return; }
    // --- integrate
    const gz = 9.80665; this.gz = dot(F, this.uB) / (m * gz); for (let k = 0; k < 3; k++) { this.vel[k] += (F[k] / m - gz * b.u[k]) * dt; } for (let k = 0; k < 3; k++) this.pos[k] += this.vel[k] * dt;
    const L = [I[0] * this.w[0], I[1] * this.w[1], I[2] * this.w[2]], gy = cross(this.w, L); for (let k = 0; k < 3; k++) this.w[k] = clamp(this.w[k] + (Mb[k] - gy[k]) / I[k] * dt, -2, 2);
    const [x, y, z, w] = this.q, [a, d2, e] = this.w, h = dt / 2, Q = [x + h * (a * w + e * y - d2 * z), y + h * (d2 * w + a * z - e * x), z + h * (e * w + d2 * x - a * y), w - h * (a * x + d2 * y + e * z)], l = 1 / Math.hypot(...Q); this.q = Q.map(k => k * l);
    if (this.onGround && this.gs < .05 && (c.park || c.brake > .3) && Math.max(...this.n1) < .25) { const u = dot(this.vel, b.u); this.vel = b.u.map(k => k * u); this.w[1] *= .9; }
  }
  vref() { return 1.3 * Math.sqrt(2 * this.mass * 9.80665 / (1.225 * AC.S * AC.cls[AC.cls.length - 1])) / KT; }
  vstall(f = this.ctl.flap) { return Math.sqrt(2 * this.mass * 9.80665 / (1.225 * AC.S * AC.cls[f])) / KT; }
  v2() { return 1.2 * this.vstall(1); }
}
