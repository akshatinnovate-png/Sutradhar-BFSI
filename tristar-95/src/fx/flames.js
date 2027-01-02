// Burning fuel in the wind: a tongue of fire marched through, torn by noise that runs aft with the air. White-hot at the root, orange, then red rags and soot. Standing still it climbs instead.
import * as T from '../../lib/three.module.min.js';
import { MIST, MU } from './mist.js';
const N = 12, HEAD = 'precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;\n';
export class Flames {
  /** P: the particle system whose uniforms and depth are shared */
  constructor(fx, P, { inner = false, n = 0 } = {}) {
    const DEF = inner ? '#define INNER\n' : '';
    this.L = new Map(); this.u = { ...MU, ...P.u, uFT: { value: 0 }, uGx: { value: 1 } }; const u = this.u; this.P = P;
    const g = new T.InstancedBufferGeometry(), b = new T.BoxGeometry(2, 2, 2); g.setAttribute('position', b.attributes.position); g.setIndex(b.index); const at = this.at = ['iP', 'iX', 'iY'].map(n => { const a = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); return a; }); void at; this.g = g;
    const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: u, transparent: true, depthTest: inner, depthWrite: false, side: inner ? T.FrontSide : T.BackSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
      vertexShader: HEAD + DEF + `uniform mat4 modelMatrix; uniform vec3 cameraPosition; in vec3 position; in vec4 iP,iX,iY; uniform mat4 viewMatrix,projectionMatrix; out vec3 vW; flat out vec4 vP,vX,vY; void main(){ vec3 z=cross(iX.xyz,iY.xyz); vec3 w=iP.xyz+iX.xyz*(position.x*.5+.5)*iX.w+(iY.xyz*position.y+z*position.z)*iY.w; mat3 R=mat3(modelMatrix); w=(modelMatrix*vec4(w,1.)).xyz; vW=w-cameraPosition; vP=vec4((modelMatrix*vec4(iP.xyz,1.)).xyz-cameraPosition,iP.w); vX=vec4(R*iX.xyz,iX.w); vY=vec4(R*iY.xyz,iY.w); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: HEAD + DEF + MIST + `uniform sampler2D tDepth; uniform vec4 uZ; uniform vec2 uRes; uniform sampler3D tShape; uniform float uFT,uGx; uniform vec3 uAmb,uSunC; uniform mat4 viewMatrix; in vec3 vW; flat in vec4 vP,vX,vY; out vec4 o;
float linZ(float z){ return uZ.z>0.?uZ.x*uZ.y/(uZ.x+z*(uZ.y-uZ.x)):uZ.x*uZ.y/(uZ.y-z*(uZ.y-uZ.x)); }
void main(){ vec3 V=normalize(vW), X=vX.xyz, Y=vY.xyz, Z=cross(X,Y); float L=vX.w, W=vY.w, H=vP.w;
 vec3 ro=-vP.xyz; ro=vec3(dot(ro,X)/L,dot(ro,Y)/W,dot(ro,Z)/W); vec3 rd=vec3(dot(V,X)/L,dot(V,Y)/W,dot(V,Z)/W); vec3 iv=1./(rd+vec3(1e-7)), a=(vec3(0.,-1.,-1.)-ro)*iv, b=(vec3(1.,1.,1.)-ro)*iv, lo=min(a,b), hi=max(a,b); float t0=max(max(lo.x,lo.y),max(lo.z,0.)), t1=min(hi.x,min(hi.y,hi.z));
 #ifndef INNER
 float cz=-dot(V,vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z)); float sz=linZ(texture(tDepth,gl_FragCoord.xy/uRes).r)/max(cz,.05); t1=min(t1,sz);
 #endif
 if(t1<=t0) discard;
 const int S=20; float dt=(t1-t0)/float(S), j=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))); vec3 C=vec3(0.); float A=1.; float sh=vY.x*3.1+vX.y*1.7;
 for(int i=0;i<S;i++){ float t=t0+(float(i)+j)*dt; vec3 p=ro+rd*t; float x=p.x; float w=.20+.62*pow(x,.75); 
 #ifdef INNER
 w=.66-.18*x; vec3 q=vec3(p.x*L*.62-uFT*.95, p.yz*W*.9+sh);
 #else
 vec3 q=vec3(p.x*L*.045-uFT*1.15, p.yz*W*.085+sh);
 #endif
 float n=texture(tShape,q).r, n2=texture(tShape,q*2.9+vec3(-uFT*1.4,.3,.1)).r; vec2 yz=p.yz+(vec2(n,n2)-.5)*.75*x; float r=length(yz)/w;
  float e=(1.-r)*1.35+(n-.55)*(1.1+2.0*x)+(n2-.5)*(.5+1.1*x); float fade=(1.-smoothstep(.45,1.,x+(n-.5)*.4))*smoothstep(0.,.03,x); float d=clamp(e*1.9,0.,1.)*fade; if(d<.004) continue;
  if(H<0.){ float v=-H, kk=v>1.5?1.:.34; vec3 em=(v>1.5?vec3(.035,.031,.028):vec3(.80,.83,.86))*(uSunC*.16*(.5+n)+uAmb*1.5); d*=(1.-x)*smoothstep(0.,v>1.5?.12:.02,x); float al=1.-exp(-d*dt/W*3.2*kk); C+=A*al*em; A*=1.-al; if(A<.03) break; continue; }
  float heat=clamp(d*1.25-x*.62+(n2-.5)*.5+.18,0.,1.)*H; vec3 em=mix(vec3(.55,.07,.008),vec3(2.6,.72,.08),smoothstep(.05,.5,heat)); em=mix(em,vec3(5.2,3.0,.95),smoothstep(.5,1.,heat)); float k=d*dt/W*rdL(L,W,rd); float al=1.-exp(-k*(2.2+1.6*x)); C+=A*al*em*(1.7-.9*x)*uGx; A*=1.-al*(.55+.4*x); if(A<.03) break; }
 #ifdef INNER
 float f=1.;
 #else
 float f=exp(-mistTau(V,length(vP.xyz)));
 #endif
 o=vec4(C*f,(1.-A)*.92); }`.replace('rdL(L,W,rd)', '3.2') });
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false; fx.add(this.mesh);
  }
  /** k: name of the fire, so that it is one fire from frame to frame; p: root, ECEF; d: unit vector the flame points along; L, W: length and half width, m; h: heat, or -1 a veil of fuel mist, -2 black smoke */
  set(k, p, d, L, W, h) { let e = this.L.get(k); if (!e) this.L.set(k, e = { s: 0 }); e.p = p; e.d = d; e.L = L; e.W = W; e.h = h; e.t = .15; }
  clear() { this.L.clear(); }
  update(dt, cam) {
    this.u.uFT.value = (this.u.uFT.value + dt) % 1000; let n = 0; const [P, X, Y] = this.at.map(a => a.array);
    for (const [k, e] of this.L) { e.t -= dt; e.s = Math.min(1, e.s + dt * 2.5); if (e.t < 0) { this.L.delete(k); continue; } if (n >= N) break; const d = e.d, a = Math.abs(d[0]) < .8 ? [1, 0, 0] : [0, 1, 0]; let y = [a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]]; const l = Math.hypot(...y); y = y.map(v => v / l); const fl = .9 + .1 * Math.sin(this.u.uFT.value * 17 + n * 2); P.set([e.p[0] - cam[0], e.p[1] - cam[1], e.p[2] - cam[2], e.h], n * 4); X.set([...d, e.L * (.3 + .7 * e.s) * fl], n * 4); Y.set([...y, e.W * (.5 + .5 * e.s)], n * 4); n++; }
    if (n) for (const a of this.at) a.needsUpdate = true; this.g.instanceCount = n; this.mesh.visible = n > 0;
  }
}
