// Passenger door L1. The TriStar's doors are plugs that draw inwards and ride up into the crown, so from outside the painted panel sinks a little and slides
// out of sight. Behind it: a deep stainless frame, sill plate and the cabin's own door lining, driven together.
import * as T from '../../lib/three.module.min.js';
import { A, fus } from './shape.js';
import { bodyUV } from './livery.js';
import { Ink, mesh, loft, R, mix } from '../ground/kit.js';
export const PAX = { s0: 5.50, s1: 6.62, y0: -.69, y1: 1.27 };
const sm = t => t * t * (3 - 2 * t);
const portZ = (s, y) => { let a = .02, b = Math.PI - .02; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; fus(s, m)[0] > y ? a = m : b = m; } return -Math.abs(fus(s, a)[1]); };
export function paxDoor(ac) {
  const d = PAX, g = new T.Group(); ac.g.add(g); const P = (s, y, q = 0) => A(s, y, portZ(s, y) + q), ss = R(8, t => mix(d.s0 + .008, d.s1 - .008, t)), ys = R(16, t => mix(d.y1 - .008, d.y0 + .008, t)); const B = {}, pan = new T.Group(); g.add(pan); loft(ac.b('paint', B), ss.map(s => ys.map(y => P(s, y))), { closed: false, dir: [0, 0, -1], uv: bodyUV(-1) }); ac.flush(pan, B, [0, 0, 0]);
  const K = new Ink(); K.pen('#9c9d98', .4, .7, .6); const e = [...R(8, t => [mix(d.s0, d.s1, t), d.y1]), ...R(12, t => [d.s1, mix(d.y1, d.y0, t)]).slice(1), ...R(8, t => [mix(d.s1, d.s0, t), d.y0]).slice(1), ...R(12, t => [d.s0, mix(d.y0, d.y1, t)]).slice(1, -1)]; loft(K, [e.map(([s, y]) => P(s, y, -.002)), e.map(([s, y]) => P(s, y, .14))], { ang: 30, inside: true }); K.pen('#1b1b1a', .85, 0, .5); loft(K, [[-.0, .045], [.022, .045], [.022, .075], [0, .075]].map(([i, q]) => e.map(([s, y]) => P(Math.min(d.s1 - i, Math.max(d.s0 + i, s)), Math.min(d.y1 - i, Math.max(d.y0 + i, y)), q))), { ang: 50 });
  K.pen('#b1b3ae', .3, .92, .9).box(A((d.s0 + d.s1) / 2, d.y0 + .006, portZ(6.06, d.y0) + .10), [(d.s1 - d.s0) / 2, .006, .115]); for (let i = 0; i < 26; i++) K.pen('#8f918c', .4, .9, .8).box(A(mix(d.s0 + .04, d.s1 - .04, i / 25), d.y0 + .013, portZ(6.06, d.y0) + .10), [.006, .002, .09]); const fr = mesh(K); g.add(fr);
  const o = { ...d, g, open: 0, target: 0, label: 'Door L1', centre: new T.Vector3(...P(6.06, .3)), get moving() { return Math.abs(o.open - o.target) > 1e-4; }, update(dt) { const v = dt / 6; o.open += Math.max(-v, Math.min(v, o.target - o.open)); const on = o.open > .0005; g.visible = on; ac.U.uPax.value = on ? 1 : 0; pan.position.set(0, sm(Math.max(0, (o.open - .15) / .85)) * 1.97, sm(Math.min(1, o.open / .15)) * .10); pan.visible = o.open < .985; } };
  o.update(0); return o;
}
