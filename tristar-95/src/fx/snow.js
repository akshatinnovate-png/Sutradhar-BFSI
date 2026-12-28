// Falling snow: flakes in a box that travels with the eye, wrapped so that they stay still in the air while the aircraft moves through them.
import * as T from '../../lib/three.module.min.js';
const BOX = 44;
export class Snow {
  constructor(fx, shared, n = 9000) {
    const g = new T.InstancedBufferGeometry(), S = new Float32Array(n * 4); let k = 7; const r = () => (k = (k * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n * 4; i++) S[i] = r(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iS', new T.InstancedBufferAttribute(S, 4)); g.instanceCount = n; this.n = n; this.g = g;
    this.u = { uO: { value: new T.Vector3() }, uV: { value: new T.Vector3() }, uUp: { value: new T.Vector3() }, uA: { value: 0 }, uT: shared.uTime, uAmb: shared.uAmb, uSunC: shared.uSunC }; this.o = [0, 0, 0];
    const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: this.u, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, vertexShader: `precision highp float; in vec3 position; in vec4 iS; uniform mat4 viewMatrix,projectionMatrix; uniform vec3 uO,uV,uUp; uniform float uT; out vec2 vQ; out float vA;
void main(){ vec3 p=(fract(iS.xyz-uO)-.5)*${BOX}.; float t=uT*(.6+iS.w)+iS.x*40.; vec3 e=normalize(cross(uUp,vec3(.3,.8,.5))), f=cross(uUp,e); p+=(e*sin(t*1.7)+f*cos(t*1.3))*.35; vec4 a=viewMatrix*vec4(p,1.), b=viewMatrix*vec4(p+uV,1.); float d=length(p), s=(.014+.017*iS.w)*(1.+d*.05); vec2 ax=b.xy-a.xy; float l=length(ax); ax=l>1e-4?ax/l:vec2(0.,1.); vec2 ay=vec2(-ax.y,ax.x); a.xyz=mix(a.xyz,b.xyz,position.x*.5+.5); a.xy+=ax*position.x*s+ay*position.y*s; vQ=position.xy; vA=smoothstep(${BOX / 2}.,${BOX / 2 - 7}.,d)*smoothstep(.5,2.2,d)*min(1.,.34+s*2.4/(s+l*.3)); gl_Position=projectionMatrix*a; }`,
      fragmentShader: `precision highp float; in vec2 vQ; in float vA; uniform vec3 uAmb,uSunC; uniform float uA; out vec4 o; void main(){ float r=1.-smoothstep(.2,1.,length(vQ)); float a=r*vA*uA*.85; o=vec4((uAmb*1.5+uSunC*.07)*a,a); }` });
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false; fx.add(this.mesh);
  }
  /** amount 0..1, eye in earth coordinates, the eye's own speed, the wind, both m/s */
  update(dt, amount, camE, up, vel, wind) {
    this.mesh.visible = amount > .02; if (!this.mesh.visible) { this.c = null; return; } const u = this.u, f = [0, 1, 2].map(i => wind[i] - (up.getComponent(i)) * 1.15); this.f = (this.f || [0, 0, 0]).map((v, i) => (v + f[i] * dt) % BOX); const V = v => ((v / BOX) % 1); u.uO.value.set(V(camE[0] - this.f[0]), V(camE[1] - this.f[1]), V(camE[2] - this.f[2])); u.uV.value.set(f[0] - vel[0], f[1] - vel[1], f[2] - vel[2]).multiplyScalar(1 / 85); u.uUp.value.copy(up); u.uA.value = amount; this.g.instanceCount = Math.round(this.n * (.35 + .65 * amount));
  }
}
