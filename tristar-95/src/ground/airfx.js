// What the air does round moving aircraft: rubber smoke and fresh skid marks at touchdown, dust and grit under reverse thrust, the brown exhaust of
// 1970s engines, hot jet wash that bends the view behind it, and the evening smog that settles over the town with the cooking fires feeding it.
import * as T from '../../lib/three.module.min.js';
import { rng, mix } from './kit.js';
import { decal } from './airfield.js';
import { airside, coast } from './plan.js';
import { SMOG } from '../fx/lightsky.js';
import { DIM } from '../aircraft/shape.js';
const D2R = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), H = 5.05, TAU = Math.PI * 2;
const NOI = `float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return vn(p)*.52+vn(p*2.1+7.3)*.27+vn(p*4.3+1.7)*.14+vn(p*8.7+3.1)*.07; }`;
/** where the hot gas leaves, in the aircraft's own frame: [x, y, z, nozzle radius] */
const OWN = [[-.6, -2.77, DIM.eng, .85], [-.6, -2.77, -DIM.eng, .85], [-22.4, 1.50, 0, .85]];
function nozzles(K) { return K.noz || (K.noz = K.eng ? K.eng.flatMap(([z, s0, h]) => { const L = { jt8: 6.95, jt9: 5.7, pw4: 5.4, cf6: 6.0, rb5: 5.5, v25: 5.5, cfm: 4.6 }[K.cowl] || 5; return [-1, 1].map(s => [K.sm - s0 - L - .1, K.y0 + h, z * s, K.er * .62]); }) : []); }
/** engines whose exhaust shows: early turbofans of the seventies most of all */
const SOOT = { jt8: 1, jt9: .55, cf6: .22, rb5: .12 };

export class AirFX {
  constructor({ small = false } = {}) {
    this.n = small ? 420 : 1000; this.k = 0; this.t = 0; this.r = rng(77); this.small = small; this.wind = [0, 0]; this.g = new T.Group(); this.g.position.y = -H; this.last = new Map(); this.hot = []; this.live = 0; this.dirty = [1e9, -1];
    this.puffs(); this.streaks(); this.fires(); this.shimmer();
  }
  // ---------------------------------------------------------------- smoke: every puff moves by itself on the graphics card
  puffGeo(n) { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const [k, s] of [['a0', 4], ['a1', 4], ['a2', 4], ['a3', 4]]) { const b = new T.InstancedBufferAttribute(new Float32Array(n * s), s); b.setUsage(T.DynamicDrawUsage); g.setAttribute(k, b); } g.instanceCount = n; return g; }
  puffs() {
    this.U = { uT: { value: 0 }, uW: { value: new T.Vector2() }, sunD: { value: new T.Vector3(0, 1, 0) }, sunC: { value: new T.Vector3(1, 1, 1) }, amb: { value: new T.Vector3(.4, .4, .4) }, fogC: { value: new T.Vector3() }, fogK: { value: 0 }, uFire: { value: 1 } };
    // a0: start point, birth  a1: speed at birth, life  a2: size from, size to, opacity, shade  a3: rise, spin, drag, loop
    const mat = this.mat = new T.ShaderMaterial({ uniforms: this.U, transparent: true, depthWrite: false, vertexShader: `attribute vec4 a0,a1,a2,a3; uniform float uT,fogK,uFire; uniform vec2 uW; varying vec2 vP; varying float vA,vS,vF,vSd; varying vec3 vR,vUp;
void main(){ float age=uT-a0.w, L=a1.w; if(a3.w>.5) age=mod(age,L); vA=0.; if(age<0.||age>L){ gl_Position=vec4(2.,2.,2.,1.); return; } float t=age/L, k=a3.z; vec3 p=a0.xyz+a1.xyz*(1.-exp(-k*age))/k; float up=a3.x*age;
 if(a3.w>.5){ float lid=30.+9.*sin(a0.x*.7); p.y+=lid*(1.-exp(-up/lid)); p.xz+=uW*(age*.12+max(0.,age-7.)*.32); p.x+=sin(age*.33+a0.z)*(.4+age*.05); } else { p.y+=up/(1.+age*.12); p.xz+=uW*age*.55*smoothstep(0.,1.5,age); }
 float s=mix(a2.x,a2.y,a3.w>.5?t:1.-pow(1.-t,2.2)); p.y=max(p.y,s*.34); vec4 w=modelMatrix*vec4(p,1.), v=viewMatrix*w; float d=length(v.xyz); float a=a3.y*(age+2.)+a0.x*7.+a0.z*3.; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a)); vP=position.xy; v.xy+=R*position.xy*s; vR=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]); vA=a2.z*smoothstep(0.,a3.w>.5?.10:.05,t)*pow(1.-t,a3.w>.5?1.1:1.5)*(a3.w>.5?uFire:1.); vA*=smoothstep(s*.25,s*1.6+.3,d); vS=a2.w; vSd=fract(a0.x*13.7+a0.w*3.1+a0.z*5.3)*40.; vF=1.-exp(-d*fogK*(1.+d*fogK*.9)); vUp=vec3(R[0],R[1].x); gl_Position=projectionMatrix*v; }`, fragmentShader: `uniform vec3 sunD,sunC,amb,fogC; varying vec2 vP; varying float vA,vS,vF,vSd; varying vec3 vR,vUp; ${NOI}
void main(){ float r=length(vP); if(r>1.||vA<.003) discard; vec2 q=vP*1.5+vSd; float n=fb(q*1.4), m=fb(q*2.6+9.); float b=smoothstep(1.,.15,r+(n-.5)*.95); float a=vA*b*mix(.62,1.25,m); if(a<.004) discard; vec3 N=vec3(vP*.8+(n-.5)*.9,sqrt(max(0.,1.-r*r))); mat2 R=mat2(vUp.xy,vec2(-vUp.y,vUp.x)); N.xy=R*N.xy; vec3 S=normalize((viewMatrix*vec4(sunD,0.)).xyz); float w=dot(normalize(N),S)*.5+.5; float fw=pow(max(-S.z*-1.*-1.,0.),6.)*.5; vec3 c=mix(vec3(.055,.048,.042),vec3(.80,.78,.75),vS); c*=sunC*(.18+.62*w*w+fw)*.42+amb*(.75+.25*m); gl_FragColor=vec4(mix(c,fogC,vF),a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
    const g = this.pg = this.puffGeo(this.n); g.attributes.a0.array.fill(-1e6); const m = new T.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 9; this.g.add(m); this.pm = m; m.visible = false; this.end = 0;
  }
  puff(x, y, z, vx, vy, vz, life, s0, s1, op, shade, rise = .5, drag = 1.6) { const i = this.k++ % this.n, A = this.pg.attributes, r = this.r, j = i * 4; A.a0.array.set([x, y, z, this.t], j); A.a1.array.set([vx, vy, vz, life], j); A.a2.array.set([s0, s1, op, shade], j); A.a3.array.set([rise, (r() - .5) * .7, drag, 0], j); this.dirty = true; this.end = Math.max(this.end, this.t + life); }
  // ---------------------------------------------------------------- fresh rubber
  streaks() { const c = document.createElement('canvas'); c.width = 64; c.height = 512; const g = c.getContext('2d'), r = rng(4); for (const x of [14, 38]) for (let i = 0; i < 260; i++) { const y = 6 + r() * r() * 260, L = 30 + r() * 230, q = g.createLinearGradient(0, y, 0, y + L); q.addColorStop(0, `rgba(12,12,12,${.05 + r() * .16})`); q.addColorStop(1, 'rgba(14,14,13,0)'); g.fillStyle = q; g.fillRect(x + r() * 12 - .5, y, .7 + r() * 1.8, L); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const p = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.sk = new T.InstancedMesh(p, decal(t, -5.5), 96); this.sk.count = 0; this.ski = 0; this.sk.renderOrder = -5.5; this.sk.frustumCulled = false; this.sk.receiveShadow = true; this.g.add(this.sk); }
  streak(x, z, dx, dz, w, L) { const i = this.ski++ % 96, M = new T.Matrix4(); M.set(-dz * w, 0, -dx * L, x + dx * L / 2, 0, 1, 0, .001, dx * w, 0, -dz * L, z + dz * L / 2, 0, 0, 0, 1); this.sk.setMatrixAt(i, M); this.sk.count = Math.min(96, this.ski); this.sk.instanceMatrix.needsUpdate = true; }
  /** main wheels meet the runway: K.mains gives each leg as [station, half track, wheels] */
  touch(a, sink = 2) {
    const [dx, dz] = a.dir, K = a.ac?.K || {}, r = this.r, legs = K.mains ? K.mains.flatMap(([s, z, n]) => [-1, 1].map(e => [K.sm - s, z * e, n])) : [[0, -5.49, 4], [0, 5.49, 4]], v = Math.max(30, a.v || 65), hard = clamp(.7 + sink * .2, .8, 1.6);
    for (const [ax, lz, n] of legs) { const x = a.x + dx * ax - dz * lz, z = a.zz + dz * ax + dx * lz, w = n > 2 ? 1.6 : 1.05; this.streak(x, z, dx, dz, w * 1.5, 26 + r() * 22 + sink * 6); const N = Math.round((this.small ? 13 : 38) * hard * (n > 2 ? 1 : .7)); for (let i = 0; i < N; i++) { const f = i / N, b = f * v * .20, e = (r() - .5) * 2, late = 1 - f * .55; this.puff(x + dx * b - dz * e * w * .5, .35 + r() * .5, z + dz * b + dx * e * w * .5, dx * v * (.05 + r() * .13) - dz * e * 3.2, .6 + r() * 1.8, dz * v * (.05 + r() * .13) + dx * e * 3.2, 2.6 + r() * 4.2, .8 + r() * .6, (3.6 + r() * 4.6) * (n > 2 ? 1.15 : .9), (.46 + r() * .34) * late, .86 + r() * .16, .55 + r() * .6, 1.9); } }
  }
  /** continuous sources: soot, dust under reverse, blown grit */
  sources(a, dt, n1, rev, M) {
    const own = !a.ac?.K?.eng, K = own ? null : a.ac.K, N = own ? OWN : nozzles(K), soot = own ? .08 : SOOT[K.cowl] || .04, v = a.v || 0, fly = a.y > 3; let q = this.last.get(a); if (!q) this.last.set(a, q = { s: 0, d: 0 }); const r = this.r; const [dx, dz] = a.dir;
    const near = this.cam ? Math.hypot(this.cam.x - a.x, this.cam.z - a.zz) : 0; if (near > 2600) return;
    if (soot > .1 && n1 > .7 && !rev) { q.s += dt * (this.small ? 7 : 15); let k = 0; while (q.s > 1 && k++ < 4) { q.s--; for (const o of N) { const p = P.set(o[0] - 3 - r() * v * .06, o[1], o[2]).applyMatrix4(M); this.puff(p.x, p.y + H, p.z, dx * (v - 55) * .25, 0, dz * (v - 55) * .25, 3.2 + r() * 2.4, o[3] * 1.1, 3.4 + r() * 2.4, .17 * soot + .02, .08, .25, 1.4); } } }
    if (rev && !fly && v > 14) { q.d += dt * (this.small ? 9 : 22); let k = 0; while (q.d > 1 && k++ < 5) { q.d--; const o = N[r() * Math.min(2, N.length) | 0], s = Math.sign(o[2]) || 1, p = P.set(o[0] + 3 + r() * 5, 0, o[2] + s * r() * 2).applyMatrix4(M); this.puff(p.x, .4 + r() * .7, p.z, dx * (v * .55 + 14) - dz * s * (4 + r() * 6), 1 + r() * 2.5, dz * (v * .55 + 14) + dx * s * (4 + r() * 6), 1.7 + r() * 1.8, 1, 5 + r() * 3, .30 + r() * .16, .60 + r() * .15, .5, 1.5); } }
    if (!rev && !fly && n1 > .8 && v < 45) { q.d += dt * (this.small ? 6 : 14); let k = 0; while (q.d > 1 && k++ < 4) { q.d--; const e = (r() - .5) * 2, b = -34 - r() * 26, x = a.x + dx * b - dz * e * 13, z = a.zz + dz * b + dx * e * 13; this.puff(x, .3 + r() * .5, z, -dx * (13 + r() * 10), .5 + r() * 1.4, -dz * (13 + r() * 10), 2.2 + r() * 2.2, 1.2, 6 + r() * 4, .17 + r() * .10, .52, .6, 1.1); } }
  }
  // ---------------------------------------------------------------- evening cooking fires over the huts
  fires() {
    const r = rng(31), at = []; let g = 0; while (at.length < (this.small ? 24 : 64) && g++ < 4000) { const q = r(), x = q < .5 ? -485 - r() * 90 : q < .75 ? -250 + (r() - .5) * 560 : -1500 + r() * 2600, z = q < .5 ? (r() - .5) * 3400 : q < .75 ? (r() < .5 ? -1812 - r() * 110 : 1812 + r() * 260) : (r() - .5) * 3600; if (airside(x, z, 16) || z < coast(x) + 60 || (x > -40 && x < 240 && Math.abs(z) < 560)) continue; at.push([x, z]); }
    const m = this.small ? 7 : 15, n = at.length * m, G = this.puffGeo(n), A = G.attributes; at.forEach(([x, z], i) => { const L = 34 + r() * 16, s = .7 + r() * .9; for (let k = 0; k < m; k++) { const j = (i * m + k) * 4; A.a0.array.set([x, 2.4, z, -L * k / m - r() * 1.5 + i], j); A.a1.array.set([0, 0, 0, L], j); A.a2.array.set([.8 * s, (8 + r() * 6) * s, .30 + r() * .14, .55 + r() * .3], j); A.a3.array.set([2.0 + r() * .6, (r() - .5) * .2, 1, 1], j); } }); const o = this.fm = new T.Mesh(G, this.mat); o.frustumCulled = false; o.renderOrder = 7.5; this.g.add(o); this.at = at;
  }
  // ---------------------------------------------------------------- jet wash: redraws what is behind it, bent by hot gas
  shimmer() {
    this.hU = { m: { value: null }, uT: { value: 0 }, uR: { value: new T.Vector2(1, 1) }, uPx: { value: 600 } }; const n = 24, g = this.hg = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const [k, s] of [['p', 3], ['d', 3], ['q', 4]]) { const b = new T.InstancedBufferAttribute(new Float32Array(n * s), s); b.setUsage(T.DynamicDrawUsage); g.setAttribute(k, b); } g.instanceCount = 0;
    this.hm = new T.ShaderMaterial({ uniforms: this.hU, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: `attribute vec3 p,d; attribute vec4 q; varying vec2 vU; varying float vD,vK,vW,vL; uniform float uPx;
void main(){ vec3 a=p, b; float w; vU=position.xy; if(q.w>.5){ vec3 c=p+d*q.x; vec4 v=viewMatrix*vec4(c,1.); w=q.y; v.xy+=vec2(position.x*2.-1.,position.y)*w; vU=vec2(position.x*2.-1.,position.y); vD=-v.z; vW=w; vL=q.x; gl_Position=projectionMatrix*v; }
 else { b=p+d*q.x*position.x; vec3 s=normalize(cross(d,cameraPosition-b)); w=mix(q.y,q.y+q.x*.105,position.x); b+=s*position.y*w; vec4 v=viewMatrix*vec4(b,1.); vD=-v.z; vW=w; vL=q.x*position.x; gl_Position=projectionMatrix*v; } vK=q.w>.5?-q.z:q.z; }`, fragmentShader: `uniform sampler2D m; uniform float uT,uPx; uniform vec2 uR; varying vec2 vU; varying float vD,vK,vW,vL; ${NOI}
void main(){ float k=abs(vK), a; vec2 n; if(vK<0.){ float r=length(vU); a=smoothstep(1.,.35,r); vec2 q=vU*vW*1.1; float s=uT*7.; n=vec2(fb(q*1.7+vec2(0.,-s))-.5,fb(q*1.7+vec2(31.,s))-.5)+.7*vec2(vn(q*5.+s)-.5,vn(q*5.-s+9.)-.5); a*=k; }
 else { float e=1.-vU.y*vU.y; a=smoothstep(0.,.55,e)*smoothstep(0.,.03,vU.x)*pow(1.-vU.x,.8)*k; vec2 q=vec2(vL*.42-uT*26.*.42,vU.y*vW*1.05); n=vec2(fb(q*1.5)-.5,fb(q*1.5+17.)-.5)*1.1+.8*vec2(vn(q*vec2(3.2,5.))-.5,vn(q*vec2(3.2,5.)+5.)-.5); }
 float px=.29*uPx/max(vD,3.); px=min(px,uR.y*.028); vec2 o=n*px*2.*a/uR; vec2 u=gl_FragCoord.xy/uR; vec3 c=texture2D(m,u+o).rgb*.44+texture2D(m,u+o*1.35+vec2(1.2,.6)*a/uR).rgb*.28+texture2D(m,u+o*.7-vec2(1.,1.2)*a/uR).rgb*.28; gl_FragColor=vec4(c,smoothstep(0.,.12,a)); }` });
    const o = new T.Mesh(g, this.hm); o.frustumCulled = false; this.hs = new T.Scene(); this.hs.add(o);
  }
  heat(M, N, n1, rev) { if (this.hot.length > 20) return; for (const o of N) { const p = new T.Vector3(o[0], o[1], o[2]).applyMatrix4(M), d = new T.Vector3(-1, 0, 0).transformDirection(M), c = this.cw, far = p.distanceTo(c); if (far > 650) continue; const k = clamp(.30 + n1 * .85, 0, 1) * clamp((650 - far) / 260, 0, 1), L = rev ? 9 : 14 + 34 * n1, al = Math.abs(d.dot(V.copy(c).sub(p).normalize())); this.hot.push([p, d, [L, o[3] * 1.05, k * (1 - .55 * clamp((al - .75) / .25, 0, 1)), 0]]); if (al > .72 && this.hot.length < 22) { const e = k * clamp((al - .72) / .2, 0, 1); this.hot.push([p, d, [L * .12, o[3] * 1.5, e, 1]], [p, d, [L * .45, o[3] + L * .055, e * .7, 1]]); } } }
  /** after the outside world is drawn: copy it and lay the bent picture over the jets */
  draw(r, cam) {
    if (!this.hot.length) return; const s = r.getDrawingBufferSize(S2), w = r.vw?.w || s.x, h = r.vw?.h || s.y; if (r.vw) { } else if (!this.tx || this.tx.image.width !== w || this.tx.image.height !== h) { if (this.tx) this.tx.dispose(); this.tx = new T.FramebufferTexture(w, h); this.tx.minFilter = this.tx.magFilter = T.LinearFilter; this.hU.m.value = this.tx; }
    const A = this.hg.attributes, n = Math.min(24, this.hot.length); for (let i = 0; i < n; i++) { const [p, d, q] = this.hot[i]; A.p.setXYZ(i, p.x, p.y, p.z); A.d.setXYZ(i, d.x, d.y, d.z); A.q.setXYZW(i, ...q); } for (const k of ['p', 'd', 'q']) A[k].needsUpdate = true; this.hg.instanceCount = n; this.hU.uR.value.set(w, h); this.hU.uPx.value = h / 2 / Math.tan(cam.fov * D2R / 2); this.hU.uT.value = this.t % 900; if (r.vw) this.hU.m.value = r.vw.rt.texture; else { this.hU.m.value = this.tx; r.copyFramebufferToTexture(this.tx); } r.render(this.hs, cam);
  }
  // ---------------------------------------------------------------- the light of the hour
  light(P, name) {
    const u = this.U, a = [0, 1, 2].map(i => P.mid[i] * .55 + P.hor[i] * .45); u.sunD.value.set(...P.sun); u.sunC.value.set(...P.sunC).multiplyScalar(P.I / Math.PI * (P.night > .8 ? .5 : 1.6)); u.amb.value.set(...a).multiplyScalar(.72 * (P.env < .8 ? 1 : 1)); u.fogC.value.set(...P.haze); u.fogK.value = P.fog; const S = { afternoon: [.00016, 62, [.60, .53, .44], .22], noon: [.00005, 80, [.58, .58, .57], 0], dusk: [.00118, 42, [.415, .285, .222], 1], night: [.00066, 36, [.040, .029, .023], .8] }[name] || [0, 40, [0, 0, 0], 0]; SMOG.uSmog.value.set(S[0], 1 / S[1], -H, S[3] > .5 ? .55 : .3); SMOG.uSmogC.value.setRGB(...S[2]); SMOG.uHor.value.setRGB(...(name === 'dusk' ? [.60, .42, .32] : [0, 0, 0])); u.uFire.value = S[3]; this.fm.visible = S[3] > .05;
  }
  /** own: the TriStar's matrix and engine state; tr: the traffic */
  tick(dt, { cam, wind, tr, own }) {
    this.t += dt; this.cw = cam; this.cam = { x: cam.x, z: cam.z }; const h = (wind[0] + 180) * D2R, s = wind[1] * .514; this.wind = [Math.cos(h) * s, Math.sin(h) * s]; this.U.uT.value = this.t; this.U.uW.value.set(...this.wind); this.hot.length = 0;
    if (own && own.on) { const rev = own.rev > .3; if (own.a) this.sources(own.a, dt, own.n1, rev, own.M); this.heat(own.M, OWN, own.n1, rev); }
    for (const a of tr.A) { if (a.own || !a.vis || !a.ac.K.eng) { this.last.delete(a); continue; } const n1 = a.st === 'go' ? a.rolling || a.y > 0 ? .95 : .3 : a.st === 'around' ? .92 : a.st === 'approach' ? .5 : a.st === 'roll' ? a.v > 32 ? .75 : .25 : a.v < .5 && a.st === 'hold' ? .22 : .3, rev = a.st === 'roll' && a.v > 32; a.ac.g.updateMatrixWorld(); this.sources(a, dt, n1, rev, a.ac.g.matrixWorld); this.heat(a.ac.g.matrixWorld, nozzles(a.ac.K), n1, rev); }
    if (this.dirty === true) { for (const k of ['a0', 'a1', 'a2', 'a3']) this.pg.attributes[k].needsUpdate = true; this.dirty = false; } this.pm.visible = this.t < this.end;
  }
}
const P = new T.Vector3(), V = new T.Vector3(), S2 = new T.Vector2(); void mix; void TAU;
