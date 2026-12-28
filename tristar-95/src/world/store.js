import { text as grab } from '../pack.js';
// Tile store: reads the packed 1995-era world (elevation, colour, land cover) and, where the host allows it,
// streams full-resolution SRTM elevation from the public AWS terrain tiles.
async function inflate(buf) {
  const s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
// 8x8 DCT codec: coefficient planes in zig-zag order, flat quantiser (see tools/pack.py)
const ZZ = [...Array(64).keys()].sort((a, b) => { const s = (a >> 3) + (a & 7), t = (b >> 3) + (b & 7); return s - t || (s & 1 ? (a >> 3) - (b >> 3) : (a & 7) - (b & 7)); });
const COS = new Float32Array(64); for (let x = 0; x < 8; x++) for (let u = 0; u < 8; u++) COS[x * 8 + u] = Math.cos((2 * x + 1) * u * Math.PI / 16) * (u ? .5 : Math.SQRT1_2 * .5);
function idct(d, off, E, eoff, n, q) { // n: side in pixels -> Float32 n*n
  const m = n >> 3, M = m * m, K = new Float32Array(M * 64), dc = new Int32Array(M); let e = eoff;
  for (let k = 0; k < 64; k++) { const z = ZZ[k], T = k ? q * (1 + .1 * ((z >> 3) + (z & 7))) : q * .5; let o = off + k * M; for (let i = 0; i < M; i++, o++) { let v = d[o]; if (v === 0 && k) continue; if (v === 255) v = E.getUint32(e++ * 4, true); let r = v & 1 ? -(v + 1) / 2 : v / 2; if (!k) { r += i % m ? dc[i - 1] : i ? dc[i - m] : 0; dc[i] = r; } K[i * 64 + z] = r * T; } }
  const out = new Float32Array(n * n), t = new Float32Array(64);
  for (let i = 0; i < M; i++) { const b = i * 64; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { let s = 0; for (let u = 0; u < 8; u++) s += K[b + y * 8 + u] * COS[x * 8 + u]; t[y * 8 + x] = s; } const ox = (i % m) * 8, oy = (i / m | 0) * 8; for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) { let s = 0; for (let u = 0; u < 8; u++) s += t[u * 8 + x] * COS[y * 8 + u]; out[(oy + y) * n + ox + x] = s; } }
  idct.e = e; return out;
}
export async function decodeDem(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, 12), mn = dv.getInt16(0, true), mx = dv.getInt16(2, true), q = dv.getFloat32(4, true), d = await inflate(buf.subarray(12)), N = 65536; const E = new DataView(d.slice(N).buffer), o = idct(d, 0, E, 0, 256, q);
  for (let i = 0; i < N; i++) { const v = o[i] + mn; o[i] = v < mn ? mn : v; } if (mn >= 0 && mn < 2) for (let i = 0; i < N; i++) if (o[i] < q * .6) o[i] = Math.max(0, o[i] - q * .3) * 1.6; o.min = mn; o.max = mx; return o;
}
export async function decodeCov(buf) { // 5 planes of 264x264 (4 px gutter) -> 258x258 rgba: tree crop water built, + 1995 night lights
  const dv = new DataView(buf.buffer, buf.byteOffset, 20), d = await inflate(buf.subarray(20)), n = 264, P = n * n, E = new DataView(d.slice(P * 5).buffer), m = 258, rgba = new Uint8Array(m * m * 4), ntl = new Uint8Array(m * m), Q = [125, 125, 72, 84, 64]; let e = 0;
  for (let k = 0; k < 5; k++) { const o = idct(d, k * P, E, e, n, Q[k]); e += dv.getUint32(k * 4, true); for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { let v = o[(y + 3) * n + x + 3]; v = v < 9 ? 0 : v > 246 ? 255 : v; const i = y * m + x; if (k < 4) rgba[i * 4 + k] = v; else ntl[i] = v; } }
  return { rgba, ntl };
}
async function decodePng(buf) { // 8-bit RGB(A) terrarium PNG -> Float32 metres, no canvas involved
  const dv = new DataView(buf); let p = 8, w = 0, h = 0, ch = 3; const id = [];
  while (p < buf.byteLength) {
    const l = dv.getUint32(p), t = dv.getUint32(p + 4);
    if (t === 0x49484452) { w = dv.getUint32(p + 8); h = dv.getUint32(p + 12); ch = dv.getUint8(p + 17) === 6 ? 4 : 3; }
    else if (t === 0x49444154) id.push(new Uint8Array(buf, p + 8, l)); else if (t === 0x49454e44) break;
    p += 12 + l;
  }
  const d = new Uint8Array(await new Response(new Blob(id).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  const s = w * ch, o = new Uint8Array(s * h), out = new Float32Array(w * h);
  for (let y = 0, q = 0; y < h; y++) {
    const f = d[q++], r = y * s;
    for (let i = 0; i < s; i++) {
      const a = i >= ch ? o[r + i - ch] : 0, b = y ? o[r + i - s] : 0, c = i >= ch && y ? o[r + i - s - ch] : 0; let v = d[q++];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      o[r + i] = v;
    }
    for (let x = 0; x < w; x++) { const i = r + x * ch; out[y * w + x] = o[i] * 256 + o[i + 1] + o[i + 2] / 256 - 32768; }
  }
  return out;
}
const key = (z, x, y) => z * 1e12 + x * 1e6 + y;
const unb64 = s => { const b = atob(s), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; };
export class Store {
  constructor(base) { this.base = base; this.packs = new Map(); this.idx = { d: new Map(), c: new Map(), v: new Map() }; this.dem = new Map(); this.cov = new Map(); this.live = false; this.tick = 0; }
  async init() {
    const j = await grab(this.base + 'index.json', 20000); this.have = new Set((j.p || []).map(a => key(6, a[0], a[1]))); this.haveH = new Set((j.h || []).map(a => key(7, a[0], a[1]))); this.bounds = j;
    this.text = !!j.k; this.maxD = this.text ? 12 : 10; this.haveI = new Set((j.i || []).map(a => key(7, a[0], a[1]))); this.haveK = new Set((j.k || []).map(a => key(10, a[0], a[1]))); // text packs: base64 in a JSON string, for hosts that serve no .bin files
    if (!await this.pack(this.text ? 'base' : 'base.bin')) throw new Error('the land data did not arrive');
  }
  async pack(name) {
    let p = this.packs.get(name); if (p) { return p; }
    p = (async () => {
      let r, s; if (this.text) { try { s = name === 'base' ? (await Promise.all([0, 1, 2].map(i => grab(this.base + `base${i}.pack.json`, 20000)))).join('') : await grab(this.base + name, 20000); } catch { this.packs.delete(name); return null; } } else for (let k = 0; k < 3; k++) { try { r = await fetch(this.base + name); if (r.ok) break; } catch (e) { await new Promise(f => setTimeout(f, 400 << k)); } }
      if (!this.text && (!r || !r.ok)) return null;
      const b = this.text ? unb64(s) : new Uint8Array(await r.arrayBuffer()), n = new DataView(b.buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n)));
      for (const k of 'dcv') for (const t of h[k] || []) this.idx[k].set(key(t[0], t[1], t[2]), b.subarray(4 + n + t[3], 4 + n + t[3] + t[4]));
      return true;
    })(); this.packs.set(name, p); return p;
  }
  async ensure(z, x, y) { // make sure the packs that could contain tile z/x/y are indexed
    if (z < 6) return; const s = z - 6, a = x >> s, b = y >> s, w = [];
    if (this.have.has(key(6, a, b))) w.push(this.pack(this.text ? `p/${a}_${b}.pack.json` : `p/${a}_${b}.bin`));
    if (this.text && z >= 8) { const t = z - 7, c = x >> t, d = y >> t; if (this.haveI.has(key(7, c, d))) w.push(this.pack(`i/${c}_${d}.pack.json`)); if (z >= 11) { const e = x >> (z - 10), f = y >> (z - 10); if (this.haveK.has(key(10, e, f))) w.push(this.pack(`k/${e}_${f}.pack.json`)); } }
    if (z >= 9 && !this.text) { const t = z - 7, c = x >> t, d = y >> t; if (this.haveH.has(key(7, c, d))) w.push(this.pack(`h/${c}_${d}.bin`)); }
    if (w.length) await Promise.all(w);
  }
  /** best available blob at or above zoom z -> [z', x', y', blob] */
  find(kind, z, x, y) { while (z >= 3) { const b = this.idx[kind].get(key(z, x, y)); if (b) return [z, x, y, b]; z--; x >>= 1; y >>= 1; } return null; }
  trim(m, n) { if (m.size > n) { const a = [...m.entries()].sort((p, q) => p[1].t - q[1].t); for (let i = 0; i < a.length - n * .8; i++) m.delete(a[i][0]); } }
  covTile(z, x, y) { const k = key(z, x, y); let e = this.cov.get(k); if (!e) { const b = this.idx.v.get(k); if (!b) return null; e = { p: decodeCov(b) }; this.cov.set(k, e); this.trim(this.cov, 160); } e.t = ++this.tick; return e.p; }
  /** elevation tile at zoom<=want, resolves {z,x,y,data}|null (null = open sea) */
  async demTile(want, x, y) {
    let z = want;
    if (this.live && z > 7 && z <= 12) { const t = await this.liveTile(z, x, y); if (t) return { z, x, y, data: t }; }
    await this.ensure(z, x, y);
    const f = this.find('d', z, x, y); if (!f) return null;
    const k = key(f[0], f[1], f[2]); let e = this.dem.get(k); if (!e) { e = { p: decodeDem(f[3]) }; this.dem.set(k, e); this.trim(this.dem, 220); } e.t = ++this.tick;
    return { z: f[0], x: f[1], y: f[2], data: await e.p };
  }
  async liveTile(z, x, y) {
    const k = -key(z, x, y); let e = this.dem.get(k);
    if (!e) {
      e = { p: (async () => {
        await this.ensure(z, x, y); const c = this.find('v', Math.min(z, 8), x >> Math.max(0, z - 8), y >> Math.max(0, z - 8)); if (!c) return null;
        try {
          const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`); if (!r.ok) return null;
          const d = await decodePng(await r.arrayBuffer()), cv = await this.covTile(c[0], c[1], c[2]), s = 2 ** (z - c[0]), lon = x / 2 ** z * 360 - 180;
          for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { // sea level clamp, same rule as the packed tiles
            const n = j * 256 + i; if (d[n] < 0) { const u = Math.min(257, ((x * 256 + i) / s - c[1] * 256 | 0) + 1), v = Math.min(257, ((y * 256 + j) / s - c[2] * 256 | 0) + 1), w = cv.rgba[(v * 258 + u) * 4 + 2]; if (lon > 46 && lon < 55.4 && d[n] < -20) d[n] = Math.max(d[n], -28); else if (w > 100 || d[n] < -160) d[n] = 0; }
          }
          return d;
        } catch (_) { this.liveFail = (this.liveFail || 0) + 1; if (this.liveFail > 6) this.live = false; return null; }
      })() }; this.dem.set(k, e); this.trim(this.dem, 220);
    }
    e.t = ++this.tick; return e.p;
  }
  async probeLive() { try { const r = await fetch('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/9/365/210.png'); this.live = r.ok; } catch (_) { this.live = false; } return this.live; }
}
export { key };
