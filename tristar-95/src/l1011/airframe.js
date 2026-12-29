// The TriStar from outside, over India: the Bombay sim's aircraft with the India game's pose fed into it, the steps for door L1 and the lamps.
import * as T from '../../lib/three.module.min.js'; import { TriStar } from '../aircraft/tristar.js'; import { PAX } from '../aircraft/paxdoor.js'; import { kitMat, noHold } from '../ground/kit.js'; import { patch } from '../world/props.js'; import { steps } from '../india/steps.js'; import { AC } from './fdm.js';
const cl = (v, a, b) => Math.min(b, Math.max(a, v)), smo = t => { t = cl(t, 0, 1); return t * t * (3 - 2 * t); }, D = Math.PI / 180;
export const DOOR = { s: (PAX.s0 + PAX.s1) / 2, w: PAX.s1 - PAX.s0, h0: PAX.y0 }, STAIR = { z0: -2.72, z1: -4.3, z2: -12.3, w: .74 };
export class Airframe {
  constructor({ q = 1 } = {}) {
    noHold(); const a = this.air = new TriStar({ reg: 'V2-LEK', tex: q > .6 ? 4096 : 2048, an: 8 }); this.g = new T.Group(); this.g.add(a.g); this.s = { comp: [0, 0, 0] }; const all = n => a.g.children.find(o => o.name === n) || new T.Group(); this.skin = all('skin'); this.glass = all('glass'); this.fit = { shell: new T.Group(), chocks: new T.Group() }; this.g.add(this.fit.shell, this.fit.chocks); this.back = [];
    const m = new T.Mesh(steps({ X: 26.95 - DOOR.s, TOP: PAX.y0 + .13 + AC.gh, ...STAIR }).geo(), kitMat().std); m.castShadow = m.receiveShadow = true; m.position.y = -AC.gh; m.visible = false; this.st = m; this.fit.shell.add(m); this.lights();
  }
  lights() { const L = this.lamps = [], mk = (p, c, r, kind) => { const mt = patch(new T.MeshBasicMaterial({ color: 0 })), e = new T.Mesh(new T.SphereGeometry(r, 10, 8), mt); e.position.set(...p); this.g.add(e); L.push({ e, mt, c: new T.Color(...c), kind }); }; mk([-11.6, .55, -25.05], [1, .05, .03], .06, 'nav'); mk([-11.6, .55, 25.05], [.05, 1, .35], .06, 'nav'); for (const s of [-1, 1]) { mk([-12.1, .55, 25.0 * s], [1, 1, 1], .05, 'strobe'); mk([7.0, -1.2, s * 3.35], [1, .93, .78], .13, 'land'); mk([17.8, -2.9, s * .2], [1, .93, .78], .09, 'taxi'); } }
  pose(s) {
    const f = s.f, S = this.s, dt = s.dt || .016, vc = v => Math.min(.5, v * 1.9), k = f.comp, a = this.air, L = s.lights; S.comp = [vc(k[0]) * .9, vc(k[1]), vc(k[2])]; const m = (S.comp[1] + S.comp[2]) / 2; a.U.uUpW.value.set(...(f.b?.u || [0, 1, 0]));
    Object.assign(S, { flap: f.flap, slat: f.slat || 0, spoil: f.spoil, ail: f.ail, elev: f.elev, rud: f.rud, stab: f.stab, gear: f.gear, steer: f.steer || 0, wheel: f.wheel, n1: f.n1, revp: f.revp, lift: f.onGround ? cl(f.ias / 180, .08, .8) : f.gz, pitch: f.pitch, onGround: f.onGround ? 1 : 0, dlc: 0, ll: L.land ? 1 : 0, cabin: 1 }); const o = smo(cl((s.door || 0) * 1.5 - .4, 0, 1)); a.pax.open = a.pax.target = o; a.update(S, dt, (s.cabinLight || 0) * 1.4, s.t || 0); if (f.onGround || k[1] > 0) { a.g.position.y = this.dy(k, m); } else a.g.position.y += (0 - a.g.position.y) * Math.min(1, dt); a.g.updateMatrix(); a.m.beacon.emissiveIntensity = L.beacon ? (s.t % 1.1 < .13 ? 60 : .1) : .05;
    const t = s.t || 0, on = { nav: +!!L.nav, strobe: L.strobe ? +(t % 1.25 < .05 || (t % 1.25 > .12 && t % 1.25 < .17)) : 0, land: L.land ? 1 : 0, taxi: L.land && f.gear > .9 ? 1 : 0 }; for (const l of this.lamps) { l.mt.color.copy(l.c).multiplyScalar(on[l.kind] * { nav: 5, strobe: 60, land: 26, taxi: 18 }[l.kind] * (s.lampK || 1) + .02); if (l.kind === 'taxi') l.e.visible = f.gear > .5; }
    const dO = s.door || 0; this.st.visible = dO > .01; this.st.position.z = -26 * (1 - smo(dO * 1.6)); void D;
  }
  /** the drawn legs shorten by their own rule; this keeps the drawn tyres on the ground the flight model stands on */
  dy(k, m) { return .04 + (k[1] + k[2]) / 2 - m + this.low; } low = .20;
}
