import { Store } from './store.js';
import { R, C, D2R, latOf, lonOf, noise2, smooth, clamp, mercX, mercY } from '../geo.js';
let S, AP = [];            // AP: airports as flatten pads {u,v,cos,alt,runs:[{x0,y0,x1,y1}],r}
const DEL = [mercX(77.20), mercY(28.61), C * Math.cos(28.61 * D2R)];
const N = 64, H = 128;     // N quads per side for geometry, H texels for the normal/height map
const cr = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

/** loads the elevation tiles touching a chunk, returns bicubic sampler in global mercator pixel space */
async function sampler(z, x, y) {
  const want = Math.max(3, Math.min(z - 1 < 3 ? 3 : z - 1, S.live ? 12 : S.maxD)); const d = z - want, P = [];
  const s = 2 ** want * 256, u0 = x / 2 ** z * s, v0 = y / 2 ** z * s, w = s / 2 ** z, T = [];
  const ta = Math.floor((u0 - 4) / 256), tb = Math.floor((u0 + w + 4) / 256), tc = Math.floor((v0 - 4) / 256), td = Math.floor((v0 + w + 4) / 256);
  for (let b = tc; b <= td; b++) for (let a = ta; a <= tb; a++) P.push(S.demTile(want, a, b).then(t => { T.push([a, b, t]); }));
  await Promise.all(P);
  const map = new Map(T.map(t => [t[0] + ',' + t[1], t[2]])); let zb = 0; for (const t of T) if (t[2]) zb = Math.max(zb, t[2].z);
  const at = (t, X, Y) => t.data[(Y < 0 ? 0 : Y > 255 ? 255 : Y) * 256 + (X < 0 ? 0 : X > 255 ? 255 : X)];
  const cub = (t, X, Y) => { // X,Y continuous pixel coords (centres at .5) in tile t's level; crosses tiles when the neighbour is the same level
    X -= .5; Y -= .5; const xi = Math.floor(X), yi = Math.floor(Y), fx = X - xi, fy = Y - yi, ox = t.x * 256, oy = t.y * 256, r = [0, 0, 0, 0]; const inside = xi > ox && xi + 2 < ox + 256 && yi > oy && yi + 2 < oy + 256;
    for (let j = 0; j < 4; j++) {
      const yy = yi - 1 + j; let q;
      if (inside) { const o = (yy - oy) * 256 + xi - 1 - ox, D = t.data; q = cr(D[o], D[o + 1], D[o + 2], D[o + 3], fx); }
      else q = cr(px(t, xi - 1, yy), px(t, xi, yy), px(t, xi + 1, yy), px(t, xi + 2, yy), fx);
      r[j] = q;
    }
    return cr(r[0], r[1], r[2], r[3], fy);
  };
  const px = (t, X, Y) => {
    const ox = X - t.x * 256, oy = Y - t.y * 256; if (ox >= 0 && ox < 256 && oy >= 0 && oy < 256) return t.data[oy * 256 + ox];
    const k = 2 ** (want - t.z), n = map.get(Math.floor((X + .5) * k / 256) + ',' + Math.floor((Y + .5) * k / 256));
    if (!n) return ox < 0 || ox > 255 || oy < 0 || oy > 255 ? (n === null ? 0 : at(t, ox, oy)) : 0;
    if (n.z === t.z) return at(n, X - n.x * 256, Y - n.y * 256);
    const e = 2 ** (n.z - t.z); return at(n, Math.floor((X + .5) * e) - n.x * 256, Math.floor((Y + .5) * e) - n.y * 256);
  };
  const f = (u, v) => { // u,v mercator 0..1
    const U = u * s, V = v * s, t = map.get(Math.floor(U / 256) + ',' + Math.floor(V / 256)); if (!t) return 0;
    const k = 2 ** (t.z - want); return cub(t, U * k, V * k);
  };
  f.res = zb ? C / (2 ** zb * 256) : 0; f.any = T.some(t => t[2]); f.z = zb; return f;
}
/** ridged multifractal + gradient-damped fbm: fills in relief below the elevation data's resolution */
function detail(mx, my, lam, minLam, rel) {
  let sum = 0, w = 1, a = 1, dx = 0; const wx = noise2(mx / lam * .7 + 11, my / lam * .7) * .35, wy = noise2(mx / lam * .7, my / lam * .7 + 7) * .35;
  let x = mx / lam + wx, y = my / lam + wy, l = lam;
  for (let i = 0; i < 9 && l > minLam; i++) {
    const n = noise2(x, y), rd = 1 - Math.abs(n) * 1.35, r2 = rd * rd, k = l < minLam * 2 ? (l - minLam) / minLam : 1;
    const g = (r2 - .55) * rel + n * .8 * (1 - rel); sum += g * a * w * k; w = clamp(r2 * 1.5, .15, 1) * rel + (1 - rel);
    const t = x * .8 - y * .6; y = (x * .6 + y * .8) * 2.03 + 3.1; x = t * 2.03 + 1.7; a *= .5; l /= 2.03;
  }
  return sum;
}
async function build(m) {
  const { z, x, y } = m, k = 2 ** z, q = m.grid || H; await S.ensure(z, x, y);
  const f = await sampler(z, x, y);
  const cz = Math.min(z, S.text ? 13 : 8), cs = z - cz, cf = S.find('v', cz, x >> cs, y >> cs), cv = cf ? await S.covTile(cf[0], cf[1], cf[2]) : null;
  const lat0 = latOf((y + .5) / k), lon0 = lonOf((x + .5) / k), cosl = Math.cos(lat0 * D2R), size = C / k * cosl, step = size / H, W = H + 3;
  const g = new Float32Array(W * W), wat = new Float32Array(W * W), tv = [0, 0, 0, 0];
  const cov = (u, v) => { // bilinear land cover
    if (!cv) { tv[0] = tv[1] = tv[3] = 0; tv[2] = 1; return tv; }
    const s = 2 ** cf[0] * 256; let X = u * s - cf[1] * 256 + .5, Y = v * s - cf[2] * 256 + .5; X = clamp(X, 0, 256.99); Y = clamp(Y, 0, 256.99);
    const a = X | 0, b = Y | 0, fx = X - a, fy = Y - b, o = (b * 258 + a) * 4, D = cv.rgba;
    for (let i = 0; i < 4; i++) tv[i] = ((D[o + i] * (1 - fx) + D[o + 4 + i] * fx) * (1 - fy) + (D[o + 1032 + i] * (1 - fx) + D[o + 1036 + i] * fx) * fy) / 255; return tv;
  };
  const deep = cf && cf[0] >= 11, near = AP.filter(a => Math.abs(a.u - (x + .5) / k) < .5 / k + a.ru && Math.abs(a.v - (y + .5) / k) < .5 / k + a.ru);
  const res = f.res * cosl, lam = Math.max(60, res * 2.2), du = 1 / k / H, eps = f.res / C;
  for (const a of near) if (a.alt == null) { // pad altitude: published elevation, else terrain at the field
    a.alt = a.e != null ? a.e : f(a.u, a.v);
  }
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const u = x / k + (i - 1) * du, v = y / k + (j - 1) * du; let h = f.any ? f(u, v) : 0; const c = cov(u, v);
    const w = deep ? smooth(.40, .60, c[2] + noise2(u * C / 70, v * C / 70) * .05) : smooth(.35, .62, c[2] + noise2(u * C / 900, v * C / 900) * .12 + noise2(u * C / 260, v * C / 260) * .06); wat[j * W + i] = w;
    if (f.any && w < 1 && step < lam) {
      const a = f(u + eps, v), b = f(u - eps, v), d = f(u, v + eps), e = f(u, v - eps), sl = (Math.abs(a - b) + Math.abs(d - e)) * .5, cu = Math.abs(a + b + d + e - 4 * h);
      const rough = Math.min(sl * .55 + cu * .8, res * .5), rel = smooth(res * .015, res * .1, rough);
      let amp = (rough * (res < 90 ? .16 : .55) + Math.min(1.2, res * .004)) * (1 - w); if (amp > .05) h += detail(u * C, v * C, lam, step * 2, rel) * amp;
    }
    if (w > 0 && h < 3) h = h * (1 - w) + Math.min(h, 0) * w;
    // the laid-out centre of New Delhi: levelled streets and lawns, free of the bumps the elevation data takes from roofs and trees
    if (step < 60) { const e = (u - DEL[0]) * DEL[2], n = (DEL[1] - v) * DEL[2], q = Math.max(Math.abs(e - 2000) / 3300, Math.abs(n - 700) / 2700); if (q < 1) { const t = 1 - smooth(.8, 1, q); let s = 0, W0 = 0; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const g = Math.exp(-(a * a + b * b) / 4.5); s += g * f(u + a * 62 / DEL[2], v + b * 62 / DEL[2]); W0 += g; } h += (s / W0 - h) * t; } }
    for (const a of near) { // grade airfields flat
      const px = (u - a.u) * C * a.cos, py = (v - a.v) * C * a.cos; let best = 1e9;
      if (a.disc) { // a whole modelled town stands here: the land steps down under it, and the sea comes to its beach
        const D = a.disc, ex = px - D.o[0], ey = py - D.o[1], X = ex * D.n[0] + ey * D.n[1], Z = ex * D.e[0] + ey * D.e[1], q = Math.hypot(Math.max(Math.abs(X) - D.box, 0), Math.max(Math.abs(Z) - D.box, 0)); if (q > 1500) continue;
        const t = 1 - smooth(D.rim + 10, 1400, q), ci = clamp((X + 6000) / 50, 0, D.c.length - 1.001), k0 = ci | 0, cz = D.c[k0] + (D.c[k0 + 1] - D.c[k0]) * (ci - k0), sea = smooth(-12, -40, Z - cz), land = a.alt + (X * X + Z * Z) / (2 * R) - .9 - 7 * (1 - smooth(D.rim - 340, D.rim, q));
        h += (land * (1 - sea) - 3 * sea - h) * t; wat[j * W + i] = wat[j * W + i] * (1 - t) + sea * t; continue; }
      for (const r of a.runs) { const L = clamp(((px - r[0]) * r[2] + (py - r[1]) * r[3]) / r[4], 0, 1), qx = px - r[0] - r[2] * L, qy = py - r[1] - r[3] * L; best = Math.min(best, qx * qx + qy * qy); }
      best = Math.sqrt(best); if (best < 2600) { const t = 1 - smooth(a.flat, a.flat + a.fade, best); if (t > 0) { h += (a.alt - .4 - h) * t; if (t > .9) wat[j * W + i] = 0; } }
    }
    g[j * W + i] = h;
  }
  // geometry, positions relative to the chunk centre in ECEF axes
  const cen = (() => { const a = lat0 * D2R, o = lon0 * D2R, h = g[(H / 2 + 1) * W + H / 2 + 1], r = R + h; return [Math.cos(a) * Math.cos(o) * r, Math.cos(a) * Math.sin(o) * r, Math.sin(a) * r]; })();
  const nv = (N + 1) * (N + 1) + 4 * (N + 1), pos = new Float32Array(nv * 3), ht = new Float32Array((N + 1) * (N + 1)); let mn = 1e9, mx = -1e9, rad = 0;
  const sl = [], cl = [], so = [], co = []; for (let i = 0; i <= N; i++) { const a = latOf((y + i / N) / k) * D2R, o = lonOf((x + i / N) / k) * D2R; sl.push(Math.sin(a)); cl.push(Math.cos(a)); so.push(Math.sin(o)); co.push(Math.cos(o)); }
  const put = (p, i, j, h) => { const r = R + h; pos[p] = cl[j] * co[i] * r - cen[0]; pos[p + 1] = cl[j] * so[i] * r - cen[1]; pos[p + 2] = sl[j] * r - cen[2]; };
  for (let j = 0, p = 0; j <= N; j++) for (let i = 0; i <= N; i++, p += 3) { const h = g[(j * 2 + 1) * W + i * 2 + 1]; ht[p / 3] = h; if (h < mn) mn = h; if (h > mx) mx = h; put(p, i, j, h); rad = Math.max(rad, Math.hypot(pos[p], pos[p + 1], pos[p + 2])); }
  const sk = Math.min(size * .03 + 30, 9000); let p = (N + 1) * (N + 1) * 3;
  for (let e = 0; e < 4; e++) for (let t = 0; t <= N; t++, p += 3) { const i = e < 2 ? t : e === 2 ? 0 : N, j = e === 0 ? 0 : e === 1 ? N : t; put(p, i, j, ht[j * (N + 1) + i] - sk); }
  // normal map (tangent = east/north) + water mask + ambient occlusion from local curvature
  const nm = new Uint8Array((H + 1) * (H + 1) * 4), M = H + 1;
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const o = (j + 1) * W + i + 1, dx = (g[o + 1] - g[o - 1]) / (2 * step), dy = (g[o - W] - g[o + W]) / (2 * step), l = 1 / Math.sqrt(1 + dx * dx + dy * dy);
    const lap = (g[o + 1] + g[o - 1] + g[o + W] + g[o - W] - 4 * g[o]) / step, n = (j * M + i) * 4;
    nm[n] = 127.5 - dx * l * 127.5; nm[n + 1] = 127.5 - dy * l * 127.5; nm[n + 2] = wat[o] * 255; nm[n + 3] = clamp(200 - lap * 240, 60, 255);
  }
  const out = { id: m.id, z, x, y, cen, pos, ht, nm, mn, mx, rad: rad + sk, size, demz: f.z, sea: !f.any, col: null, cv: cf ? cf.slice(0, 3) : null };
  const c2 = S.find('c', cz, x >> cs, y >> cs); out.ct = c2 ? c2.slice(0, 3) : null;
  // low-resolution land cover grid for the object scatterer
  if (z >= 12) { const G = 33, o = new Uint8Array(G * G * 4); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const c = cov((x + i / 32) / k, (y + j / 32) / k); for (let t = 0; t < 4; t++) o[(j * G + i) * 4 + t] = c[t] * 255; o[(j * G + i) * 4 + 2] = Math.max(o[(j * G + i) * 4 + 2], wat[(j * 4 + 1) * W + i * 4 + 1] * 255); } out.lc = o; }
  return out;
}
const texs = new Map();
async function texTile(kind, z, x, y) {
  await S.ensure(z, x, y);
  if (kind === 'c') { const b = S.idx.c.get(z * 1e12 + x * 1e6 + y); return b ? { blob: b.slice().buffer } : {}; }
  const c = await S.covTile(z, x, y); return c ? { rgba: c.rgba.slice(), ntl: c.ntl.slice() } : {};
}
self.onmessage = async ({ data: m }) => {
  try {
    if (m.t === 'init') {
      S = new Store(m.base); await S.init();
      AP = m.ap.map(a => { const u = mercX(a.p[1]), v = mercY(a.p[0]), cos = Math.cos(a.p[0] * D2R), runs = [...a.r, ...(a.xr || [])].map(r => { const x0 = (mercX(r[3]) - u) * C * cos, y0 = (mercY(r[2]) - v) * C * cos, dx = (mercX(r[5]) - u) * C * cos - x0, dy = (mercY(r[4]) - v) * C * cos - y0; return [x0, y0, dx, dy, dx * dx + dy * dy]; });
        return { u, v, cos, e: a.e, runs, disc: a.disc, flat: a.flat || (a.b ? 1050 : 600), fade: a.fade || 1500, ru: 7000 / (C * cos) }; });
      postMessage({ t: 'ready', bounds: S.bounds }); if (m.live !== false) postMessage({ t: 'live', on: await S.probeLive() });
    } else if (m.t === 'chunk') { const r = await build(m); r.t = 'chunk'; postMessage(r, [r.pos.buffer, r.ht.buffer, r.nm.buffer]); }
    else if (m.t === 'tex') { const r = await texTile(m.k, m.z, m.x, m.y); r.t = 'tex'; r.id = m.id; r.k = m.k; postMessage(r); }
  } catch (e) { postMessage({ t: 'err', id: m.id, k: m.k, was: m.t, e: String(e && e.stack || e) }); }
};
