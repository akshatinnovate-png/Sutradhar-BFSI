// Flight by wire, as the A320 has it. The side-stick asks for a pitch and a bank; the computers fly them and refuse what would hurt the aircraft:
// normal law holds the wing below its stall, the nose between 15 down and 30 up, the bank below 67, and the speed below the red line, and it puts full power on if the speed runs away.
// Lose two hydraulic systems or most of the generators and it falls back to direct law: stick straight to the surfaces, nothing refused.
import { clamp } from '../geo.js';
export const fbw = (Base, AC) => class FDM extends Base {
  constructor() { super(); this.law = 'normal'; this.floor = 0; this.ctl.cws = true; }
  /** what is working decides the law */
  lawOf() { const h = this.harm, dead = this.ctl.engOn.every((v, i) => !v || h.dead[i]) && this.ias < 125 && !this.onGround; return h.kE < .3 || h.slow < .5 || this.elec === 0 || dead ? 'direct' : 'normal'; }
  sub(dt) {
    const c = this.ctl, H = this.hold; this.law = this.lawOf(); c.cws = this.law === 'normal'; if (c.cws && !this.onGround) {
      const V = this.ias, P = c.pitch; if (!(c.easy)) { H.th = clamp(H.th, -15, c.flap === 4 ? 25 : 30); if (Math.abs(H.ph) > 33 && Math.abs(c.roll) < .05 && !(this.ap && this.apOn)) H.ph -= Math.sign(H.ph) * 9 * dt; H.ph = clamp(H.ph, -66, 66); }
      if (this.lift > .84) { const a = clamp((this.lift - .84) / .07, 0, 1.6); H.th = Math.min(H.th, this.pitch + .8 - a * 1.6); if (H.gm !== undefined) H.gm = Math.min(H.gm, this.gamma - a * .4); } // the wing is never asked for more than it has
      if (V > AC.vmo + 5 || this.mach > AC.mmo + .006) { const k = Math.max((V - AC.vmo - 5) / 15, (this.mach - AC.mmo - .006) / .02); H.th = Math.max(H.th, this.pitch + clamp(k, 0, 1) * 2.4); if (H.gm !== undefined) H.gm = Math.max(H.gm, this.gamma + .3); }
      if (!this.floor && this.agl > 30 && this.lift > .93 && P > -.2 && !(c.flap === 4 && this.agl < 30)) { this.floor = 1; this.events.push(['alpha floor']); } if (this.floor) { c.thr.fill(1); if (this.lift < .62 && V > this.vstall() * 1.3) { this.floor = 0; } }
    } else this.floor = 0; super.sub(dt);
  }
};
