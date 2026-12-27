// Tileable 3-D Perlin-Worley / Worley noise for the volumetric clouds
import { rng } from '../geo.js';
function worley(n, k, seed) {
  const r = rng(seed), P = new Float32Array(k * k * k * 3); for (let i = 0; i < P.length; i++) P[i] = r(); const o = new Float32Array(n ** 3), s = k / n, w = i => (i + k) % k;
  for (let z = 0, q = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, q++) { const X = x * s, Y = y * s, Z = z * s, xi = X | 0, yi = Y | 0, zi = Z | 0; let m = 9;
    for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) { const e = (w(zi + c) * k + w(yi + b)) * k; for (let a = -1; a <= 1; a++) { const i = (e + w(xi + a)) * 3, dx = xi + a + P[i] - X, dy = yi + b + P[i + 1] - Y, dz = zi + c + P[i + 2] - Z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; } } o[q] = 1 - Math.min(1, Math.sqrt(m)); }
  return o;
}
function perlin(n, k, seed) {
  const r = rng(seed), G = new Float32Array(k ** 3 * 3); for (let i = 0; i < k ** 3; i++) { const z = r() * 2 - 1, a = r() * 6.2831853, q = Math.sqrt(1 - z * z); G[i * 3] = q * Math.cos(a); G[i * 3 + 1] = q * Math.sin(a); G[i * 3 + 2] = z; }
  const o = new Float32Array(n ** 3), s = k / n, f = t => t * t * t * (t * (t * 6 - 15) + 10);
  for (let z = 0, q = 0; z < n; z++) { const Z = z * s, zi = Z | 0, fz = Z - zi, w = f(fz); for (let y = 0; y < n; y++) { const Y = y * s, yi = Y | 0, fy = Y - yi, v = f(fy); for (let x = 0; x < n; x++, q++) { const X = x * s, xi = X | 0, fx = X - xi, u = f(fx); let t = 0;
    for (let c = 0; c < 2; c++) for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const i = ((((zi + c) % k) * k + (yi + b) % k) * k + (xi + a) % k) * 3; t += (G[i] * (fx - a) + G[i + 1] * (fy - b) + G[i + 2] * (fz - c)) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w); } o[q] = t; } } }
  return o;
}
self.onmessage = () => {
  const n = 96, p = [perlin(n, 4, 1), perlin(n, 8, 2), perlin(n, 16, 3)], w = [worley(n, 5, 4), worley(n, 10, 5), worley(n, 20, 6)], o = new Uint8Array(n ** 3 * 2);
  for (let i = 0; i < n ** 3; i++) { const P = Math.min(1, Math.max(0, (p[0][i] + p[1][i] * .5 + p[2][i] * .25) * .75 + .5)), W = w[0][i] * .625 + w[1][i] * .25 + w[2][i] * .125; const pw = W + P * (1 - W) * .9 - .12; o[i * 2] = Math.min(255, Math.max(0, pw * 255)); o[i * 2 + 1] = P * 255; }
  const m = 32, a = worley(m, 3, 7), b = worley(m, 6, 8), c = worley(m, 12, 9), d = new Uint8Array(m ** 3); for (let i = 0; i < m ** 3; i++) d[i] = Math.min(255, (a[i] * .6 + b[i] * .27 + c[i] * .13) * 255);
  postMessage({ n, o, m, d }, [o.buffer, d.buffer]);
};
