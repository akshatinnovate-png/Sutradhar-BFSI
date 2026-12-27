// Small lofting kit: every part of the aircraft is built in airframe metres (X forward, Y up, Z starboard) from rings of points.
import * as T from '../../lib/three.module.min.js';
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export class Buf {
  constructor() { this.p = []; this.n = []; this.u = []; }
  tri(a, b, c, na, nb, nc, ua, ub, uc) { this.p.push(...a, ...b, ...c); this.n.push(...na, ...nb, ...nc); this.u.push(...ua, ...ub, ...uc); }
  geo(pv = [0, 0, 0]) {
    const g = new T.BufferGeometry(), p = new Float32Array(this.p), f = new Float32Array(p.length / 3); for (let i = 0; i < f.length; i++) { f[i] = Math.abs(p[i * 3 + 2]); p[i * 3] -= pv[0]; p[i * 3 + 1] -= pv[1]; p[i * 3 + 2] -= pv[2]; }
    g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(this.u), 2)); g.setAttribute('aSpan', new T.BufferAttribute(f, 1)); return g;
  }
}
/** rings R[i][j] -> smooth skin; edges sharper than `ang` stay hard, orientation is found automatically */
export function loft(B, R, { closed = true, cap0 = false, cap1 = false, uv = () => [0, 0], ang = 42, inside = false, flip = null, dir = null, span = null, mir = false } = {}) {
  if (mir) { R = R.map(r => { const q = p => [p[0], p[1], -p[2]]; return [q(r[1]), ...r, q(r[r.length - 2])]; }); const u0 = uv; uv = (p, i, j) => u0(p, i, j - 1); }
  const n = R.length - 1, m = R[0].length - (closed ? 0 : 1), M = R[0].length, F = [], L = []; let s = 0;
  const C = R.map(r => { const c = [0, 0, 0]; for (const p of r) for (let k = 0; k < 3; k++) c[k] += p[k] / r.length; return c; });
  for (let i = 0; i < n; i++) { F[i] = []; L[i] = []; for (let j = 0; j < m; j++) { const k = (j + 1) % M, a = R[i][j], b = R[i + 1][j], c = R[i + 1][k], d = R[i][k], v = crs(sub(c, a), sub(d, b)); F[i][j] = v; L[i][j] = Math.hypot(...v) || 1e-12; for (let q = 0; q < 3; q++) s += dir ? v[q] * dir[q] : v[q] * ((a[q] + b[q] + c[q] + d[q]) / 4 - (C[i][q] + C[i + 1][q]) / 2); } }
  let g = s >= 0 ? 1 : -1; if (inside) g = -g; if (flip !== null) g = flip ? -1 : 1; const ca = Math.cos(ang * Math.PI / 180);
  const nv = (i, j, a, b) => { const f = F[i][j], l = L[i][j], o = [0, 0, 0]; for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) { const ii = i + a - 1 + x; let jj = j + b - 1 + y; if (ii < 0 || ii >= n) continue; if (closed) jj = (jj + m) % m; else if (jj < 0 || jj >= m) continue; const h = F[ii][jj], hl = L[ii][jj]; if (hl < 1e-11) continue; if ((h[0] * f[0] + h[1] * f[1] + h[2] * f[2]) / (hl * l) > ca) for (let k = 0; k < 3; k++) o[k] += h[k]; } const q = g / (Math.hypot(...o) || 1); return o.map(v => v * q); };
  for (let i = span ? span[0] : 0; i < (span ? span[1] : n); i++) for (let j = mir ? 1 : 0; j < (mir ? m - 1 : m); j++) {
    if (L[i][j] < 1e-11) continue; const k = (j + 1) % M, a = R[i][j], b = R[i + 1][j], c = R[i + 1][k], d = R[i][k], na = nv(i, j, 0, 0), nb = nv(i, j, 1, 0), nc = nv(i, j, 1, 1), nd = nv(i, j, 0, 1), ua = uv(a, i, j), ub = uv(b, i + 1, j), uc = uv(c, i + 1, j + 1), ud = uv(d, i, j + 1);
    if (g > 0) { B.tri(a, b, c, na, nb, nc, ua, ub, uc); B.tri(a, c, d, na, nc, nd, ua, uc, ud); } else { B.tri(a, c, b, na, nc, nb, ua, uc, ub); B.tri(a, d, c, na, nd, nc, ua, ud, uc); }
  }
  const cap = (r, c, dir) => { let nn = [0, 0, 0]; for (let j = 0; j < M; j++) { const t = crs(sub(r[j], c), sub(r[(j + 1) % M], c)); nn = nn.map((v, k) => v + t[k]); } const l = Math.hypot(...nn) || 1; nn = nn.map(v => v / l); const o = nn[0] * dir[0] + nn[1] * dir[1] + nn[2] * dir[2] > 0 ? 1 : -1, N = nn.map(v => v * o); for (let j = 0; j < M; j++) { const a = r[j], b = r[(j + 1) % M]; o > 0 ? B.tri(c, a, b, N, N, N, uv(c, 0, 0), uv(a, 0, j), uv(b, 0, j + 1)) : B.tri(c, b, a, N, N, N, uv(c, 0, 0), uv(b, 0, j + 1), uv(a, 0, j)); } };
  if (cap0) cap(R[0], C[0], sub(C[0], C[1])); if (cap1) cap(R[n], C[n], sub(C[n], C[n - 1])); return B;
}
export const spline = (xs, ys) => { // monotone cubic
  const n = xs.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d[i] = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]); m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
  return x => { if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1]; let i = 0; while (x > xs[i + 1]) i++; const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * ys[i + 1] + (t3 - t2) * h * m[i + 1]; };
};
export const line = (xs, ys) => x => { if (x <= xs[0]) return ys[0]; let i = 0; while (i < xs.length - 2 && x > xs[i + 1]) i++; return ys[i] + (ys[i + 1] - ys[i]) * Math.min(1, (x - xs[i]) / (xs[i + 1] - xs[i])); };
/** solid of revolution about the X axis: profile [[x,r],...], centre (y,z), optional n and vertical squash */
export function lathe(B, prof, y, z, n = 48, o = {}) { const R = prof.map(([x, r, dy = 0]) => Array.from({ length: n }, (_, j) => { const a = j / n * 2 * Math.PI; return [x, y + dy + r * Math.cos(a), z + r * Math.sin(a)]; })); return loft(B, R, { ...o, uv: o.uv || ((p, i, j) => [j / n, i / (prof.length - 1)]) }); }
/** cylinder between two points with radii */
export function rod(B, a, b, r0, r1 = r0, n = 14, o = {}) { const d = sub(b, a), l = Math.hypot(...d), u = d.map(v => v / l), t = Math.abs(u[1]) < .9 ? [0, 1, 0] : [1, 0, 0]; let e = crs(u, t); const el = Math.hypot(...e); e = e.map(v => v / el); const f = crs(u, e), ring = (c, r) => Array.from({ length: n }, (_, j) => { const q = j / n * 2 * Math.PI; return [0, 1, 2].map(k => c[k] + r * (e[k] * Math.cos(q) + f[k] * Math.sin(q))); }); return loft(B, [ring(a, r0), ring(b, r1)], { cap0: true, cap1: true, uv: (p, i, j) => [j / n, i], ...o }); }
export function box(B, c, h, R = null) { const q = (x, y, z) => { let v = [x * h[0], y * h[1], z * h[2]]; if (R) v = R(v); return [c[0] + v[0], c[1] + v[1], c[2] + v[2]]; }; return loft(B, [-1, 1].map(y => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => q(x, y, z))), { cap0: true, cap1: true, ang: 20 }); }
/** wheel: treaded tyre, rim flanges, dished and bolted hub, brake pack; axis along Z, `side` is the outboard direction */
export function wheel(BT, BH, c, r, w, side = 1, BB = null) {
  const n = 48, P = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI / 2; P.push([-w * (.40 + .10 * Math.sin(a * 1.25)), r * (.57 + .30 * i / 10)]); } for (let i = 1; i <= 6; i++) { const a = i / 6 * Math.PI / 2; P.push([-w * (.36 + .13 * Math.cos(a)), r * (.87 + .125 * Math.sin(a))]); } for (const g of [-.24, -.08, .08, .24]) P.push([w * (g - .020), r], [w * (g - .013), r * .980], [w * (g + .013), r * .980], [w * (g + .020), r]); const m = P.slice(0, 17).map(([z, q]) => [-z, q]).reverse(); P.push(...m);
  const sp = (pr, B, o) => loft(B, pr.map(([z, q]) => Array.from({ length: n }, (_, j) => { const a = j / n * 2 * Math.PI; return [c[0] + q * Math.cos(a), c[1] + q * Math.sin(a), c[2] + z * side]; })), o); sp(P, BT, { ang: 38 });
  const O = [0, 0, side], I = [0, 0, -side]; sp([[w * .30, r * .585], [w * .385, r * .580], [w * .392, r * .555], [w * .37, r * .53], [w * .28, r * .50], [w * .17, r * .455], [w * .13, r * .40], [w * .12, r * .30], [w * .16, r * .245], [w * .31, r * .225], [w * .34, r * .205], [w * .345, r * .12], [w * .35, r * .002]], BH, { dir: O, ang: 50 }); sp([[-w * .30, r * .585], [-w * .385, r * .580], [-w * .37, r * .53], [-w * .2, r * .49], [-w * .16, r * .002]], BH, { dir: I, ang: 50 }); if (BB) { sp([[-w * .15, r * .47], [-w * .62, r * .46]], BB, {}); sp([[-w * .62, r * .46], [-w * .62, r * .1]], BB, { dir: I }); }
  for (let k = 0; k < 9; k++) { const a = (k + .5) / 9 * 2 * Math.PI, R0 = .345 * r, h = (z0, q, z1, B) => { const x = c[0] + q * Math.cos(a), y = c[1] + q * Math.sin(a); rod(B, [x, y, c[2] + z0 * w * side], [x, y, c[2] + z1 * w * side], r * .028, r * .028, 8); }; h(.11, R0, .165, BH); } for (let k = 0; k < 9; k++) { const a = k / 9 * 2 * Math.PI, x = c[0] + r * .345 * Math.cos(a), y = c[1] + r * .345 * Math.sin(a); if (BB) rod(BB, [x, y, c[2] + .122 * w * side], [x, y, c[2] + .128 * w * side], r * .062, r * .062, 12); }
}
