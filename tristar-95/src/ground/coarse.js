// A far-away copy of a detailed model: corners that fall in the same small box and face the same way become one, triangles that collapse are dropped.
import * as T from '../../lib/three.module.min.js';
export function coarse(g, cell = .5) {
  const P = g.attributes.position, N = g.attributes.normal, names = Object.keys(g.attributes), n = P.count, ix = g.index ? g.index.array : null, m = ix ? ix.length : n, map = new Map(), to = new Int32Array(n), keep = [], sg = v => v > .5 ? 2 : v < -.5 ? 0 : 1;
  for (let i = 0; i < n; i++) { const a = Math.round(P.getX(i) / cell) + 512, b = Math.round(P.getY(i) / cell) + 512, c = Math.round(P.getZ(i) / cell) + 512, d = N ? sg(N.getX(i)) * 9 + sg(N.getY(i)) * 3 + sg(N.getZ(i)) : 0, k = ((a * 1024 + b) * 1024 + c) * 27 + d; let j = map.get(k); if (j === undefined) { map.set(k, j = keep.length); keep.push(i); } to[i] = j; }
  const cl = i => (Math.round(P.getX(i) / cell) * 1009 + Math.round(P.getY(i) / cell)) * 1013 + Math.round(P.getZ(i) / cell), I = []; for (let t = 0; t < m; t += 3) { const a = ix ? ix[t] : t, b = ix ? ix[t + 1] : t + 1, c = ix ? ix[t + 2] : t + 2, x = cl(a), y = cl(b), z = cl(c); if (x === y || y === z || x === z) continue; I.push(to[a], to[b], to[c]); }
  const o = new T.BufferGeometry(); for (const k of names) { const A = g.attributes[k], z = A.itemSize, D = new A.array.constructor(keep.length * z); keep.forEach((s, j) => { for (let q = 0; q < z; q++) D[j * z + q] = A.array[s * z + q]; }); o.setAttribute(k, new T.BufferAttribute(D, z, A.normalized)); } o.setIndex(I); o.computeBoundingSphere(); return o;
}
