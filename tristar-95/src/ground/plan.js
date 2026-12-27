// The town plan round the airfield, in the stand frame (X north towards the terminal, Z east, runway along Z at x = -245): coastline, creek, arterial roads,
// two suburban railway lines, and a painted mask that says what every patch of ground is, read both by the city builder and by the ground shader.
import * as T from '../../lib/three.module.min.js';
import { patch } from '../world/props.js';
import { X, local, world, strip } from './strip.js';
export const RWY = -245, HALF = 1650, HALFMAP = 4600, N = 2048;
const S = Math.sin, E = Math.exp;
/** z of the shoreline at x: sea to the west (-Z), with a bay where the creek comes out */
export const coast = x => -3350 + 160 * S(x / 1100 + 1) + 40 * S(x / 310) + 620 * E(-(((x + 1780) / 520) ** 2));
/** open curve through control points, resampled every `d` metres; keeps length and heading tables so that traffic can be placed with one lookup */
export class Path {
  constructor(P, { d = 10, w = 14, lanes = 2, kind = 0, closed = false } = {}) {
    const c = new T.CatmullRomCurve3(P.map(p => new T.Vector3(p[0], p[2] || 0, p[1])), closed, 'centripetal'), L = c.getLength(), n = Math.max(2, Math.round(L / d)); this.p = c.getSpacedPoints(n).map(v => [v.x, v.z, v.y]); this.len = L; this.d = L / n; this.w = w; this.lanes = lanes; this.kind = kind; this.n = n;
  }
  /** x, z, y, dx, dz at distance s with sideways offset o (to the right) */
  at(s, o = 0, out = []) { const u = Math.min(this.n - 1e-4, Math.max(0, s / this.d)), i = u | 0, f = u - i, a = this.p[i], b = this.p[i + 1]; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; out[0] = a[0] + (b[0] - a[0]) * f - dz * o; out[1] = a[1] + (b[1] - a[1]) * f + dx * o; out[2] = a[2] + (b[2] - a[2]) * f; out[3] = dx; out[4] = dz; out[5] = (b[2] - a[2]) / this.d; return out; }
}
const line = (a, b, f, k = 24) => Array.from({ length: k + 1 }, (_, i) => f(a + (b - a) * i / k));
const OVER = [-590, -1960]; // where the highway flies over the airport road
const hump = x => { const d = Math.abs(x - OVER[0] + 8); return d < 60 ? 7.4 : d < 260 ? 7.4 * (.5 + .5 * Math.cos((d - 60) / 200 * Math.PI)) : 0; };
export const ROADS = {
  highway: new Path(line(-4400, 4400, x => [x, -1960 + 60 * S((x + 590) / 900), hump(x)], 200), { w: 30, lanes: 3, kind: 1 }),
  airport: new Path(line(-3180, 4400, z => [-590 - 34 * S(z / 1100) ** 2, z], 60), { w: 26, lanes: 3, kind: 1 }),
  north: new Path(line(-2560, 4400, z => [262 + 46 * S(z / 1000), z], 60), { w: 20, lanes: 2, kind: 1 }),
  east: new Path(line(-4400, 4400, x => [x, 2480 + 90 * S(x / 1000)], 60), { w: 20, lanes: 2, kind: 1 }),
  marine: new Path(line(-4400, 4400, x => [x, coast(x) + 40], 160), { w: 22, lanes: 3, kind: 2 }),
  south: new Path(line(-2500, 4400, z => [-2250 + 130 * S(z / 900), z], 60), { w: 18, lanes: 2, kind: 1 }),
  mg: new Path(line(-1030, 1000, x => [x, -2925 + 6 * S(x / 260)], 40), { w: 18, lanes: 2, kind: 1 }),
  veer: new Path(line(-3150, -2690, z => [-46, z], 12), { w: 16, lanes: 2, kind: 1 }),
  dn: new Path(line(-3100, -2690, z => [336, z], 12), { w: 16, lanes: 2, kind: 1 }),
  cuffe: new Path(line(-3110, -2690, z => [706, z], 12), { w: 16, lanes: 2, kind: 1 }),
  link: new Path(line(-2560, 2480, z => [1480 + 70 * S(z / 800), z], 40), { w: 18, lanes: 2, kind: 1 })
};
// loops and slip roads of the interchange, all at grade
{ const [cx, cz] = OVER; let k = 0; for (const a of [-1, 1]) for (const b of [-1, 1]) { const R = 44, x0 = cx + a * (R + 26), z0 = cz + b * (R + 22); ROADS['loop' + k] = new Path(Array.from({ length: 20 }, (_, i) => { const t = i / 20 * 6.2832; return [x0 + Math.cos(t) * R, z0 + S(t) * R]; }), { w: 8, lanes: 1, kind: 3, closed: true, d: 5 }); ROADS['slip' + k++] = new Path([[cx + a * 200, cz + b * 16], [cx + a * 135, cz + b * 40], [cx + a * 92, cz + b * 92], [cx + a * 40, cz + b * 135], [cx + a * 14, cz + b * 200]], { w: 8, lanes: 1, kind: 3, d: 6 }); } }
export const RAIL = { west: new Path(line(-4400, 4400, x => [x, -2640 + 70 * S(x / 1500), 0], 80), { w: 24, kind: 9, d: 8 }), harbour: new Path(line(-2560, 4400, z => [-905 + 60 * S(z / 1400), z, 0], 80), { w: 14, kind: 8, d: 8 }) };
export const RIVER = new Path([[-1760, -2760], [-1560, -2280], [-1610, -1750], [-1360, -1120], [-1500, -300], [-1450, 560], [-1420, 1400], [-1130, 2300], [-1320, 3400], [-1220, 4500]], { d: 14, w: 74 });
export const PLACES = { stadium: [-1130, -520], temple: [-742, 340], mosque: [-1010, 1010], clock: [-1980, -1260], maidan: [-1160, -120, 190, 150], oval: [560, -760, 170, 120], shivaji: [-760, -2230, 200, 120], church: [640, 420], maidan2: [-330, -3040, 190, 150], apollo: [462, -3148, 60, 26], dairy: [420, 1500, 260, 170] };
/** airfield fence, clockwise */
const EDGE = (x, d) => { const s = (x - X.x - X.n[0] * d) / X.u[0]; return world(s, d); }, B4 = X.half; // the strip of 14-32 sticks out of the old rectangle at both corners
export const FENCE = [[-468, -1790], EDGE(-468, -B4), world(X.b + X.over, -B4), world(X.b + X.over, B4), EDGE(-468, B4), [-468, 1790], [-20, 1790], [-20, 470], [150, 470], [150, -520], [-20, -520], EDGE(-20, B4), world(X.a - X.over, B4), world(X.a - X.over, -B4), EDGE(-20, -B4), [-20, -1790]];
export const airside = (x, z, m = 0) => (x > -468 - m && x < -20 + m && Math.abs(z) < 1790 + m) || (x > -30 - m && x < 215 + m && z > -520 - m && z < 470 + m) || strip(x, z, m);
const ALSW = 34; export const lightLane = (x, z) => { if (Math.abs(x - RWY) < ALSW && Math.abs(z) < 2620) return true; const [s, d] = local(x, z); return Math.abs(d) < ALSW && s > X.a - 970 && s < X.b + 490; }; // approach lights need a clear lane
const ribbonPath = (g, p, w) => { g.lineWidth = w; g.beginPath(); p.p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); };
/** how high anything may stand under the approaches to the four runway ends */
export function limit(x, z) { let h = 1e9; const f = (d, l) => { if (d > 0 && d < 3600 && l < 75 + d * .15) h = Math.min(h, Math.max(5, (d - 60) * .028)); }; f(Math.abs(z) - HALF, Math.abs(x - RWY)); const [s, d] = local(x, z); f(X.a - s, Math.abs(d)); f(s - X.b, Math.abs(d)); return h; }
// ---- the airport road, the north road and the harbour line go under the strip of 14-32
export const TUNNELS = [['airport', ROADS.airport, 6.4, 120], ['north', ROADS.north, 6.4, 120], ['harbour', RAIL.harbour, 6.9, 150]].map(([name, p, deep, ramp]) => { let s0 = 1e9, s1 = -1; const o = []; for (let s = 0; s < p.len; s += 2) { p.at(s, 0, o); const [a, d] = local(o[0], o[1]); if (Math.abs(d) < X.half + 2 + p.w * .4 && a > X.a - 400 && a < X.b + 300) { s0 = Math.min(s0, s); s1 = Math.max(s1, s); } } const T1 = { name, p, deep, ramp, s0, s1, w: p.w / 2 + .3, y: s => { const e = s < s0 ? s0 - s : s > s1 ? s - s1 : 0; return e >= ramp ? 0 : -deep * (.5 + .5 * Math.cos(e / ramp * Math.PI)); } }; p.p.forEach((q, i) => { q[2] += T1.y(i * p.d); }); p.dip = T1; return T1; });
/** open cuttings: centre line from a to b, half width; the ground is left out here */
export const CUTS = TUNNELS.flatMap(t => [[t.s0, -1], [t.s1, 1]].flatMap(([s, e]) => [0, 1].map(k => { const a = t.p.at(s + e * t.ramp * k * .5, 0, []), b = t.p.at(s + e * t.ramp * (k ? .97 : .5), 0, []); return [a[0], a[1], b[0], b[1], t.w + .25]; })));
export const cutAt = (x, z, m = 0) => CUTS.some(([a, b, c, d, w]) => { const dx = c - a, dz = d - b, L = Math.hypot(dx, dz), u = ((x - a) * dx + (z - b) * dz) / L, v = ((x - a) * dz - (z - b) * dx) / L; return u > -m && u < L + m && Math.abs(v) < w + m; });
let PL = null;
/** red: roads and yards, green: grass and gardens, blue: water. Also a lookup for the builder. */
export function plan() {
  if (PL) return PL; const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }), k = N / 2 / HALFMAP; g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.setTransform(k, 0, 0, k, N / 2, N / 2); g.lineCap = g.lineJoin = 'round';
  g.fillStyle = '#00f'; g.beginPath(); g.moveTo(-5000, -5000); for (let x = -4700; x <= 4700; x += 25) g.lineTo(x, coast(x)); g.lineTo(5000, -5000); g.fill(); g.strokeStyle = '#00f'; ribbonPath(g, RIVER, RIVER.w + 4);
  g.fillStyle = '#0f0'; for (const p of Object.values(PLACES)) if (p[2]) { g.beginPath(); g.ellipse(p[0], p[1], p[2] / 2, p[3] / 2, 0, 0, 7); g.fill(); g.fillRect(p[0] - p[2] / 2, p[1] - p[3] / 2, p[2], p[3]); }
  g.fillStyle = '#f00'; g.fillRect(-34, -520, 260, 990); g.strokeStyle = '#f00'; for (const p of Object.values(ROADS)) ribbonPath(g, p, p.w + 5); for (const p of Object.values(RAIL)) ribbonPath(g, p, p.w + 6);
  const img = g.getImageData(0, 0, N, N).data; const at = (x, z) => { const i = ((x + HALFMAP) * k | 0), j = ((z + HALFMAP) * k | 0); if (i < 0 || j < 0 || i >= N || j >= N) return 7; const o = (j * N + i) * 4; return (img[o] > 60 ? 1 : 0) | (img[o + 1] > 60 ? 2 : 0) | (img[o + 2] > 60 ? 4 : 0); };
  PL = { c, g, at, tex: null, /** nothing planned within r metres */ free(x, z, r = 0) { if (airside(x, z, r + 5) || lightLane(x, z)) return false; if (at(x, z)) return false; if (r) for (let a = 0; a < 6.2; a += .785) if (at(x + Math.cos(a) * r, z + S(a) * r)) return false; return true; }, texture() { if (!PL.tex) { PL.tex = new T.CanvasTexture(c); PL.tex.colorSpace = T.NoColorSpace; PL.tex.flipY = false; PL.tex.anisotropy = 8; } return PL.tex; } }; return PL;
}
/** flat strip along a path: uv = metres across, metres along; drawn straight over the ground without depth so that nothing fights at any distance */
export function ribbon(paths, deep = false) {
  const P = [], U = [], K = [], I = []; for (const p of paths) { const b = P.length / 3; let s = 0; p.p.forEach((q, i) => { const a = p.p[Math.max(0, i - 1)], c = p.p[Math.min(p.n, i + 1)], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1, w = p.w / 2; for (const e of [-1, 1]) { P.push(q[0] - dz / l * w * e, deep ? q[2] : 0, q[1] + dx / l * w * e); U.push(e * w, s); K.push(w, p.kind, q[2]); } if (i < p.n && (!deep || q[2] < -.01 || p.p[i + 1][2] < -.01)) I.push(b + i * 2, b + i * 2 + 2, b + i * 2 + 1, b + i * 2 + 1, b + i * 2 + 2, b + i * 2 + 3); s += p.d; }); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('aK', new T.Float32BufferAttribute(K, 3)); g.setIndex(I); return g;
}
export const HASH = `float ph(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float pn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(ph(i),ph(i+vec2(1,0)),f.x),mix(ph(i+vec2(0,1)),ph(i+vec2(1,1)),f.x),f.y); }`;
/** flat things always face up, whichever way their triangles wind */
export const NOFLIP = 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;';
const flat = (m, order) => { m.depthTest = false; m.depthWrite = false; return o => { o.renderOrder = order; o.frustumCulled = false; o.receiveShadow = false; return o; }; };
/** asphalt, lanes, kerbs in black and yellow, footpaths, sodium pools at night; ballast and rails for the railways */
export function roads() {
  const U = { uN: { value: 0 } }, mk = deep => patch(new T.MeshStandardMaterial({ color: '#fff', roughness: .92, side: T.DoubleSide }), Object.assign(s => { s.uniforms.uN = U.uN; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aK; varying vec2 vU; varying vec3 vK; varying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vU=uv; vK=aK; vW=position.xz;'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', NOFLIP).replace('#include <common>', `#include <common>\nvarying vec2 vU; varying vec3 vK; varying vec2 vW; uniform float uN; ${HASH}\nvec3 glo=vec3(0.); float L(float d,float w,float px){ return clamp((w-abs(d))/max(px,1e-3)+.5,0.,1.)*min(1.,2.*w/max(px,1e-3)); }`).replace('#include <map_fragment>', `
 ${deep ? 'if(vK.z>-.03) discard;' : 'if(vK.z<-.03) discard;'}
 { float u=vU.x, s=vU.y, w=vK.x, px=fwidth(u)+.5*fwidth(s)*.2+1e-4, pz=fwidth(s)+1e-4; float a=abs(u), n=pn(vW*.35), n2=pn(vW*2.3); vec3 c;
 if(vK.y>7.5){ float tr=vK.y>8.5?4.:2.; c=mix(vec3(.145,.115,.09),vec3(.20,.175,.145),n2)*(.75+.5*n); float g=fract((u+tr*2.6)/5.2)*5.2-2.6; float bed=step(abs(u),tr*2.6); float ra=max(L(g-.84,.045,px),L(g+.84,.045,px))*bed; c=mix(c,c*.62,step(fract(s/.65),.38)*step(abs(g),1.35)*bed*(1.-smoothstep(.15,.4,pz))); c=mix(c,vec3(.30,.27,.24),ra); c=mix(c,vec3(.24,.21,.15),smoothstep(w-2.2,w-.6,a)); }
 else { c=vec3(.088,.086,.083)*(.78+.34*n+.18*n2); c=mix(c,vec3(.17,.16,.145),smoothstep(.55,.75,pn(vW*.12+9.))*.35); c=mix(c,vec3(.045),smoothstep(.66,.72,pn(vW*vec2(.3,.21)+40.))*.5); float ln=vK.y>2.5?0.:1., med=vK.y<2.5?1.:0., lw=(w-3.2-1.)/(vK.y>1.5||w>11.?3.:2.);
  float x=a-1.; float d=abs(fract(x/lw+.5)-.5)*lw; float dash=smoothstep(.02,-.02,abs(fract(s/9.)-.5)-.17); c=mix(c,vec3(.50,.48,.42),L(d,.07,px)*dash*step(.6,x)*step(x,lw*2.6)*ln*.7*(1.-smoothstep(.6,2.5,pz)));
  float kb=step(.5,fract(s/1.6)); float kfar=smoothstep(.5,1.4,pz); vec3 kc=mix(mix(vec3(.55,.38,.04),vec3(.05),kb),vec3(.28,.20,.05),kfar); c=mix(c,kc,med*L(a-.85,.16,px)); c=mix(c,mix(vec3(.10,.13,.05),vec3(.20,.16,.10),n2),med*step(a,.72)); float fp=smoothstep(w-2.7-px,w-2.7+px,a); c=mix(c,mix(vec3(.30,.275,.235),vec3(.22,.19,.15),n)*(.86+.14*step(.06,abs(fract(s/1.2)-.5))),fp*ln); c=mix(c,kc*1.05,ln*L(a-(w-2.7),.14,px));
  float dust=smoothstep(w*.55,w-2.8,a)*.4*n; c=mix(c,vec3(.29,.24,.17),dust*(1.-fp)); if(vK.y<2.5){ float p=(fract(s/35.)-.5)*35.; float pool=exp(-p*p*.010)*exp(-pow((a-w*.62)/(w*.55),2.)); glo=vec3(1.,.50,.13)*c*(1.2*pool+.10)*uN*3.2; } }
 ${deep ? 'float tn=smoothstep(-5.9,-6.35,vK.z); c*=1.-.9*tn; glo+=vec3(1.,.55,.18)*tn*.018*(.5+.5*smoothstep(.45,.1,abs(fract(s/12.)-.5)));' : ''} diffuseColor.rgb=c; }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=glo;'); }, { key: deep ? 'roadsd' : 'roads' })), m = mk(false);
  const g = new T.Group(), f = flat(m, -8); const flatRoads = Object.values(ROADS), a = f(new T.Mesh(ribbon(flatRoads), m)); g.add(a); const b = f(new T.Mesh(ribbon(Object.values(RAIL)), m)); b.renderOrder = -7; g.add(b); const c = new T.Mesh(ribbon(TUNNELS.map(t => t.p), true), mk(true)); c.frustumCulled = false; g.add(c); g.userData.U = U; return g;
}
/** Arabian Sea and the creek: silty green water with wind ripples, swell and a surf line */
export function water() {
  const P = [], D = [], I = []; const NX = 360; for (let i = 0; i <= NX; i++) { const x = -12000 + 24000 * i / NX, xx = Math.max(-4700, Math.min(4700, x)), z = coast(xx); for (const [dz, d] of [[8, -1], [0, 0], [-60, 60], [-400, 400], [-13000, 4000]]) { P.push(x, 0, z + dz); D.push(d); } if (i < NX) for (let k = 0; k < 4; k++) { const a = i * 5 + k; I.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); } }
  const b = P.length / 3, w = RIVER.w / 2; RIVER.p.forEach((q, i) => { const a = RIVER.p[Math.max(0, i - 1)], c = RIVER.p[Math.min(RIVER.n, i + 1)], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1, ww = w * (1 + .16 * S(i * .37)) * (i < 6 ? 1.6 - i * .1 : 1); for (const e of [-1, 0, 1]) { P.push(q[0] - dz / l * ww * e, 0, q[1] + dx / l * ww * e); D.push(e ? .01 : 22); } if (i < RIVER.n) for (const k of [0, 1]) { const j = b + i * 3 + k; I.push(j, j + 1, j + 3, j + 1, j + 4, j + 3); } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('aD', new T.Float32BufferAttribute(D, 1)); g.setIndex(I);
  const U = { uT: { value: 0 }, uN: { value: 0 } }, m = patch(new T.MeshStandardMaterial({ color: '#fff', roughness: .12, metalness: 0, side: T.DoubleSide }), Object.assign(s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aD; varying float vD; varying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vD=aD; vW=position.xz;'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', NOFLIP).replace('#include <common>', `#include <common>\nvarying float vD; varying vec2 vW; uniform float uT,uN; ${HASH}\nfloat foam=0.; vec2 wav(vec2 p,float px){ vec2 g=vec2(0.); p+=vec2(pn(p*.013),pn(p*.013+50.))*26.; float a=.30,k=.05; vec2 d=vec2(.35,.94); for(int i=0;i<7;i++){ float f=1.-smoothstep(.25,.9,px*k*1.2); float ph=dot(p,d)*k*6.283+uT*sqrt(9.8*k*6.283)+pn(p*k*.7+float(i))*4.; g+=d*cos(ph)*a*f*.075; d=mat2(-.38,.92,-.92,-.38)*d; k*=1.71; a=min(a*1.45,1.); } return g; }`).replace('#include <map_fragment>', `
 { float n=pn(vW*.006), sh=clamp(vD/500.,0.,1.); vec3 c=mix(vec3(.105,.105,.068),vec3(.022,.060,.062),smoothstep(0.,.8,sh)); c*=.85+.3*n; float br=sin(vD*.16-uT*.55+pn(vW*.012)*6.)*.5+.5; foam=smoothstep(.86,.98,br)*smoothstep(75.,8.,vD)*step(1.,vD)*step(vW.y,-2600.)*smoothstep(.35,.6,pn(vW*.09+uT*.03)); foam=max(foam,smoothstep(3.5,.5,vD)*step(vW.y,-2700.)*.6); foam*=.55+.45*pn(vW*.9); diffuseColor.rgb=mix(c,vec3(.62,.61,.56),foam); }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.11,.8,foam);').replace('#include <normal_fragment_maps>', `{ float px=length(fwidth(vW)); vec2 w=wav(vW,px); normal=normalize((viewMatrix*vec4(normalize(vec3(-w.x,1.,-w.y)),0.)).xyz); roughnessFactor=clamp(roughnessFactor+.22*smoothstep(1.,30.,px),0.,1.); }`); }, { key: 'sea' }));
  const o = flat(m, -9)(new T.Mesh(g, m)); o.userData.U = U; return o;
}
