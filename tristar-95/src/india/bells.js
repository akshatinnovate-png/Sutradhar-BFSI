// The warning system of the India flights: reads the aircraft for the alarm box, and lets the autopilot go when the air is too rough for it.
import { Watch, Horns } from '../fx/alarm.js'; import { clamp, FT, KT } from '../geo.js';
export class Bells {
  /** o: { f, ap, X, snd, deck, set } the flight, its autopilot, the type, the sound, the switches */
  constructor(o) { Object.assign(this, o); this.w = new Watch(this.X.id); this.h = new Horns(() => [this.snd.c, this.snd.ear, this.snd.on]); this.reset(); }
  reset() { this.w.reset(); this.h.stop(); this.load = 0; this.hand = false; this.still = 0; this.ahead = false; }
  /** air the autopilot will not take; metres a second of gusts */
  get rough() { return !this.f.onGround && this.f.turb > 3; }
  /** seconds of game time. free(self) is called when the autopilot lets go; true from here means the first officer has it by hand */
  auto(dt, mate, free, back) {
    const f = this.f, on = f.apOn && !this.hand; if (f.onGround) { this.load = 0; this.hand = false; return; }
    if (on) { const g = Math.abs(f.gz - 1), up = Math.abs(f.bank) > 38 || f.pitch > 24 || f.pitch < -14; this.load += dt * (f.turb > 3 ? (f.turb - 2.4) / 5.5 : -.12) + (f.turb > 1.5 && g > .75 ? dt * .7 : 0) + (up ? dt * 1.5 : 0); this.load = Math.max(0, this.load); if (this.load > 1) { this.load = 0; this.still = 0; this.w.dropped(true); if (mate) { this.hand = true; this.w.disc = 2.6; } free(mate); } }
    else if (this.hand) { this.still = f.turb < 2.6 ? this.still + dt : 0; if (!mate || !f.apOn) this.hand = false; else if (this.still > 12) { this.hand = false; back(); } }
  }
  /** what is wrong on board, by name */
  faults() {
    const f = this.f, s = this.deck.sw, a = [], n = this.X.ne, two = !s['PACK 1'] && !s['PACK 2']; if (f.onGround) { if (f.ctl.park && f.gs > 2) a.push('brake'); return a; }
    if (!s.GREEN) a.push('hyd g'); if (!s.BLUE) a.push('hyd b'); if (two) a.push('air'); for (let i = 0; i < n; i++) { if (!f.ctl.engOn[i] || f.nh[i] < .4) a.push('eng ' + i); if (s['GEN ' + (i + 1)] === 0) a.push('gen ' + i); } if (s.BAT === 0) a.push('bat'); if (f.fuel < (!this.X.jet ? 300 : this.X.ne < 3 && this.X.id === 'b737' ? 900 : 4000)) a.push('fuel'); if (this.door > .02) a.push('door'); return a;
  }
  tick(dt, sim, vol, live, bad = null) {
    const f = this.f, ap = this.ap, AC = this.X.AC, c = f.ctl, s = this.deck.sw, w = this.w; if (!live || f.crash) { w.loops.clear(); w.shots.length = 0; w.voice = null; w.red = w.amber = false; w.text = ''; w.disc = 0; this.h.tick(w, 0); return; }
    const I = ap.rwy && !f.onGround ? ap.ils() : null, on = I && I.along > 350 && I.along < 22000 && Math.abs(I.loc) < 2.6, top = AC.flaps.length - 1, gu = f.gu || [0, 0, 0];
    this.lg = (this.lg ?? gu[0]) + (gu[0] - (this.lg ?? gu[0])) * Math.min(1, sim / 3); const dive = (gu[0] - this.lg) - gu[1] * .6;
    w.step(sim, { wall: dt, air: !f.onGround && f.agl > 3, ra: Math.max(0, f.agl - (f.gh || 0)) / FT, vs: f.vs * 196.85, ias: f.ias, vmo: Math.min(AC.vmo, AC.mmo && f.mach > .5 ? AC.mmo / f.mach * f.ias : 999), stall: f.stall || !!bad?.shaker, bank: f.bank, gear: f.gear, flap: c.flap <= 0 ? 0 : c.flap / top, gs: on ? I.gs : null, thr: c.thr[0], idle: c.thr.every(v => v < .12), park: c.park, spoil: Math.max(c.spoiler || 0, f.spoil || 0), rev: c.rev, gspd: f.gs / KT, alt: f.alt / FT, sel: f.apOn || ap.at ? ap.alt : null, ahead: this.ahead, shear: f.agl < 460 && f.turb > 3.6 && !f.onGround ? Math.max(0, dive) / 9 : 0, ap: f.apOn, dead: f.nh.every(v => v < .4), cab: bad?.cab || f.alt > 3050 && !s['PACK 1'] && !s['PACK 2'], amber: bad ? this.faults().concat(bad.amber) : this.faults(), fire: !!bad?.fire, red: bad?.red || [] });
    this.h.tick(w, clamp(vol, 0, 1));
  }
}
