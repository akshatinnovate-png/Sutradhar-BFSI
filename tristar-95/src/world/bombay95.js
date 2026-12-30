// Bombay as it was built for the Bombay game, set down on the map of India: gate 5 and its terminal, the tower, both runways, the town, the shore and the
// landmarks. The stand frame (X north to the terminal, Y up, Z east along runway 09) is laid as one flat plate on the globe at the real airport.
import * as T from '../../lib/three.module.min.js';
import { X as X32, world, pave } from '../ground/strip.js';
import { coast, cutAt } from '../ground/plan.js';
import { patch } from './props.js'; import { kitMat } from '../ground/kit.js';
import { AREA, LAYER } from './area.js';
import { Thrift } from '../fx/thrift.js';
import { R, D2R, ecef, enu, destination, distance, bearing, wrap360, clamp } from '../geo.js';
const RWY = -245, HALF = 1650, BOX = 3900, E1 = 640, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** how far outside the inner square a point of the plate is: 0 inside, E1 at its rounded rim */
const rim = (X, Z) => Math.hypot(Math.max(Math.abs(X) - BOX, 0), Math.max(Math.abs(Z) - BOX, 0));
/** airfield metres (s east along the main runway, x to its right) to the stand frame, and back */
const st = (s, x) => [RWY - x, s - HALF], af = (X, Z) => [Z + HALF, RWY - X];
import { MIST, MU } from '../fx/mist.js';
const HEAD = 'precision highp float; precision highp int; precision highp sampler2D;\n';
/** the lamps of the field and the town, for the pass that adds light to the finished picture */
function lampMat(U, pipe) {
  return new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U, ...MU, tDepth: { value: null }, uZ: { value: pipe.zp }, uRes: { value: new T.Vector2() }, uCam: { value: new T.Vector3() }, uGain: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor,
    vertexShader: HEAD + MIST + `in vec3 position, aC, aK; in vec2 aD; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec3 uCam,cameraPosition; uniform float uT, uN, uGain; uniform vec2 uRes; out vec3 vC; out float vZ;
void main(){ vec4 v=viewMatrix*modelMatrix*vec4(position,1.); float d=length(v.xyz), k=aK.y, b=mix(.05,1.,uN); vec3 c=aC; vec2 h=uCam.xz-position.xz;
 if(k>.5&&k<2.5){ float s=sin(uT*5.5); b=max(b,.55)*step(0.,k<1.5?s:-s)*1.6; }
 else if(k>2.5&&k<3.5){ float an=degrees(atan(uCam.y-position.y,length(h))); c=mix(vec3(1.,.05,.02),vec3(1.,.93,.80),smoothstep(aK.z-.04,aK.z+.04,an)); b=max(1.5*smoothstep(.1,.5,dot(normalize(h),aD)),.03)*(3.-2.*uN); }
 else if(k>3.5&&k<4.5){ float f=fract(uT*.75+aK.z); b=max(b,.6)*2.2*exp(-pow((f-.5)*16.,2.)); }
 else if(k>4.5&&k<5.5){ float f=fract(uT*2.-aK.z); b=(b+.6)*3.*step(f,.10); }
 else if(k>5.5&&k<6.5) b=max(b,.35)*(smoothstep(-.05,.35,dot(normalize(h),aD))*.94+.06);
 else if(k>6.5) b=uN*uN*1.15;
 float px=aK.x*uRes.y*.62/max(d,.1), s=clamp(px,1.6,8.+52.*uN); vC=c*b*uGain*(min(1.,px*px/(s*s)*2.2+.02))*exp(-d/38000.-.8*mistTau(normalize((modelMatrix*vec4(position,1.)).xyz-cameraPosition),d)); vZ=-v.z; gl_PointSize=s*2.2*(1.+1.5*(1.-exp(-uMist.x*400.))); gl_Position=projectionMatrix*v; if(b<.004) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: HEAD + `uniform sampler2D tDepth; uniform vec4 uZ; uniform vec2 uRes; float linZ(float z){ return uZ.z>0.?uZ.x*uZ.y/(uZ.x+z*(uZ.y-uZ.x)):uZ.x*uZ.y/(uZ.y-z*(uZ.y-uZ.x)); }
in vec3 vC; in float vZ; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; if(linZ(texture(tDepth,gl_FragCoord.xy/uRes).r)<vZ*.997-.6) discard; float g=exp(-r*9.)+.10*exp(-r*2.5)*(1.-r); o=vec4(vC*g,0.); }` });
}
export const BOMBAY = {
  small: false, dim: { value: 1 }, AP: null, ST: null, root: null,
  /** puts the two modelled runways where the real ones lie, and tells the land which part of it is taken */
  fix(a) {
    const m = a.r.reduce((p, q) => distance(p[2], p[3], p[4], p[5]) >= distance(q[2], q[3], q[4], q[5]) ? p : q), L = distance(m[2], m[3], m[4], m[5]), h = this.hdg = bearing(m[2], m[3], m[4], m[5]), mid = destination(m[2], m[3], h, L / 2);
    const geo = this.at = (X, Z) => { const [la, lo] = destination(...mid, h, Z); return destination(la, lo, wrap360(h - 90), X - RWY); }, w = geo(RWY, -HALF), e = geo(RWY, HALF), p = geo(...world(X32.a)), q = geo(...world(X32.b)); a.r = [['09', '27', ...w, ...e, 45], ['14', '32', ...p, ...q, 45]]; a.e = 1.5;
    const o = this.o = geo(0, 0), k = D2R * R, cl = Math.cos(a.p[0] * D2R), c = []; for (let x = -6000; x <= 6000; x += 50) c.push(coast(clamp(x, -4700, 4700)));
    a.disc = { o: [(o[1] - a.p[1]) * k * cl, -(o[0] - a.p[0]) * k], n: [Math.sin((h - 90) * D2R), -Math.cos((h - 90) * D2R)], e: [Math.sin(h * D2R), -Math.cos(h * D2R)], c, box: BOX, rim: E1 };
  },
  xy(a, lat, lon) { const m = this.lay.mk([lat, lon]); return st(m[0], m[1]); },
  layout(Q, a) { const m = a.main, th = m.hdg * D2R, cl = Math.cos(a.p[0] * D2R), mk = p => { const E = (p[1] - m.a[1]) * D2R * R * cl, N = (p[0] - m.a[0]) * D2R * R; return [E * Math.sin(th) + N * Math.cos(th), E * Math.cos(th) - N * Math.sin(th)]; }; return this.lay = { sd: -1, s0: 1650, al: 700, taxi: 160, a0: 200, aw: 110, mk }; },
  geo(a, s, x) { return this.at(...st(s, x)); },
  paved(X, Z) { return pave(X, Z) < 1 || (X > -72 && X < 52 && Math.abs(Z) < 452); },
  pave(Q, a, lat, lon) { Q.layout(a); const [X, Z] = this.xy(a, lat, lon); return Math.abs(Z) < 2000 && Math.abs(X) < 2500 && this.paved(X, Z); },
  /** height above the sea of the plate, or null beyond it */
  height(Q, a, lat, lon) { Q.layout(a); const [X, Z] = this.xy(a, lat, lon); if (rim(X, Z) > 560) return null; return Z < coast(X) - 20 ? 0 : a.e + (X * X + Z * Z) / (2 * R); },
  blocked(s, x) { return rim(...st(s, x)) < 700; },
  stand(Q, a) { const [la, lo] = this.at(0, 0); return { lat: la, lon: lo, hdg: wrap360(this.hdg - 90), alt: a.e }; },
  /** gate 5 back to taxiway Alpha, along it to the western end and on to runway 09 */
  taxi() { return [[-48, 6], [-78, -14], [-85, -44], [-85, -400], [-85, -1000], [-85, -1540], [-92, -1580], [-120, -1590], [-205, -1590], [-236, -1582], [-245, -1552], [-245, -1470]].map(p => af(...p)); },
  // ------------------------------------------------------------------ building, a piece at a time
  *make(ren) {
    if (this.root) return; const small = this.small, g = this.root = new T.Group(); g.visible = false; const [{ Stand }, { Airport }, { JetBridge }] = this.mods; const S = this.ST = new Stand({ renderer: ren }); yield; const A = this.AP = new Airport({ trees: small ? .5 : 1, small, plain: true, steps: true }); yield* A.make(small ? .5 : 1);
    S.floods = () => 0; S.g.remove(S.ground); S.ground = this.plate(S.mat); S.g.add(S.ground); g.add(S.g, A.g); yield;
    // the sea is the one of the map; of the model's water only the creek is wanted here
    { const w = A.town.sea, n = w.geometry.index.count, nx = 360 * 24; w.geometry.setDrawRange(nx, n - nx); const up = m => Object.assign(m, { depthTest: true, polygonOffset: true, polygonOffsetFactor: this.rev ? .2 : -.2, polygonOffsetUnits: this.rev ? 6 : -6 }); A.town.g.traverse(o => { if (o.isMesh && o.material.depthTest === false) up(o.material); }); up(w.material); }
    this.J = new JetBridge(); g.add(this.J.g); yield;
    A.traffic.ev = () => 0; this.thrift = new Thrift(); this.on = 0; yield;
  },
  /** the ground of the model without its sea: from the beach to a ragged rim */
  plate(mat) {
    const P = [], I = [], n = 184, H = X => { const q = Math.max(Math.abs(X) - BOX, 0); return BOX + Math.sqrt(Math.max(0, E1 * E1 - q * q)); }; for (let i = 0; i <= n; i++) { const X = (i / n * 2 - 1) * (BOX + E1), z = coast(clamp(X, -4700, 4700)), z1 = H(X), z0 = Math.max(z, -z1); P.push(X, -6, z0 - 70, X, -1.2, z0 - 14); for (let k = 0; k <= 90; k++) P.push(X, 0, z0 + (z1 - z0) * k / 90); if (i < n) for (let k = 0; k < 92; k++) { const a = i * 93 + k; I.push(a, a + 1, a + 93, a + 1, a + 94, a + 93); } } // small tiles: the depth offset is reckoned from the nearest corner of each
    const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(P, 3)); ge.setAttribute('normal', new T.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); ge.setIndex(I);
    const old = mat.onBeforeCompile, U = this.U = { uFl: { value: new T.Color(0, 0, 0) } }; mat.onBeforeCompile = s => { old(s); Object.assign(s.uniforms, U); s.fragmentShader = s.fragmentShader.replace('ground(diffuseColor.rgb);', `{ vec2 q=max(abs(vSp.xz)-${BOX.toFixed(1)},0.); if(length(q)>${(E1 - 260).toFixed(1)}+gf(vSp.xz*.02)*260.) discard; } ground(diffuseColor.rgb); { vec2 q=max(abs(vSp.xz-vec2(-180.,0.))-vec2(420.,1950.),0.); diffuseColor.rgb*=mix(1.,.62,smoothstep(0.,160.,length(q))); }`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n { vec2 a=vec2(smoothstep(-95.,-20.,vSp.x)*smoothstep(75.,45.,vSp.x),smoothstep(470.,380.,abs(vSp.z))); float m=.45+.55*pow(.5+.5*cos(vSp.z*.0827),2.); totalEmissiveRadiance+=diffuseColor.rgb*uFl*a.x*a.y*m; }`).replace('void main() {', 'uniform vec3 uFl;\nvoid main() {'); }; mat.customProgramCacheKey = () => 'apron-india';
    const r = this.rev; Object.assign(mat, { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: r ? -3 : 3 }); const m = new T.Mesh(ge, mat); m.receiveShadow = true; m.renderOrder = -9.5; m.frustumCulled = false; return m;
  },
  async load() { return this.mods ||= await Promise.all([import('../ground/stand.js'), import('../ground/airport.js'), import('../ground/bridge.js')]); },
  /** one more piece; true when everything stands */
  more(ren) { if (this.done) return true; if (!this.mods) { this.load(); return false; } this.job ||= this.make(ren); if (this.job.next().done) this.done = true; return !!this.done; },
  build(Q, a) {
    this.Q = Q; this.frm = q => Q.frame(q); const F = Q.frame(a), g = new T.Group(), b = enu(...this.o), h = this.hdg * D2R, N = [0, 1, 2].map(i => b.n[i] * Math.sin(h) - b.e[i] * Math.cos(h)), E = [0, 1, 2].map(i => b.e[i] * Math.sin(h) + b.n[i] * Math.cos(h)), o = ecef(...this.o, a.e); this.B = { o, x: N, y: b.u, z: E };
    const D = this.D = new T.Group(); D.matrixAutoUpdate = false; D.matrix.makeBasis(new T.Vector3(...N), new T.Vector3(...b.u), new T.Vector3(...E)).setPosition(o[0] - F.o[0], o[1] - F.o[1], o[2] - F.o[2]); g.add(D); g.add(new T.Group()); const rec = { a, g, F, site: this.site ||= this.walkway(), li: Q.lights.add([], F), keep: true }; this.site.basis = this.B; Q.scene.add(g); Q.active.set(a.i, rec); this.placed = false; return rec;
  },
  /** what feet find: the apron, the lounge at gate 5, the halls */
  walkway() {
    const B = this; return { basis: null, uses: [], get bridge() { return B.J; },
    /** height of the floor in the boarding bridge and the lounge behind it, undefined away from them, null on their walls */
    jetty(x, z, y) {
      const J = B.J; if (!B.done || !J) return; const st = J.steps(x, z, y); if (st !== null) return st; if (y < 2.4) return; const L = B.ST.lounge; if (x > 48.6 && x < 51.7 && Math.abs(z + 26) < 1.18) return 4.15;
      if (x > 51 && x < 65.1 && z > -48 && z < 0) { if (x < 51.25 || z < -47.8 || z > -.2 || (x > 64.75 && Math.abs(z + 29) > 1.25)) return null; for (const q of L.solid) if (x > q[0] - .22 && x < q[1] + .22 && z > q[2] - .22 && z < q[3] + .22) return null; return 4.15; }
      const b = J.path(); for (let i = 0; i < 3; i++) { const p = b[i], q = b[i + 1], dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz), u = ((x - p[0]) * dx + (z - p[2]) * dz) / l / l, w = Math.abs((z - p[2]) * dx - (x - p[0]) * dz) / l; if (u > (i ? -.02 : -.2) && u < (i === 2 ? J.docked ? 1.2 : .86 : 1) && w < [.95, .72, u > .8 ? .42 : .82][i]) return p[1] + (q[1] - p[1]) * clamp(u, 0, 1); }
      for (const [k, r] of [[1, 1.62], [2, 1.32]]) if (Math.hypot(x - b[k][0], z - b[k][2]) < r) return b[k][1]; return y > 3.4 && x > 18 && x < 49 && z < -2.8 && z > -30 ? null : undefined;
    },
    skin: { code: 'BOM', city: 'Bombay' }, under: () => 'stone', uv: (x, z) => [x, z], floor(x, z, y) { const A = B.AP; if (!B.done) return 0; if (rim(x, z) > 500 || cutAt(x, z, 1)) return null; const t = A.tw.floor(x, z, y); if (t !== undefined) return t; const j = this.jetty(x, z, y); if (j !== undefined) return j; if (x > 62) { const h = A.halls.floor(x, z, y) ?? A.sahar.floor(x, z, y); if (h !== undefined || A.halls.owns(x, z, y)) return h ?? null; } if (x > 49.4 && x < 66 && Math.abs(z) < 210) return null; return 0; }, tick() { } };
  },
  first(e) {
    const g = this.root, th = this.thrift, A = this.AP; this.D.add(g); this.placed = true; if (this.hush) g.visible = false; if (this.on) return; this.on = 1; g.visible = true; g.updateMatrixWorld(true); this.glow = []; g.traverse(o => { if (o.isPoints && o.material.isShaderMaterial) { const m = lampMat(o.material.uniforms, e.pipe), p = new T.Points(o.geometry, m); p.frustumCulled = false; p.matrixAutoUpdate = false; p.renderOrder = 3; e.fx.add(p); o.layers.mask = 0; this.glow.push([o, p]); } });
    { // everything in this world also writes the second picture, and by night the sky lights it no more than it should. What is shared with aircraft is copied first
      const kit = new Set(Object.values(kitMat()).filter(m => m?.isMaterial)), twin = new Map(), swap = m => { if (!kit.has(m)) return m; let c = twin.get(m); if (!c) { c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; twin.set(m, c); } return c; }, seen = new Set([this.ST.ground.material]), F = 'void main() {\n#include <dithering_fragment>\n}';
      const light = s => { s.uniforms.uDim = this.dim; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uDim;\nvoid main() {').replace('#include <lights_fragment_end>', '#if defined( RE_IndirectDiffuse )\n irradiance*=uDim; iblIrradiance*=uDim;\n#endif\n#if defined( RE_IndirectSpecular )\n radiance*=uDim;\n#endif\n#include <lights_fragment_end>'); };
      g.traverse(o => { if (!o.material) return; o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material); for (const m of [o.material].flat()) { if (seen.has(m) || m.isShaderMaterial) continue; seen.add(m); const q = { uniforms: {}, vertexShader: '', fragmentShader: F }; let out = false; try { m.onBeforeCompile(q); out = /gBufOut/.test(q.fragmentShader); } catch { continue; } const own = m.onBeforeCompile, k = m.customProgramCacheKey(), dim = m.isMeshStandardMaterial, f = s => { own.call(m, s); if (dim) light(s); }; if (out) { if (!dim) continue; m.onBeforeCompile = f; m.customProgramCacheKey = () => 'dim' + k; } else patch(m, Object.assign(f, { key: 'bom' + dim + k })); m.needsUpdate = true; } }); }
    th.adopt(g); const flat = new Set([this.ST.ground, A.town.sea, ...A.town.road.children]); g.traverse(o => { if (!o.isMesh || flat.has(o)) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (m && !m.transparent && !m.isShaderMaterial && o.castShadow) o.layers.enable(LAYER); }); AREA.dirty = true;
  },
  /** once a frame from the India game. e: engine, ac: {x lat, lon, alt, gs, ground}: the player's aircraft */
  fence(e, a) {
    const u = e.terrain.u; u.uApB.value.set(0, 0, 0, 0); if (!this.done || !this.D) return; if (!this.placed) this.first(e); const g = this.root, now = performance.now() / 1000, dt = Math.min(.1, now - (this.tl || now)); this.tl = now; this.D.updateWorldMatrix(true, true); const C = this.C || (this.C = new T.Vector3()); C.set(0, 0, 0); g.worldToLocal(C); const far = Math.hypot(C.x, C.z); g.visible = far < 34000 && !this.hush; this.near = g.visible && far < 9000; for (const [, p] of this.glow) p.visible = g.visible; if (!g.visible) return;
    const A = this.AP, n = e.night, px = e.pipe.h; this.ctrl(dt); A.tick(dt, e.cam.position, px, .0001); if (this.nk !== (n * 40 | 0)) { this.nk = n * 40 | 0; A.update(n, .8); this.ST.update(n); A.town.sea.userData.U.uN.value = n; } const x = this.lift = 1 / Math.max(.05, e.exposure); this.U.uFl.value.setRGB(1, .72, .42).multiplyScalar(n * .20); this.dim.value = 1 - .80 * n; for (const [o, p] of this.glow) { p.matrix.copy(o.matrixWorld); p.matrixWorld.copy(o.matrixWorld); const m = p.material.uniforms; m.tDepth.value = e.pipe.main.depthTexture; m.uRes.value.set(e.pipe.w, e.pipe.h); m.uCam.value.copy(C); m.uGain.value = 5 * n + 6 * (1 - n); } void x;
    A.town.sea.userData.U.uT.value += dt; if (!this.J.hand) this.J.update(dt, n); this.thrift.update(e.cam, px);
  },
  /** a small tower: others land and leave only while the player is nowhere near the runway */
  ctrl(dt) {
    const tr = this.AP.traffic, P = this.me, near = !!P && (P.on ? this.paved(P.x, P.z) && P.x < -110 : Math.hypot(P.x, P.z) < 15000 && P.h < 1400); for (const a of tr.A) { if (a.st === 'back' || a.st === 'home') a.clr.taxi = true; if (a.st === 'approach') { if (near) { if (a.w > 0) a.w = Math.max(a.w, 40); else if (a.z > 1500 && !a.clr.land) { a.w = 60; a.z = 7600; a.y = 0; a.ac.g.visible = a.vis = false; } } else if (a.w <= 0 && !tr.onRunway(a).length) a.clr.land = true; } if (a.st === 'hold' && !(a.w > 0)) { if (!near && !tr.onRunway(a).length && tr.nextArrival(a) > 55) a.clr.takeoff = true; } if (a.st === 'go' && !a.rolling) a.halt = near; } void dt;
  },
  mine(f, a) { const m = this.lay ? this.xy(a, f.lat, f.lon) : [1e6, 0]; this.me = { x: m[0], z: m[1], h: f.alt - a.e, on: f.onGround }; },
  season() { }
};
