// Out on the apron there is no bridge: a set of passenger steps is wheeled to door L1 and a coach waits at the bottom. Built in the axes of the stand
// (aircraft nose towards +x, door L1 at x = 20.9 on the -z side), so that it goes wherever the aircraft is parked.
import * as T from '../../lib/three.module.min.js';
import { Ink, mesh, mix } from './kit.js';
import { coach } from './airfield.js';
const X0 = 20.9, TOP = 4.51, Z0 = -2.72, Z1 = -4.5, Z2 = -12.4, N = 25, W = .78, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = t => t * t * (3 - 2 * t);
export const COACH = { x: 21.8, z: -17.9, door: 20.9 };
export class Steps {
  constructor() {
    this.g = new T.Group(); this.g.visible = false; this.u = this.target = 0; const B = new Ink();
    const y = z => z > Z1 ? TOP : TOP * (z - Z2) / (Z1 - Z2), wh = '#e6e1d2', red = '#b3141b', st = '#8b8f8c';
    for (let i = 0; i < N; i++) { const t = (i + .5) / N, z = mix(Z1, Z2, t), h = TOP * (1 - (i + 1) / N); B.pen(st, .55, .5, 1).box([X0, h - .018, z], [W, .018, .185]); B.pen('#d9b32a', .7, .1, .8).box([X0, h + .001, z - .165], [W, .004, .022]); B.pen('#5f6462', .7, .3, 1).box([X0, h + .085, z + .155], [W, .085, .008]); }
    B.pen(st, .55, .5, 1).box([X0, TOP - .04, (Z0 + Z1) / 2], [W + .12, .04, (Z0 - Z1) / 2]); B.pen('#1d1d1c', .9, 0, .4).box([X0, TOP - .02, Z0 + .05], [W + .05, .07, .06]);
    for (const s of [-1, 1]) {
      const x = X0 + s * (W + .06), q = (z, h) => [x, y(z) + h, z], Q = (a, b, c, d) => s > 0 ? B.quad(a, b, c, d) : B.quad(d, c, b, a);
      B.pen(wh, .5, .15, .9); for (const o of [0, .05]) { const p = (z, h) => [x + s * o, y(z) + h, z]; if (o) { Q(p(Z2, -.02), p(Z1, -.22), p(Z1, .62), p(Z2, .62)); Q(p(Z1, -.22), p(Z0, -.22), p(Z0, .62), p(Z1, .62)); } else { Q(p(Z2, .62), p(Z1, .62), p(Z1, -.22), p(Z2, -.02)); Q(p(Z1, .62), p(Z0, .62), p(Z0, -.22), p(Z1, -.22)); } }
      B.pen(red, .5, .15, .9); { const p = (z, h) => [x + s * .054, y(z) + h, z]; Q(p(Z2, .34), p(Z1, .34), p(Z1, .50), p(Z2, .50)); Q(p(Z1, .34), p(Z0, .34), p(Z0, .50), p(Z1, .50)); }
      B.pen('#b9bdbb', .3, .8, .8); for (let i = 0; i <= 6; i++) { const z = mix(Z2 + .15, Z1, i / 6); B.rod(q(z, .6), q(z, 1.02), .017, .017, 8); } for (const z of [Z1 + .8, Z0 - .1]) B.rod(q(z, .6), q(z, 1.02), .017, .017, 8); B.tube([q(Z2 - .12, .7), q(Z2 + .05, 1.0), q(Z2 + .4, 1.03), q(Z1 - .3, 1.03), q(Z1 + .1, 1.03), q(Z0 - .1, 1.03)], .024, 8, 5);
      // legs, braces, jacks and wheels
      B.pen('#4d5a63', .6, .4, 1); for (const [z, h] of [[Z0 - .35, TOP - .1], [Z1 - .3, TOP - .4], [-8.2, y(-8.2) - .25]]) B.bar([x - s * .04, .62, z], [x - s * .04, h, z], .09); B.bar([x - s * .04, .7, Z1 - .3], [x - s * .04, TOP - .2, Z0 - .35], .05).bar([x - s * .04, .7, -8.2], [x - s * .04, TOP - .6, Z1 - .3], .05); B.bar([x, .62, Z0 - .2], [x, .62, Z2 + .9], .14); for (const z of [Z0 - .9, Z2 + 2]) { B.pen('#4d5a63', .6, .4, 1).rod([x + s * .16, .62, z + .5], [x + s * .16, .05, z + .5], .035, .035, 8).turn([x + s * .16, .0, z + .5], [0, 1, 0], [[0, .13], [.03, .13], [.05, .04]], 12); B.wheel([x + s * .02, .33, z], .33, .2, { nuts: 5 }); }
    }
    for (const z of [Z0 - .35, Z1 - .3, -8.2]) B.pen('#4d5a63', .6, .4, 1).bar([X0 - W, .62, z], [X0 + W, .62, z], .1); B.pen('#c79a22', .5, .3, 1).rod([X0, .5, Z2 + .9], [X0, .32, Z2 - 1.1], .04, .04, 8);
    for (const s of [-1, 1]) B.tag('aired', [X0 + s * (W + .116), TOP / 2 + 1.0, (Z1 + Z2) / 2 + .8], [0, -s * TOP / (Z1 - Z2), -s], [0, 1, 0], 2.0);
    this.st = mesh(B); this.g.add(this.st); const C = new Ink(); coach(C, (x, z, q = .5) => { for (const s of [-1, 1]) C.wheel([x, q, z + s * 1.08], q, .3, { nuts: 0 }); }); C.pen('#2a2c2c', .9, 0, .5).box([-.9, .34, 1.2], [.55, .03, .22]); this.bus = mesh(C); this.g.add(this.bus); this.apply();
  }
  get docked() { return this.target === 1 && this.u >= 1; }
  get moving() { return this.u !== this.target; }
  dock(on) { this.target = on ? 1 : 0; this.g.visible = true; }
  hide() { this.u = this.target = 0; this.g.visible = false; this.apply(); }
  update(dt) { if (!this.moving) { if (!this.target) this.g.visible = false; return; } this.u = clamp(this.u + Math.sign(this.target - this.u) * dt / 24, 0, 1); this.apply(); }
  apply() { const a = ease(clamp(this.u * 1.15, 0, 1)), b = ease(clamp(this.u * 1.3 - .3, 0, 1)); this.st.position.z = (1 - a) * -34; this.bus.position.set(COACH.x - (1 - b) * 46, 0, COACH.z); }
  /** height under the feet in stand axes: landing, steps, and the painted walk to the coach */
  floor(x, z, y) {
    if (!this.docked) return null; const d = Math.abs(x - X0); if (z > Z2 - .1 && z < -2.3 && d < (z > -2.75 ? .42 : W - .16)) { const h = z > Z1 ? TOP : Math.max(0, TOP * (z - Z2) / (Z1 - Z2)); return Math.abs(h - y) < .9 ? h : null; }
    return y < 1 && z <= Z2 - .05 && z > COACH.z + 1.62 && x > 17.4 && x < 25.2 ? 0 : null;
  }
  /** down the steps and into the coach, for everybody else */
  route() { return [[X0, TOP, -2.3], [X0, TOP, Z1], [X0, 0, Z2], [X0 + .1, 0, Z2 - 1.4], [COACH.door, .1, COACH.z + 1.5], [COACH.door, .5, COACH.z + .4]]; }
}
