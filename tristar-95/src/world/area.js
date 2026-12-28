// The long shadows of an airfield: buildings, parked aircraft and vehicles within a few hundred metres of the eye are drawn once from the sun into a height
// picture, and every surface looks its own height up in it. It is only drawn again when the eye has moved on or the sun has turned, so it costs next to nothing.
import * as T from '../../lib/three.module.min.js';
export const LAYER = 5, LEAF = 6;
export const AREA = { on: false, dirty: true, U: { uAreaMap: { value: null }, uAreaMat: { value: new T.Matrix4() }, uAreaOn: { value: 0 } } };
export const AREAGL = /* glsl */`
uniform highp sampler2D uAreaMap; uniform highp mat4 uAreaMat; uniform float uAreaOn;
float areaSh(highp vec3 wp){ if(uAreaOn<.5) return 1.; highp vec3 p=(uAreaMat*vec4(wp,1.)).xyz; if(p.x<.004||p.x>.996||p.y<.004||p.y>.996) return 1.; highp vec2 q=p.xy*vec2(textureSize(uAreaMap,0))-1.; ivec2 i=ivec2(floor(q)); vec2 f=fract(q); f=f*f*(3.-2.*f); vec3 wx=vec3(1.-f.x,1.,f.x), wy=vec3(1.-f.y,1.,f.y); float r=0.;
 for(int y=0;y<3;y++) for(int x=0;x<3;x++) r+=wx[x]*wy[y]*step(texelFetch(uAreaMap,i+ivec2(x,y),0).r,p.z); return r*.25; }
`;
/** everything under o throws a long shadow; leaves keep their holes */
export const casts = (o, l = LAYER) => { const go = e => { if (e.userData.move) return; if (e.isMesh) { const m = Array.isArray(e.material) ? e.material[0] : e.material; if (m && !m.transparent && !m.isShaderMaterial) e.layers.enable(l); } e.children.forEach(go); }; go(o); AREA.dirty = true; return o; };
const VS = `varying float vD; varying vec2 vU; uniform mat4 uM; void main(){ vec4 p=vec4(position,1.);
#ifdef USE_INSTANCING
 p=instanceMatrix*p;
#endif
 p=modelMatrix*p; vD=(uM*p).z; vU=uv; gl_Position=projectionMatrix*viewMatrix*p; }`, OFF = 4000;
export class Area {
  constructor(r) { this.r = r; this.c = null; this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 1600); this.M = new T.Matrix4(); this.sun = new T.Vector3(); this.X = new T.Vector3(); this.Y = new T.Vector3(); this.t = 0; const mk = leaf => new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uM: { value: this.M }, map: { value: null } }, vertexShader: VS, fragmentShader: `varying highp float vD; varying vec2 vU; uniform sampler2D map; void main(){ ${leaf ? 'if(texture2D(map,vU).a<.42) discard; ' : ''}gl_FragColor=vec4(vD+${OFF}.,0.,0.,1.); }` }); this.mat = mk(0); this.leaf = mk(1); this.ok = !!r.extensions.get('EXT_color_buffer_float'); }
  /** near: is there an airfield within reach? q: the picture quality (its shadow size) */
  update(scene, camE, sunDir, up, fwd, near, q, dt) {
    const U = AREA.U, mu = sunDir.dot(up); if (!near || !this.ok || mu < .02 || q < 1024) { U.uAreaOn.value = 0; if (!near) this.c = null; return; }
    const N = q >= 2048 ? 4096 : 2048, H = q >= 2048 ? 300 : 260; if (!this.rt || this.rt.width !== N) { this.rt?.dispose(); this.rt = new T.WebGLRenderTarget(N, N, { type: T.FloatType, format: T.RedFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false }); U.uAreaMap.value = this.rt.texture; this.c = null; }
    this.t += dt; const want = this.want = this.want || new T.Vector3(); want.copy(fwd).addScaledVector(up, -fwd.dot(up)).multiplyScalar(H * .42); const c = this.c, off = c ? Math.hypot(c[0] - camE[0] - want.x, c[1] - camE[1] - want.y, c[2] - camE[2] - want.z) : 1e9;
    if (!c || (this.t > .5 && (off > H * .34 || this.sun.dot(sunDir) < .99998 || AREA.dirty))) {
      this.t = 0; AREA.dirty = false; const C = this.c = [camE[0] + want.x, camE[1] + want.y, camE[2] + want.z]; void C; this.sun.copy(sunDir); this.X.crossVectors(up, sunDir).normalize(); this.Y.crossVectors(sunDir, this.X); this.mats(camE, H); const k = this.cam; k.left = k.bottom = -H; k.right = k.top = H; k.up.copy(this.Y); k.position.copy(want).addScaledVector(sunDir, 800); k.lookAt(want); k.updateProjectionMatrix(); k.updateMatrixWorld(true);
      const r = this.r, rt = r.getRenderTarget(), ov = scene.overrideMaterial, ns = r.shadowMap.needsUpdate, ev = scene.environment; r.shadowMap.needsUpdate = false; U.uAreaOn.value = 0; r.setRenderTarget(this.rt); r.clear(true, true, false); k.layers.set(LAYER); scene.overrideMaterial = this.mat; scene.environment = null; r.render(scene, k); if (AREA.leaf) { this.leaf.uniforms.map.value = AREA.leaf; k.layers.set(LEAF); scene.overrideMaterial = this.leaf; r.render(scene, k); } scene.overrideMaterial = ov; scene.environment = ev; r.setRenderTarget(rt); r.shadowMap.needsUpdate = ns;
    } else this.mats(camE, H); U.uAreaOn.value = 1;
  }
  mats(e, H) { const c = this.c, d = [c[0] - e[0], c[1] - e[1], c[2] - e[2]], X = this.X, Y = this.Y, Z = this.sun, dot = v => v.x * d[0] + v.y * d[1] + v.z * d[2], k = .5 / H; this.M.set(X.x, X.y, X.z, -dot(X), Y.x, Y.y, Y.z, -dot(Y), Z.x, Z.y, Z.z, -dot(Z), 0, 0, 0, 1); AREA.U.uAreaMat.value.set(X.x * k, X.y * k, X.z * k, .5 - dot(X) * k, Y.x * k, Y.y * k, Y.z * k, .5 - dot(Y) * k, Z.x, Z.y, Z.z, OFF + .22 - dot(Z), 0, 0, 0, 1); }
}
