// The captain has left the flight deck: the first officer flies on and calls over the cabin loudspeaker when something needs the captain. In the lavatory an attendant knocks.
import { X } from './craft.js'; import { FT, distance } from '../geo.js';
export class Paging {
  /** o: { f, tr, mate, walk, storms, voice, snd, note, cap, away(): is the captain in the cabin with the first officer flying, hearing nothing but the loudspeaker } */
  constructor(o) { Object.assign(this, o); this.reset(); }
  reset() { this.k = {}; this.q = 0; this.rep = 0; this.last = null; this.out = 0; this.kn = 0; }
  /** one reason, said once; urgent ones come again until the captain is back */
  call(k, text, urgent = 0) { if (this.k[k]) return 0; this.k[k] = 1; this.last = urgent ? text : null; this.rep = urgent ? 28 : 0; this.say(text, urgent); return 1; }
  say(text, urgent) { this.snd.chime(urgent ? 'belt' : 'pa'); this.voice.crew(text); if (this.walk.low?.lav) { this.kn = 3.2; this.kw = urgent; } }
  tick(dt) {
    const { f, tr, mate } = this; if (!this.away() || f.crash) { if (this.out > 20 && !f.crash && f.onGround === false && this.back) { this.back = 0; this.voice.crew(tr.on.length ? 'Good that you are back. This is what we have.' : 'Welcome back, Captain. Nothing to report.'); } this.out = 0; this.last = null; return; }
    this.out += dt; if (this.out > 20) this.back = 1; if (this.kn > 0 && (this.kn -= dt) <= 0) { for (let i = 0; i < 3; i++) setTimeout(() => this.snd.hit?.(210, .12, .9), i * 190); this.cap('Cabin attendant', this.kw ? 'Captain! The flight deck needs you, now!' : 'Captain? They are asking for you in front.'); }
    if (this.last && (this.rep -= dt) < 0) { this.rep = 24; this.say(tr.on.length ? 'Captain, please come to the flight deck at once.' : this.last, 1); } if (f.onGround) return;
    const hot = tr.on[0]; if (hot) { const n = hot.m.name; if (!this.k['m' + n]) { this.k.any = 0; this.call('m' + n, hot.m.sev > 1 ? `Captain to the flight deck, immediately. ${X.id === 'b737' ? n + '.' : 'We have a situation.'}` : 'Captain, when you have a moment: a small thing with the aircraft.', hot.m.sev > 1); } return; } this.last = null; if (this.out < 12) return;
    if (mate.hitT != null && mate.hitT < 45) return this.call('hill', 'Captain, please come forward. There is high ground ahead and I am turning.', 1);
    if (f.turb > 2) return this.call('rough', 'Captain, it is getting rough. I would like you back in your seat.', 0);
    if ((this.q -= dt) < 0) { this.q = 5; const w = this.storms.on && [12, 22, 34].some(k => { const a = f.trk * Math.PI / 180; return this.storms.at(f.lat + k / 111 * Math.cos(a), f.lon + k / 111 / Math.cos(f.lat * Math.PI / 180) * Math.sin(a)) > .55; }); if (w) this.call('storm', 'Captain, a storm is standing in front of us. Which side do you want to go round?', 0); const d = mate.r ? distance(f.lat, f.lon, mate.r.lat, mate.r.lon) : 1e9; if (d < 62000) this.call('app', 'Captain, we are ten minutes from landing. Please come back to your seat.', 1); else if (mate.dn) this.call('down', 'Captain, we have started down.', 0); else if (f.fuel < X.AC.fuelMax * .07) this.call('fuel', 'Captain, I do not like the fuel figures. Please have a look.', 1); else if (this.out > 420) this.call('long', `Captain, we are level at ${(Math.round(f.alt / FT / 100) * 100).toLocaleString('en-IN')} feet and all is quiet. Your tea is getting cold up here.`, 0); }
  }
}
