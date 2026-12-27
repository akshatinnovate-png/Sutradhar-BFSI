// Hundreds of small moving parts (bin buckets, blinds, oven doors, drawers, cabin doors) live in a few merged meshes. Every vertex carries the id of its
// part, what kind of motion it makes and about which pivot; the current position of each part sits in a one-row float texture read by the vertex shader.
import * as T from '../../lib/three.module.min.js';
import { Buf } from './mesh.js';
export const HX = 0, SY = 1, HY = 2, SX = 3, HZ = 4, PLUG = 5;
export class Movers {
  constructor(n = 512) { this.n = n; this.v = new Float32Array(n); this.goal = new Float32Array(n); this.rate = new Float32Array(n).fill(3); this.c = 0; this.tex = new T.DataTexture(this.v, n, 1, T.RedFormat, T.FloatType); this.tex.needsUpdate = true; this.bufs = {}; this.live = new Set(); }
  /** reserve a part; w is the travel (rad or m) at value 1, or a function of the vertex for parts that stretch */
  part(kind, pivot, w, { rate = 3, v = 0 } = {}) { const id = this.c++; if (id >= this.n) throw new Error('movers full'); this.v[id] = this.goal[id] = v; this.rate[id] = rate; return { id, kind, pivot, w }; }
  buf(k, p) { const B = this.bufs[k] ||= []; let e = B.find(q => q.p === p); if (!e) B.push(e = { p, b: new Buf() }); return e.b; }
  set(id, v) { this.goal[id] = v; this.live.add(id); }
  get(id) { return this.goal[id]; }
  update(dt) { if (!this.live.size) return false; for (const i of this.live) { const d = this.goal[i] - this.v[i], m = this.rate[i] * dt; if (Math.abs(d) <= m) { this.v[i] = this.goal[i]; this.live.delete(i); } else this.v[i] += Math.sign(d) * Math.max(m * .25, Math.min(m, Math.abs(d) * 6 * dt + m * .2)); } this.tex.needsUpdate = true; return true; }
  geos() { const o = {}; for (const k in this.bufs) { const G = this.bufs[k].map(e => [e.p, e.b.geo()]), n = G.reduce((s, g) => s + g[1].attributes.position.count, 0), g = new T.BufferGeometry(), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), M = new Float32Array(n * 3), V = new Float32Array(n * 3); let i = 0; for (const [p, q] of G) { const a = q.attributes, c = a.position.count; P.set(a.position.array, i * 3); N.set(a.normal.array, i * 3); U.set(a.uv.array, i * 2); for (let j = 0; j < c; j++) { M.set([p.id, p.kind, typeof p.w === 'function' ? p.w(P[(i + j) * 3], P[(i + j) * 3 + 1], P[(i + j) * 3 + 2]) : p.w], (i + j) * 3); V.set(p.pivot, (i + j) * 3); } i += c; } for (const [m, a, s] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['aMv', M, 3], ['aPv', V, 3]]) g.setAttribute(m, new T.BufferAttribute(a, s)); o[k] = g; } return o; }
  glsl(s) {
    s.uniforms.uMv = { value: this.tex }; const f = `attribute vec3 aMv, aPv; uniform sampler2D uMv;
vec3 mvR(vec3 p,float a){ float c=cos(a),s=sin(a); if(aMv.y<.5) return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z); if(aMv.y<2.5) return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z); return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z); }`;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + f).replace('#include <begin_vertex>', `#include <begin_vertex>
{ float v=texelFetch(uMv,ivec2(int(aMv.x+.5),0),0).r*aMv.z; if(aMv.y>.5&&aMv.y<1.5) transformed.y+=v; else if(aMv.y>2.5&&aMv.y<3.5) transformed.x+=v; else if(aMv.y>4.5){ transformed.y=min(transformed.y+v,aPv.y+aPv.z-.10); float u=(transformed.y-aPv.y)/aPv.z; transformed.z=sign(transformed.z)*min(abs(transformed.z),max(.02,aPv.x*sqrt(max(0.,1.-u*u))-.06)); } else transformed=aPv+mvR(transformed-aPv,v); }`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
{ float v=texelFetch(uMv,ivec2(int(aMv.x+.5),0),0).r*aMv.z; if(aMv.y<.5||(aMv.y>1.5&&aMv.y<2.5)||(aMv.y>3.5&&aMv.y<4.5)) objectNormal=mvR(objectNormal,v); }`); return s;
  }
  /** wraps a finished material (after probe patching) so its vertices follow their part */
  patch(m) { const o = m.onBeforeCompile, k = m.customProgramCacheKey?.() || ''; m.onBeforeCompile = (s, r) => { o?.call(m, s, r); this.glsl(s); }; m.customProgramCacheKey = () => k + 'mv'; return m; }
  depth(side) { const d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side }); d.onBeforeCompile = s => this.glsl(s); return d; }
}
