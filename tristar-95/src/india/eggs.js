// Small things that happen rarely, each at most once a flight. Nothing here ever speaks during an emergency.
import { X } from './craft.js'; import { FT } from '../geo.js'; const R = Math.random;
export class Eggs {
  /** o: { f, tr, say(text), pilot() } */
  constructor(o) { Object.assign(this, o); this.reset(); }
  reset() { this.k = {}; this.t = 0; this.luck = R(); this.up = 0; }
  once(k, p, t) { if (this.k[k]) return; this.k[k] = 1; if (R() < p) this.say(t); }
  tick(dt) {
    const f = this.f; if (!this.pilot() || this.tr.on.length || f.crash) return; this.t += dt; const d = new Date(), ft = f.alt / FT;
    if (this.t > 24 && f.onGround && f.gs < 1 && !this.up) { if (d.getMonth() === 0 && d.getDate() === 1) this.once('ny', 1, 'Happy new year, Captain. Let us keep this one boring.'); else if (this.luck < .12) this.once('cv', 1, 'Good morning, Captain Variable. They told me to bring a spare hydraulic system.'); }
    if (ft > 40800) this.once('410', .8, 'Flight level four one zero. Nobody is going to believe we took her up here.'); if (Math.abs(f.bank) > 150 && !f.onGround) this.once('inv', 1, X.id === 'b737' ? 'Baldev: “Captain, the cargo would like to know which way is down.”' : 'The tea trolley has reached the ceiling, Captain.');
    if (!f.onGround) { this.up += dt; if (this.up > 2400 && this.luck > .7) this.once('q', .7, 'My mother still thinks I drive a bus. A very fast bus, I tell her.'); } else if (this.up > 200 && f.gs < 40 && f.touchVs > -.35) this.once('soft', .9, 'Have we landed? I am asking for the passengers.');
  }
}
