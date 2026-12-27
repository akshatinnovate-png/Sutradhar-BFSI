// Interior light. A coarse 3-D grid of probes stores how much daylight reaches every point through the actual window openings, how much
// arrives second-hand off the lining, and how boxed-in the point is; the result is shipped as data and read by every flight-deck material.
import * as T from '../../lib/three.module.min.js';
export const DIM = [52, 40, 60], ORG = [-2.32, -1.32, -2.25], EXT = [3.95, 2.92, 4.5];
const N = DIM[0] * DIM[1] * DIM[2], tx = d => { const t = new T.Data3DTexture(d, ...DIM); t.format = T.RGBAFormat; t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
export class Probes {
  constructor(url) {
    const a = new Uint8Array(N * 4), b = new Uint8Array(N * 4); for (let i = 0; i < N; i++) { a.set([128, 140, 128, 60], i * 4); b.set([255, 90, 0, 0], i * 4); }
    this.u = { pA: { value: tx(a) }, pB: { value: tx(b) }, pSky: { value: new T.Color(1, 1, 1) }, pGnd: { value: new T.Color(.5, .5, .5) }, pBnc: { value: new T.Color(.6, .6, .6) }, pMin: { value: new T.Color(0, 0, 0) } };
    if (url) this.ready = fetch(url).then(r => r.ok ? r.arrayBuffer() : null).then(b => b && b.byteLength === N * 8 && this.set(new Uint8Array(b))).catch(() => { });
  }
  set(d) { this.u.pA.value.dispose(); this.u.pB.value.dispose(); this.u.pA.value = tx(d.slice(0, N * 4)); this.u.pB.value = tx(d.slice(N * 4)); }
  /** adds probe lighting and hand-, boot- and dust-wear to a standard material. wear: 0 none .. 1 heavy */
  patch(m, wear = .5, gl = 1) {
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCk, vCn;').replace('#include <project_vertex>', '#include <project_vertex>\nvCk=(modelMatrix*vec4(transformed,1.)).xyz; vCn=mat3(modelMatrix)*objectNormal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vCk, vCn; uniform sampler3D pA, pB; uniform vec3 pSky, pGnd, pBnc, pMin;
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 pq(vec3 p){return (p-vec3(${ORG.map(v => v.toFixed(3))}))/vec3(${EXT.map(v => v.toFixed(3))});}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
{ float W=${wear.toFixed(2)}; if(W>0.){ float a=n3(vCk*7.)*.6+n3(vCk*23.)*.4, b=n3(vCk*31.)*.5+n3(vCk*vec3(90.,140.,60.))*.3+n3(vCk*410.)*.2, nr=texture(pB,pq(vCk+normalize(vCn)*.05)).r;
 diffuseColor.rgb*=1.+(a-.5)*.13*W; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.55,.45),(1.-nr)*.30*W*smoothstep(.2,.8,a));
 float low=smoothstep(-.80,-1.22,vCk.y), sc=smoothstep(.60,.85,n3(vCk*vec3(38.,160.,120.))*.6+n3(vCk*vec3(210.,60.,33.))*.4)*low; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.18,.15),(sc*.22+low*.10*a)*W);
 float du=smoothstep(.6,1.,normalize(vCn).y)*smoothstep(.35,.75,b); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.33,.28),du*.035*W);
 roughnessFactor=clamp(roughnessFactor+(b-.5)*.34*W+du*.12*W-(1.-a)*.10*W,.08,1.); } }`)
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
{ vec3 wn=inverseTransformDirection(normal,viewMatrix), gn=normalize(vCn)*(gl_FrontFacing?1.:-1.); vec3 q=pq(vCk+gn*.07); vec4 A=texture(pA,q), C=texture(pB,q); vec3 L=A.rgb*2.-1.004; float f=A.a;
 float w=max(0.,f+2.*dot(L,wn)); vec3 wc=mix(pGnd,pSky,clamp(.5+1.1*L.y/(f+.02),0.,1.)); float ao=mix(.30,1.,C.r); vec3 irr=wc*w+pBnc*C.g*(.8+.2*wn.y)+pMin*ao;
 reflectedLight.indirectDiffuse=irr*material.diffuseColor*ao; vec3 rd=inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix); float so=clamp((f+2.6*dot(L,rd))*2.1,0.,1.);
 reflectedLight.indirectSpecular*=so*so*(3.-2.*so)*ao*${gl.toFixed(2)}+.03;
#ifdef USE_CLEARCOAT
 clearcoatSpecularIndirect*=so*ao+.02;
#endif
}`);
    }; m.customProgramCacheKey = () => 'ckp' + wear + '/' + gl; return m;
  }
}
/** offline bake (development only): voxelise the flight deck, trace rays, two bounces */
export function bake(root, skip, inside = () => true) {
  const c = .024, G = EXT.map(e => Math.ceil(e / c)), occ = new Uint8Array(G[0] * G[1] * G[2]), ix = (x, y, z) => x + G[0] * (y + G[1] * z), v = [new T.Vector3(), new T.Vector3(), new T.Vector3()]; root.updateMatrixWorld(true);
  root.traverse(o => { if (!o.isMesh || skip(o.material)) return; const p = o.geometry.attributes.position, uv = o.geometry.attributes.uv, M = o.material.alphaTest > 0 && o.material.map ? o.material.map.image : null, md = M && M.getContext('2d').getImageData(0, 0, M.width, M.height).data; for (let i = 0; i < p.count; i += 3) { for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(p, i + k).applyMatrix4(o.matrixWorld); const n = Math.max(1, Math.ceil(Math.max(v[0].distanceTo(v[1]), v[0].distanceTo(v[2]), v[1].distanceTo(v[2])) / (c * .6))); for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) { const s = a / n, t = b / n, r = 1 - s - t; if (md) { const U = uv.getX(i) * r + uv.getX(i + 1) * s + uv.getX(i + 2) * t, V = 1 - (uv.getY(i) * r + uv.getY(i + 1) * s + uv.getY(i + 2) * t), px = Math.min(M.width - 1, U * M.width | 0), py = Math.min(M.height - 1, V * M.height | 0); if (md[(py * M.width + px) * 4 + 3] < 128) continue; } const g = [0, 1, 2].map(k => Math.floor((v[0].getComponent(k) * r + v[1].getComponent(k) * s + v[2].getComponent(k) * t - ORG[k]) / c)); if (g.every((q, k) => q >= 0 && q < G[k])) occ[ix(...g)] = 1; } } });
  const R = 112, D = Array.from({ length: R }, (_, i) => { const y = 1 - 2 * (i + .5) / R, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [r * Math.cos(a), y, r * Math.sin(a)]; }), hit = new Int32Array(N * R), dist = new Float32Array(N), pi = (x, y, z) => x + DIM[0] * (y + DIM[1] * z), solid = new Uint8Array(N), L0 = new Float32Array(N), L1 = new Float32Array(N * 3), B = new Float32Array(N);
  for (let z = 0; z < DIM[2]; z++) for (let y = 0; y < DIM[1]; y++) for (let x = 0; x < DIM[0]; x++) { const P = pi(x, y, z), o = [x, y, z].map((q, k) => (q + .5) / DIM[k] * EXT[k] / c); if (occ[ix(...o.map(Math.floor))] || o[0] * c + ORG[0] < -2.2 || !inside(...o.map((q, k) => q * c + ORG[k]))) solid[P] = 1; let near = 0; for (let r = 0; r < R; r++) { const d = D[r]; let t = 1, h = -1; for (; ; t += .8) { const a = o[0] + d[0] * t | 0, b = o[1] + d[1] * t | 0, e = o[2] + d[2] * t | 0; if (o[0] + d[0] * t < (-2.215 - ORG[0]) / c) { h = -2; break; } if ( o[1] + d[1] * t < 0 || o[2] + d[2] * t < 0 || a >= G[0] || b >= G[1] || e >= G[2]) break; if (occ[ix(a, b, e)]) { const tt = Math.max(0, t - 2.6), g = [0, 1, 2].map(k => Math.min(DIM[k] - 1, Math.max(0, (o[k] + d[k] * tt) * c / EXT[k] * DIM[k] | 0))); h = pi(...g); break; } } hit[P * R + r] = h; if (h === -2) near += Math.min(1, t * c / .42); else if (h < 0) { L0[P] += 1 / R; for (let k = 0; k < 3; k++) L1[P * 3 + k] += d[k] / R; near += 1; } else near += Math.min(1, t * c / .42); } dist[P] = near / R; }
  let src = L0.slice(); for (let it = 0; it < 4; it++) { const nx = new Float32Array(N); for (let P = 0; P < N; P++) { let s = 0; for (let r = 0; r < R; r++) { const h = hit[P * R + r]; if (h >= 0) s += src[h]; } nx[P] = s / R * .52; B[P] += nx[P]; } src = nx; }
  for (let it = 0; it < 2; it++) { const F = [[L0, 1], [B, 1], [dist, 1], [L1, 3]].map(([a, k]) => [a, a.slice(), k]); for (let z = 0; z < DIM[2]; z++) for (let y = 0; y < DIM[1]; y++) for (let x = 0; x < DIM[0]; x++) { const P = pi(x, y, z); if (solid[P]) continue; let n = 0; const q = [0, 0, 0, 0, 0, 0]; for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = x + i, Y = y + j, Z = z + k; if (X < 0 || Y < 0 || Z < 0 || X >= DIM[0] || Y >= DIM[1] || Z >= DIM[2]) continue; const Q = pi(X, Y, Z); if (solid[Q]) continue; const w = 1 / (1 + i * i + j * j + k * k); n += w; q[0] += w * F[0][1][Q]; q[1] += w * F[1][1][Q]; q[2] += w * F[2][1][Q]; for (let e = 0; e < 3; e++) q[3 + e] += w * F[3][1][Q * 3 + e]; } L0[P] = q[0] / n; B[P] = q[1] / n; dist[P] = q[2] / n; for (let e = 0; e < 3; e++) L1[P * 3 + e] = q[3 + e] / n; } }
  for (let it = 0; it < 5; it++) { const S = solid.slice(); for (let z = 0; z < DIM[2]; z++) for (let y = 0; y < DIM[1]; y++) for (let x = 0; x < DIM[0]; x++) { const P = pi(x, y, z); if (S[P] !== 1) continue; let n = 0, a = 0, b = 0, e = 0; const l = [0, 0, 0]; for (const [i, j, k] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const X = x + i, Y = y + j, Z = z + k; if (X < 0 || Y < 0 || Z < 0 || X >= DIM[0] || Y >= DIM[1] || Z >= DIM[2]) continue; const Q = pi(X, Y, Z); if (S[Q] === 1) continue; n++; a += L0[Q]; b += B[Q]; e += dist[Q]; for (let q = 0; q < 3; q++) l[q] += L1[Q * 3 + q]; } if (n) { L0[P] = a / n; B[P] = b / n; dist[P] = e / n; for (let q = 0; q < 3; q++) L1[P * 3 + q] = l[q] / n; solid[P] = 2; } } }
  const out = new Uint8Array(N * 8), cl = q => Math.max(0, Math.min(255, Math.round(q * 255))); for (let P = 0; P < N; P++) { out.set([cl(L1[P * 3] * .5 + .502), cl(L1[P * 3 + 1] * .5 + .502), cl(L1[P * 3 + 2] * .5 + .502), cl(L0[P])], P * 4); out.set([cl((dist[P] - .25) / .7), cl(B[P] * 2), 0, 255], N * 4 + P * 4); } return out;
}
