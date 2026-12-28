// Makes lighter versions of a mesh for the distance: every corner snaps to a small grid cell, so nothing moves by more than the cell,
// and the page only uses a version where a cell is smaller than a dot on the screen.
onmessage = ({ data: { id, at, n, ix, cells, only } }) => {
  const P = at.position.a, pn = at.position.s, nr = at.normal, cl = at.color, mt = at.aMat, uv = at.uv, tris = (ix ? ix.length : n) / 3, out = []; let last = tris; const send = [];
  const ns = nr ? (nr.a instanceof Float32Array ? 1 : nr.a instanceof Int8Array ? 127 : 32767) : 1;
  for (const s of cells) {
    const cell = new Map(), key = new Map(), rep = [], pos = [], idx = [], seen = new Set(), V = new Int32Array(n).fill(-1), k = 1 / s;
    const vert = i => { if (V[i] >= 0) return V[i]; const x = Math.floor(P[i * pn] * k) & 0xffff, y = Math.floor(P[i * pn + 1] * k) & 0xffff, z = Math.floor(P[i * pn + 2] * k) & 0xffff, c = (x * 65536 + y) * 65536 + z; let p = cell.get(c); if (p === undefined) { p = cell.size; cell.set(c, p); pos.push(i); }
      let q = 0; if (nr) for (let j = 0; j < 3; j++) q = q * 5 + Math.round(nr.a[i * nr.s + j] / ns * 2) + 2; if (cl) for (let j = 0; j < 3; j++) q = q * 12 + (cl.a[i * cl.s + j] / (cl.a instanceof Float32Array ? 1 : 255) * 11 | 0); if (mt) q = q * 4 + (mt.a[i * mt.s + 1] >> 7) * 2 + (mt.a[i * mt.s] >> 7); if (uv) q = q * 97 + ((Math.floor(uv.a[i * uv.s] * 24) * 31 + Math.floor(uv.a[i * uv.s + 1] * 24)) % 97 + 97) % 97;
      const h = p + ':' + q; let v = key.get(h); if (v === undefined) { v = rep.length; key.set(h, v); rep.push(i, p); v /= 1; } return V[i] = v / 2; };
    for (let t = 0; t < tris * 3; t += 3) { const a = vert(ix ? ix[t] : t), b = vert(ix ? ix[t + 1] : t + 1), c = vert(ix ? ix[t + 2] : t + 2), A = rep[a * 2 + 1], B = rep[b * 2 + 1], C = rep[c * 2 + 1]; if (A === B || B === C || A === C) continue; const lo = Math.min(a, b, c), r = lo === a ? [a, b, c] : lo === b ? [b, c, a] : [c, a, b], h = r[0] + ',' + r[1] + ',' + r[2]; if (seen.has(h)) continue; seen.add(h); idx.push(a, b, c); }
    const nt = idx.length / 3; if (nt > last * .72) continue; last = nt; if (only) { const I = new Uint32Array(idx.map(v => rep[v * 2])); send.push(I.buffer); out.push({ s, ix: I, tris: nt }); continue; } const m = rep.length / 2, A = {}; for (const q in at) { const { a, s: z } = at[q], o = new a.constructor(m * z), own = q === 'position' || q === 'skinIndex' || q === 'skinWeight'; for (let v = 0; v < m; v++) { const i = own ? pos[rep[v * 2 + 1]] : rep[v * 2]; for (let j = 0; j < z; j++) o[v * z + j] = a[i * z + j]; } A[q] = o; send.push(o.buffer); }
    const I = m > 65535 ? new Uint32Array(idx) : new Uint16Array(idx); send.push(I.buffer); out.push({ s, at: A, ix: I, tris: nt });
  }
  postMessage({ id, out }, send);
};
