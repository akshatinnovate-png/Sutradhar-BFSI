// Procedural PBR detail textures and the JONSWAP ocean spectrum, generated once at start-up.
import { rng } from '../geo.js';
function pnoise(n, freq, seed) { // tileable gradient noise, n px, freq cells
  const r = rng(seed), g = new Float32Array(freq * freq * 2); for (let i = 0; i < freq * freq; i++) { const a = r() * 6.2831853; g[i * 2] = Math.cos(a); g[i * 2 + 1] = Math.sin(a); }
  const o = new Float32Array(n * n), s = freq / n;
  for (let y = 0; y < n; y++) { const Y = y * s, yi = Y | 0, fy = Y - yi, v = fy * fy * fy * (fy * (fy * 6 - 15) + 10), y1 = (yi + 1) % freq;
    for (let x = 0; x < n; x++) { const X = x * s, xi = X | 0, fx = X - xi, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), x1 = (xi + 1) % freq;
      const a = (yi * freq + xi) * 2, b = (yi * freq + x1) * 2, c = (y1 * freq + xi) * 2, d = (y1 * freq + x1) * 2;
      const p = g[a] * fx + g[a + 1] * fy, q = g[b] * (fx - 1) + g[b + 1] * fy, e = g[c] * fx + g[c + 1] * (fy - 1), f = g[d] * (fx - 1) + g[d + 1] * (fy - 1);
      o[y * n + x] = (p + (q - p) * u) * (1 - v) + (e + (f - e) * u) * v; } }
  return o;
}
function fbm(n, f, oct, seed, gain = .55) { const o = new Float32Array(n * n); let a = 1; for (let i = 0; i < oct && f <= n / 2; i++) { const p = pnoise(n, f, seed + i); for (let k = 0; k < o.length; k++) o[k] += p[k] * a; a *= gain; f *= 2; } let mn = 1e9, mx = -1e9; for (const v of o) { if (v < mn) mn = v; if (v > mx) mx = v; } for (let k = 0; k < o.length; k++) o[k] = (o[k] - mn) / (mx - mn); return o; }
const B = x => x < 0 ? 0 : x > 255 ? 255 : x;
function noiseTex(n = 512) { const a = fbm(n, 4, 7, 1), b = fbm(n, 8, 6, 20), c = fbm(n, 16, 5, 40, .7), d = fbm(n, 3, 8, 60, .5), o = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { o[i * 4] = a[i] * 255; o[i * 4 + 1] = b[i] * 255; o[i * 4 + 2] = c[i] * 255; o[i * 4 + 3] = (1 - Math.abs(d[i] * 2 - 1)) * 255; } return o; }
function fields(n = 1024, k = 24) { // jittered, rotated rectangular parcels: r id, g edge distance, b id2, a furrow
  const r = rng(77), px = [], py = [], h1 = [], h2 = [], an = []; for (let i = 0; i < k * k; i++) { px.push(.5 + (r() - .5) * .62); py.push(.5 + (r() - .5) * .62); h1.push(r()); h2.push(r()); an.push(r() > .5 ? 1 : 0); }
  const o = new Uint8Array(n * n * 4), w = pnoise(n, 6, 5), w2 = pnoise(n, 6, 6);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, X = x / n * k + w[i] * .9, Y = y / n * k + w2[i] * .9, xi = Math.floor(X), yi = Math.floor(Y); let d1 = 9, d2 = 9, id = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const c = (((yi + b) % k) + k) % k * k + (((xi + a) % k) + k) % k, dx = Math.abs(xi + a + px[c] - X), dy = Math.abs(yi + b + py[c] - Y), d = Math.max(dx, dy) + Math.min(dx, dy) * .12; if (d < d1) { d2 = d1; d1 = d; id = c; } else if (d < d2) d2 = d; }
    const f = an[id] ? X : Y; o[i * 4] = h1[id] * 255; o[i * 4 + 1] = B((d2 - d1) * 900); o[i * 4 + 2] = h2[id] * 255; o[i * 4 + 3] = 128 + 90 * Math.sin(f * 40);
  } return o;
}
function city(n = 1024, k = 9) { // top-down 1990s townscape: rgb roofs, a street mask
  const r = rng(9), o = new Uint8Array(n * n * 4), w = pnoise(n, 5, 3), w2 = pnoise(n, 5, 4), cell = n / k;
  for (let i = 0; i < n * n; i++) { o[i * 4] = 92; o[i * 4 + 1] = 88; o[i * 4 + 2] = 80; o[i * 4 + 3] = 255; }
  const pal = [[168, 158, 142], [150, 140, 126], [186, 178, 164], [140, 92, 70], [128, 122, 114], [172, 130, 100], [110, 106, 104], [196, 190, 180], [156, 108, 82], [120, 128, 122]];
  for (let by = 0; by < k; by++) for (let bx = 0; bx < k; bx++) {
    if (r() < .06) { for (let y = 5; y < cell - 5; y++) for (let x = 5; x < cell - 5; x++) { const p = (((by * cell + y) | 0) % n * n + ((bx * cell + x) | 0) % n) * 4; const g = r(); o[p] = 66 + g * 20; o[p + 1] = 84 + g * 24; o[p + 2] = 44 + g * 10; o[p + 3] = 60; } continue; }
    const rows = 2 + (r() * 3 | 0), m = by % 3 === 0 ? 9 : 5;
    for (let ry = 0; ry < rows; ry++) { let x = bx % 3 === 0 ? 9 : 5; const y0 = m + ry * (cell - m - 4) / rows, hh = (cell - m - 4) / rows - 2 - r() * 3; while (x < cell - 8) { const ww = Math.min(cell - 4 - x, 8 + r() * 24); const c = pal[r() * pal.length | 0], s = .75 + r() * .4, dep = hh * (.7 + r() * .3);
      for (let yy = 0; yy < dep; yy++) for (let xx = 0; xx < ww - 1.5; xx++) { const p = (((by * cell + y0 + yy) | 0) % n * n + ((bx * cell + x + xx) | 0) % n) * 4, e = xx < 1.5 || yy < 1.5 ? 1.12 : xx > ww - 4 || yy > dep - 3 ? .62 : 1; o[p] = B(c[0] * s * e); o[p + 1] = B(c[1] * s * e); o[p + 2] = B(c[2] * s * e); o[p + 3] = 0; }
      x += ww + (r() < .25 ? 5 : 0); } }
  }
  return o;
}
function canopy(n = 512, k = 18) { // tree crowns: rg normal, b brightness, a crown id
  const r = rng(5), P = []; for (let i = 0; i < k * k; i++) P.push([r(), r(), .55 + r() * .5, r()]); const h = new Float32Array(n * n), id = new Float32Array(n * n), nz = fbm(n, 32, 4, 9, .7);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / n * k, Y = y / n * k, xi = X | 0, yi = Y | 0; let best = 0, bi = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const c = P[((yi + b + k) % k) * k + (xi + a + k) % k], dx = xi + a + c[0] - X, dy = yi + b + c[1] - Y, d = 1 - (dx * dx + dy * dy) / (c[2] * c[2]); if (d > best) { best = d; bi = c[3]; } } h[y * n + x] = Math.sqrt(best) * (.8 + bi * .3) + (nz[y * n + x] - .5) * .35; id[y * n + x] = bi; }
  const o = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, dx = h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n], dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]; o[i * 4] = B(127.5 - dx * 420); o[i * 4 + 1] = B(127.5 + dy * 420); o[i * 4 + 2] = B(h[i] * 215 + 15); o[i * 4 + 3] = id[i] * 255; } return o;
}
function lights(n = 1024) { // sodium street lamps, tube-lit windows: intensity in r, warmth in g
  const r = rng(31), a = new Float32Array(n * n), w = new Float32Array(n * n); const add = (x, y, i, t) => { x = (x + n) % n | 0; y = (y + n) % n | 0; a[y * n + x] += i; w[y * n + x] = t; };
  for (let k = 0; k < 26; k++) { const h = r() < .5, p = r() * n, wob = r() * 14, ph = r() * 6; for (let t = 0; t < n; t += 7 + r() * 3) { const q = p + Math.sin(t / n * 6.283 + ph) * wob; h ? add(t, q, .9, .1) : add(q, t, .9, .1); } }
  for (let k = 0; k < 9000; k++) add(r() * n, r() * n, .15 + r() ** 5 * 1.0, r()); const o = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { o[i * 4] = B(a[i] * 255); o[i * 4 + 1] = w[i] * 255; } return o;
}
// ---- ocean: inverse FFT of a JONSWAP spectrum, time quantised so 64 frames loop seamlessly
function fft(re, im, n, inv) { // in-place 1-D radix-2
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let l = 2; l <= n; l <<= 1) { const a = 2 * Math.PI / l * (inv ? 1 : -1), wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += l) { let cr = 1, ci = 0; for (let j = 0, h = l >> 1; j < h; j++) { const u = i + j, v = u + h, tr = re[v] * cr - im[v] * ci, ti = re[v] * ci + im[v] * cr; re[v] = re[u] - tr; im[v] = im[u] - ti; re[u] += tr; im[u] += ti; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
}
function ocean(n, L, kmin, kmax, Tloop, F, seed, U = 9.5) {
  const r = rng(seed), g = 9.81, fetch = 3e5, wp = 22 * Math.cbrt(g * g / (U * fetch)), al = .076 * Math.pow(U * U / (fetch * g), .22), dk = 2 * Math.PI / L, N = n * n, h0r = new Float64Array(N), h0i = new Float64Array(N), om = new Float64Array(N), kx = new Float64Array(N), ky = new Float64Array(N);
  const gs = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2831853 * r());
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const q = j * n + i, a = (i < n / 2 ? i : i - n) * dk, b = (j < n / 2 ? j : j - n) * dk, k = Math.hypot(a, b); kx[q] = a; ky[q] = b; const e1 = gs(), e2 = gs(); if (k < kmin || k >= kmax || i === n / 2 || j === n / 2) continue;
    const w = Math.sqrt(g * k * (1 + k * k * 7.5e-5)); om[q] = Math.round(w * Tloop / 6.2831853) * 6.2831853 / Tloop || 6.2831853 / Tloop; const sg = w <= wp ? .07 : .09, gm = Math.pow(3.3, Math.exp(-((w - wp) ** 2) / (2 * sg * sg * wp * wp)));
    const Sw = al * g * g / w ** 5 * Math.exp(-1.25 * (wp / w) ** 4) * gm, c = a / k, s = w < wp ? 10 : 4 + 2 * (wp / w) * 2, D = Math.pow(Math.max(0, .5 + .5 * c), s) * (s / 3 + .3) * .5 + .02; const amp = Math.sqrt(Math.max(0, Sw * D * g / (2 * w) / k) * dk * dk / 2);
    h0r[q] = e1 * amp; h0i[q] = e2 * amp;
  }
  const out = new Uint8Array(N * 4 * F), re = new Float64Array(N), im = new Float64Array(N), r2 = new Float64Array(N), i2 = new Float64Array(N), tr = new Float64Array(n), ti = new Float64Array(n); let ms = 0;
  const f2 = (R, I) => { for (let y = 0; y < n; y++) fft(R.subarray(y * n, y * n + n), I.subarray(y * n, y * n + n), n, true); for (let x = 0; x < n; x++) { for (let y = 0; y < n; y++) { tr[y] = R[y * n + x]; ti[y] = I[y * n + x]; } fft(tr, ti, n, true); for (let y = 0; y < n; y++) { R[y * n + x] = tr[y]; I[y * n + x] = ti[y]; } } };
  const fr = []; for (let f = 0; f < F; f++) {
    const t = f / F * Tloop; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const q = j * n + i, m = ((n - j) % n) * n + (n - i) % n, c = Math.cos(om[q] * t), s = Math.sin(om[q] * t), cm = Math.cos(om[m] * t), sm = Math.sin(om[m] * t);
      const hr = h0r[q] * c + h0i[q] * s + (h0r[m] * cm + h0i[m] * sm), hi = h0i[q] * c - h0r[q] * s - (h0i[m] * cm - h0r[m] * sm); // h(k)e^-iwt + conj(h(-k)e^-iwt)
      const sx = [-kx[q] * hi, kx[q] * hr], sy = [-ky[q] * hi, ky[q] * hr]; re[q] = hr - sx[1]; im[q] = hi + sx[0]; const k = Math.hypot(kx[q], ky[q]) || 1; const lp = [-k * hr, -k * hi]; r2[q] = sy[0] - lp[1]; i2[q] = sy[1] + lp[0]; }
    f2(re, im); f2(r2, i2); const F3 = new Float32Array(N * 4); for (let q = 0; q < N; q++) { F3[q * 4] = im[q]; F3[q * 4 + 1] = r2[q]; F3[q * 4 + 2] = re[q]; F3[q * 4 + 3] = i2[q]; } fr.push(F3);
  }
  let sh = 0, ss = 0, sf = 0; for (const f of fr) for (let q = 0; q < N; q++) { ss += f[q * 4] ** 2 + f[q * 4 + 1] ** 2; sh += f[q * 4 + 2] ** 2; } ss = Math.sqrt(ss / N / F / 2); sh = Math.sqrt(sh / N / F);
  const kS = ss * 4, kH = sh * 4; fr.forEach((f, t) => { for (let q = 0; q < N; q++) { const o = (t * N + q) * 4; out[o] = B(127.5 + f[q * 4] / kS * 127.5); out[o + 1] = B(127.5 + f[q * 4 + 1] / kS * 127.5); out[o + 2] = B(127.5 + f[q * 4 + 2] / kH * 127.5); out[o + 3] = B((-f[q * 4 + 3] / (ss * 1.6) - 1.0) * 160); } });
  return { d: out, kS, kH, ss, sh };
}
self.onmessage = () => {
  const s = (k, d, w, extra) => postMessage({ k, d, w, ...extra }, [d.buffer]);
  s('noise', noiseTex(), 512); s('field', fields(), 1024); s('city', city(), 1024); s('canopy', canopy(), 512); s('lights', lights(), 1024);
  const TAU = 6.2831853, n = 128, F = 48; const a = ocean(n, 611.5, 1e-5, TAU / 17, 20, F, 3), b = ocean(n, 76.4, TAU / 17, TAU / 2.2, 9, F, 4), c = ocean(n, 9.55, TAU / 2.2, TAU / .15, 4, F, 5);
  [a, b, c].forEach((o, i) => s('ocean' + i, o.d, n, { F, kS: o.kS, kH: o.kH, ss: o.ss, sh: o.sh }));
  postMessage({ k: 'done' });
};
