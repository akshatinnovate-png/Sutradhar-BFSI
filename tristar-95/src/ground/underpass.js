// Where the airport road, the north road and the harbour line dive under runway 14-32: open cuttings with stone-faced walls and parapets, and a lit concrete box
// from one side of the strip to the other. Everything follows the path it belongs to, so the traffic simply drives through.
import * as T from '../../lib/three.module.min.js';
import { Ink, mesh, kitMat } from './kit.js';
import { M as LM } from './lamps.js';
import { TUNNELS } from './plan.js';
export class Underpasses {
  constructor(lamps) {
    this.g = new T.Group(); const B = new Ink(), G = new Ink(), o = []; G.pen('#fff'); for (const t of TUNNELS) {
      const { p, s0, s1, ramp, w, deep } = t, rail = t.name === 'harbour', roof = -1.15, at = (s, e, y) => { p.at(s, e, o); return [o[0], y, o[1]]; }, S = []; for (let s = s0 - ramp; s < s1 + ramp - .5; s += 5) S.push(s); S.push(s1 + ramp); for (const q of [s0, s1]) if (!S.some(v => Math.abs(v - q) < .01)) S.push(q); S.sort((a, b) => a - b);
      const q4 = (e, a, b, c, d) => e > 0 ? B.quad(a, b, c, d) : B.quad(d, c, b, a);
      for (let i = 0; i < S.length - 1; i++) { const a = S[i], b = S[i + 1], m = (a + b) / 2, tun = m > s0 && m < s1, ya = p.dip.y(a) - .3, yb = p.dip.y(b) - .3, inn = Math.min(m - s0, s1 - m), dk = tun ? Math.max(.10, .55 - inn * .035) : 1, sh = c => '#' + new T.Color(c).multiplyScalar(dk).getHexString(); for (const e of [-1, 1]) { const top = tun ? roof : .95;
          B.pen(sh(i % 4 ? '#8f8672' : '#867c68'), .95, 0, 1); q4(e, at(b, e * w, yb), at(a, e * w, ya), at(a, e * w, top), at(b, e * w, top)); // inner face
          if (!tun) { B.pen('#a89c80', .95, 0, 1); q4(e, at(b, e * w, .95), at(a, e * w, .95), at(a, e * (w + .5), .95), at(b, e * (w + .5), .95)); q4(e, at(a, e * (w + .5), -.05), at(b, e * (w + .5), -.05), at(b, e * (w + .5), .95), at(a, e * (w + .5), .95)); if (i % 2) { B.pen(i % 4 === 1 ? '#c39a1c' : '#23211e', .8, 0, .9); q4(e, at(b, e * (w - .02), .2), at(a, e * (w - .02), .2), at(a, e * (w - .02), .9), at(b, e * (w - .02), .9)); } }
          else { B.pen(sh('#d6d0bd'), .8, 0, .9); q4(e, at(b, e * (w - .02), yb + .5), at(a, e * (w - .02), ya + .5), at(a, e * (w - .02), ya + 2.0), at(b, e * (w - .02), yb + 2.0)); } }
        if (tun) { B.pen(sh('#7e7767'), .95, 0, 1); B.quad(at(a, -w, roof), at(a, w, roof), at(b, w, roof), at(b, -w, roof)); if (i % 2) for (const e of [-1, 1]) { const u = at(a + .6, e * w * .5, roof - .1), v = at(a + 2.6, e * w * .5, roof - .1); G.bar(u, v, .22, .10); } if (i % 5 === 0) for (const e of [-1, 1]) { const u = at(m, e * w * .5, roof - .3); lamps.add(u[0], u[1], u[2], new T.Color(1, .6, .2), .5, LM.STREET); } } }
      // portals: head wall, band, name and height board
      for (const [s, e] of [[s0, -1], [s1, 1]]) { const f = (u, y, d = 0) => at(s + e * d, -u * e, y), W = w + .5; B.pen('#a0957c', .95, 0, 1).quad(f(-W, roof), f(W, roof), f(W, 1.05), f(-W, 1.05)); B.pen('#b9ad90', .95, 0, 1).quad(f(-W, 1.05), f(W, 1.05), f(W, 1.05, -.6), f(-W, 1.05, -.6)).quad(f(W, 0, -.6), f(-W, 0, -.6), f(-W, 1.05, -.6), f(W, 1.05, -.6)); const n = Math.round(W * 1.4); for (let i = 0; i < n; i++) { const a = -W + 2 * W * i / n, b = -W + 2 * W * (i + 1) / n; B.pen(i % 2 ? '#c39a1c' : '#1f1d1a', .8, 0, .7).quad(f(a, roof + .02, .02), f(b, roof + .02, .02), f(b, roof + .42, .02), f(a, roof + .42, .02)); }
        p.at(s + e * .05, 0, o); const d = [o[3] * e, 0, o[4] * e], v = [-d[2], 0, d[0]]; B.tag('subway', [o[0], .22, o[1]].map((q, i) => q + d[i] * .03), [d[2], 0, -d[0]], [0, 1, 0], rail ? 5 : 8); if (!rail) for (const k of [-1, 1]) B.tag('clear5', [o[0] + v[0] * k * w * .6 + d[0] * .03, .22, o[1] + v[2] * k * w * .6 + d[2] * .03], [d[2], 0, -d[0]], [0, 1, 0], 2.4); } void deep; }
    const m = mesh(B, 'std'); m.material = kitMat().std; m.castShadow = false; m.frustumCulled = false; this.g.add(m); this.tube = new T.MeshBasicMaterial({ color: '#ffb868' }); const l = new T.Mesh(G.geo(), this.tube); l.frustumCulled = false; this.g.add(l);
  }
}
