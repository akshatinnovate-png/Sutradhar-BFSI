// What a good first officer says without being asked: speeds in the take-off run, gear and flaps, a stable approach or not, and what is wrong before it hurts.
import { X } from './craft.js'; import { FT, clamp, wrap180 } from '../geo.js';
export const v1 = () => X.v.rot - (X.big ? 9 : X.id === 'b737' ? 5 : 4);
export class Calls {
  /** o: { f, G, tr, mate, say(text), note, ap } */
  constructor(o) { Object.assign(this, o); this.reset(); }
  reset() { this.d = {}; this.t = 0; this.q = 0; this.slow = 0; this.i0 = 0; this.lo = 1e9; }
  /** the runway in front: the chosen one, or any other the nose is pointing at, for a return or a diversion */
  line(dt) { if ((this.ln = (this.ln || 0) - dt) > 0) return this.rw; this.ln = 1.5; const f = this.f, fit = r => { const I = this.ils(r); return I.along > -200 && I.along < 19000 && Math.abs(I.loc) < 8 && Math.abs(wrap180(r.hdg - f.hdg)) < 45; }, c = this.ap.rwy; if (c && fit(c)) return this.rw = c; const a = f.agl < 1500 && this.ports?.near?.(f.lat, f.lon, 20000); return this.rw = a && this.ports.ends(a).find(fit) || c; }
  ils(r) { const a = this.ap, k = a.rwy; a.rwy = r; const I = a.ils(); a.rwy = k; return I; }
  once(k, t, gap = 0) { if (this.d[k]) return false; if (gap && this.t < this.q) return false; this.d[k] = 1; this.say(t); this.q = this.t + 1.8; return true; }
  again(k, t, every) { if ((this.d[k] || -1e9) > this.t - every) return; this.d[k] = this.t; this.say(t); this.q = this.t + 2; }
  tick(dt, on) {
    const f = this.f, c = f.ctl, tr = this.tr; this.t += dt; if (!on || tr.no.fo2 || tr.hyp > .5) return; const ft = (f.agl - (f.gh || 3)) / FT, thr = Math.max(...c.thr), dead = f.ctl.engOn.some((v, i) => !v || f.harm.dead[i]);
    if (f.onGround) {
      if (this.air) { this.air = 0; this.d = { land: 1 }; this.dn = this.t; } const roll = thr > .55 && !c.rev && !tr.rto && !this.d.land;
      if (roll && f.gs > 1) {
        if (f.ias < 75) { if (c.flap === 0) this.once('cf', 'No flaps! Set the flaps.'); if ((c.spoiler || 0) > .1) this.once('cs', 'The speed brakes are out!'); } if (c.brake > .2 || c.park) this.again('cb', 'The brakes are on!', 5); if (thr > .8 && f.ias > 30) this.once('ps', 'Power set.'); if (f.ias > (X.jet ? 80 : 70)) this.once('80', X.jet ? 'Eighty knots.' : 'Seventy knots.'); if (f.ias > v1()) this.once('v1', 'V one.'); if (f.ias > X.v.rot) this.once('vr', 'Rotate.'); this.slow += ((f.ias - this.i0) / Math.max(dt, .001) - this.slow) * Math.min(1, dt * .6); this.i0 = f.ias; this.rt = (this.rt || 0) + dt; if (this.rt > 9 && thr > .8 && this.slow < 1.1 && f.ias < v1() - 4 && !dead) this.again('sb', c.brake > .2 || c.park ? 'The brakes are on! Let them go.' : 'The speed is not building. Stop?', 9);
      } else { this.i0 = f.ias; this.rt = 0; this.slow = 3; }
      if (this.d.land && f.gs > 20) { if ((f.spoil || 0) > .5) this.once('su', 'Spoilers up.', 1); if (f.revp > .8) this.once('rg', 'Reverse green.', 1); if (f.ias < 80 && f.gs > 30 && this.t - this.dn > 2) this.once('l8', 'Eighty knots.', 1); } if (this.d.land && f.gs < 8) this.d = {}; return;
    }
    if (!this.air) { this.air = 1; this.d = { ...(this.d.v1 ? {} : {}) }; this.lo = 0; } this.lo = Math.max(this.lo, ft); const R = this.line(dt), I = R && this.ils(R), near = I && I.along > 0 && I.along < 19000 && Math.abs(I.loc) < 6 && Math.abs(wrap180(R.hdg - f.hdg)) < 45, dn = f.vs < -.8;
    if (!dn && f.vs > 2 && ft > 35 && ft < 900 && c.gear) this.once('pc', 'Positive climb. Gear?'); if (f.vs < -.6 && ft > 25 && ft < 500 && this.lo < 900 && !near && !dead) this.again('ds', 'Don’t sink!', 6); if (c.flap && ft > 900 && f.vs > 2 && f.ias > X.AC.vfe[c.flap] - 8) this.again('fs', 'Flap speed!', 8);
    if (near && dn) {
      const G = c.gear && f.gear > .97, F = c.flap >= 2; if (ft < 1050) this.once('a10', G && F && Math.abs(I.gs) < .9 && f.ias < X.hint.app + 22 ? 'One thousand. Stable.' : !G ? 'One thousand. The gear is not down!' : !F ? 'One thousand. Flaps!' : f.ias > X.hint.app + 22 ? 'One thousand. Too fast.' : I.gs > 0 ? 'One thousand. We are high.' : 'One thousand. We are low.'); if (ft < 520) { if (!G && !tr.on.length) this.again('gn', 'Gear! Go around!', 5); else this.once('a5', f.ias > X.hint.app + 25 || Math.abs(I.gs) > 1.2 ? 'Five hundred. Not stable. Go around.' : 'Five hundred.'); } if (ft < 1500 && ft > 60) { if (f.ias < X.hint.app - 9) this.again('sp', 'Speed! Too slow.', 7); else if (I.gs < -.9) this.again('lw', 'Below the slope. Pull up a little.', 9); if (Math.abs(I.x) > 130 && I.along < 4000) this.again('lx', I.x > 0 ? 'Runway is to the left.' : 'Runway is to the right.', 9); } if (ft < 260) this.once('mn', 'Minimums. Runway in sight.', 0);
    } void clamp;
  }
}
