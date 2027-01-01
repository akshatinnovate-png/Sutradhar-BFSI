// What the wheels run on away from the concrete: grass beside the runway, a field, a wood or a town. Soft ground drags, brakes less and shakes; trees and houses take pieces off.
// f.soil: 0 concrete, about .6 mown grass, 1 a field, 1.6 among trees.
import { X } from './craft.js'; import { clamp, distance, bearing, D2R } from '../geo.js'; const R = Math.random;
export class Soil {
  /** o: { f, tr, air, terrain, note, rep, wreck } */
  constructor(o) { Object.assign(this, o); this.reset(); }
  reset() { this.k = 0; this.f.soil = 0; this.was = 0; this.said = {}; this.dn = 0; this.c = [0, 0, 0, 0]; }
  /** the airfield under the wheels: 0 paved, .6 grass, null not an airfield */
  field() {
    const f = this.f, a = this.air.near(f.lat, f.lon, 5200); if (!a) return null; let g = null; for (const r of a.runs) { const d = distance(...r.a, f.lat, f.lon), b = (bearing(...r.a, f.lat, f.lon) - r.hdg) * D2R, s = d * Math.cos(b), x = Math.abs(d * Math.sin(b)); if (s > -70 && s < r.len + 70 && x < (r.w || 45) / 2 + 9) return 0; if (s > -500 && s < r.len + 500 && x < 420) g = .6; }
    if (g == null) return null; const L = this.air.layout(a), [s, x] = L.mk([f.lat, f.lon]), y = x * L.sd; void s; return y > L.taxi - 16 ? 0 : Math.abs(y - L.taxi) < 16 ? 0 : g;
  }
  tick(dt) {
    const f = this.f; if (f.agl > 26 || f.sea || f.wet || f.crash) { f.soil = 0; this.dn = 0; return; } if ((this.k -= dt) < 0) { this.k = .2; const a = this.field(); this.air0 = a != null; this.c = a != null ? null : this.terrain.cover(f.lat, f.lon); this.s = a ?? 1; if (this.c && this.c[0] > .55) this.s = 1.6; if (this.c && f.gs > 9) this.bang(this.c); } f.soil = f.onGround || f.agl < X.gh + .5 ? this.s : 0;
    if (!f.onGround) { this.dn = 0; return; } if (this.s > .9 && !this.dn) { this.dn = 1; if (f.touchVs < -5.2 && !this.said.leg) { this.said.leg = 1; const i = R() < .6 ? 0 : R() < .5 ? 1 : 2; f.harm.leg[i] = .3; this.note(i ? 'A main leg folds in the soft ground!' : 'The nose leg folds in the soft ground!'); } else this.say('soft', 'Soft ground. Hold the nose up, brake gently.'); } else if (this.s === .6 && !this.was && f.gs > 8) this.say('off', 'Off the runway! On the grass, and it is soft.');
    if (this.s > .9 && f.gs < .4 && !this.air0) this.say('stop', this.end()); this.was = this.s;
  }
  say(k, t) { if (this.said[k]) return; this.said[k] = 1; this.note(t); this.rep?.()?.add?.(t, 'p'); }
  end() { const a = this.air.near(this.f.lat, this.f.lon, 90000), d = a && Math.round(distance(this.f.lat, this.f.lon, ...a.p) / 1000); return `She is down in ${this.c?.[0] > .55 ? 'the trees' : this.c?.[3] > .25 ? 'the edge of a town' : 'a field'}${a ? `, ${d} kilometres from ${a.c}` : ''}. Press Stop engines, then get everybody out.`; }
  /** what stands in the way: trees at the wings, houses */
  bang(c) {
    const f = this.f, w = this.tr.w, v = f.gs, low = f.agl < X.gh + 9; if (!low) return; const hit = (n, k) => { if (this.said[n]) return; this.said[n] = 1; w.tear(k); this.tr.snd.cry?.(.9); };
    if (c[0] > .55 && R() < .5) { f.vel = f.vel.map(q => q * .93); if (v > 24) { this.say('tree', 'Trees! They are taking the wings!'); if (!this.said.t1) hit('t1', 'tip'); else if (!this.said.t2 && v > 34) hit('t2', 'flap'); else if (!this.said.t3 && v > 44) hit('t3', 'tail'); } if (v > 92) f.crash = { why: 'trees', vs: f.vs, gs: v }; }
    else if (c[3] > .38 && R() < .3 * clamp(c[3], 0, 1)) { f.vel = f.vel.map(q => q * .90); this.say('town', 'Houses! Brace!'); if (v > 20 && !this.said.h1) hit('h1', 'tip'); if (v > 48) f.crash = { why: 'houses', vs: f.vs, gs: v }; }
  }
}
