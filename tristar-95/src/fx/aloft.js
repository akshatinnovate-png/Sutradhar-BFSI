// Above the city: a real layer of cumulus that can be flown through, marched at reduced size and laid over the scene behind the aircraft; and what lies under it -
// the Arabian Sea and the coastal plain - worked out per pixel to the horizon, so that nothing has to be drawn hundreds of kilometres away.
import * as T from '../../lib/three.module.min.js';
import { rng } from '../geo.js';
const B0 = 1350, B1 = 2650, KM = 46000;
export const HIGH = { uHi: { value: 0 }, uGY: { value: -5.05 }, uZen: { value: new T.Vector3() }, uMid: { value: new T.Vector3() }, uHz: { value: new T.Vector3() }, uSun: { value: new T.Vector3(0, 1, 0) }, uSC: { value: new T.Vector3() }, uNt: { value: 0 }, uCov: { value: null } };
/** put into the sky dome: the clear upper sky, and the sea and land below the horizon */
export const DOME = `uniform float uHi, uGY, uNt; uniform vec3 uZen, uMid, uHz, uSun, uSC; uniform sampler2D uCov;
vec3 aloft(vec3 n, vec3 low){ float H=max(cameraPosition.y-uGY,1.), k=uHi; float up=max(n.y,0.), hi=smoothstep(1500.,10500.,H), mu=max(dot(n,uSun),0.);
 vec3 sky=mix(uMid*mix(1.,.62,hi),uZen*mix(1.,.50,hi),smoothstep(.02,.62,up)); vec3 hz=uHz*mix(1.,.94,hi); sky=mix(sky,hz,exp(-up*mix(7.5,13.,hi))*.96); sky+=uSC*(.05*pow(mu,5.)+.10*pow(mu,60.)+.5*pow(mu,900.)); if(uSC.x>.05) sky+=uSC*6.*smoothstep(.99990,.99995,mu);
 if(n.y<0.){ float t=H/max(-n.y,1e-4); vec2 p=cameraPosition.xz+n.xz*t; float c=texture2D(uCov,p/61000.).g, c2=texture2D(uCov,p/9000.+.3).g; float coast=-3300.+2600.*(texture2D(uCov,vec2(p.x/90000.,.37)).g-.5)+900.*(texture2D(uCov,vec2(p.x/11000.,.71)).g-.5); float land=smoothstep(-160.,160.,p.y-coast);
  float fr=.03+.75*pow(1.-clamp(-n.y,0.,1.),4.5); vec3 deep=mix(vec3(.010,.050,.085),vec3(.020,.085,.105),smoothstep(-30000.,-3000.,p.y-coast))*(.35+uZen.b*1.6)*(1.-.86*uNt); vec3 sea=deep*(.86+.28*c2)+mix(uMid,uHz,.5)*fr*.62; vec3 r=normalize(vec3(n.x,-n.y,n.z)); float g=max(dot(normalize(r+vec3((c2-.5)*.05,0.,(c-.5)*.05)),uSun),0.); sea+=uSC*(.55*pow(g,46.)+.16*pow(g,9.))*(.7+.6*c2);
  vec3 soil=mix(vec3(.17,.155,.085),vec3(.26,.205,.135),c)*(.75+.5*c2); soil=mix(soil,vec3(.085,.105,.045),smoothstep(.52,.62,c2)); vec3 gl=soil*(uSC*max(uSun.y,.02)*1.1+uMid*.55); if(uNt>.4) gl+=vec3(1.,.6,.25)*.35*uNt*smoothstep(.80,.86,texture2D(uCov,p/2300.).r)*smoothstep(.48,.6,c);
  vec3 q=mix(sea,gl,land); float H0=1500., tau=.55*(1.-exp(-H/H0))/max(-n.y,.004); q=mix(hz,q,exp(-tau)); sky=mix(q,sky,smoothstep(-.0015,0.,n.y)); }
 return mix(low,sky,k); }`;
function cover() { // tileable: r cumulus groups, g broad smooth noise
  const n = 512, d = new Uint8Array(n * n * 4), r = rng(77), O = [4, 8, 16, 32, 64, 128].map(k => [k, Float32Array.from({ length: k * k }, () => r())]), f = (x, y, [k, p]) => { const X = x * k, Y = y * k, i = X | 0, j = Y | 0, u = X - i, v = Y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), P = (i, j) => p[(i % k) + (j % k) * k]; return (P(i, j) * (1 - a) + P(i + 1, j) * a) * (1 - b) + (P(i, j + 1) * (1 - a) + P(i + 1, j + 1) * a) * b; };
  for (let y = 0, q = 0; y < n; y++) for (let x = 0; x < n; x++, q += 4) { const u = x / n, v = y / n, a = f(u, v, O[0]), b = f(u, v, O[1]), c = f(u, v, O[2]), e = f(u, v, O[3]), g = f(u, v, O[4]), h = f(u, v, O[5]); d[q] = 255 * Math.min(1, Math.max(0, (.20 * a + .18 * b + .24 * c + .20 * e + .12 * g + .06 * h - .30) * 2.5)); d[q + 1] = 255 * (.36 * a + .28 * b + .18 * c + .10 * e + .08 * g); d[q + 3] = 255; }
  const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const FS = `precision highp float; precision highp sampler3D; varying vec3 vD; uniform sampler3D N3; uniform sampler2D uCov; uniform vec3 uC, uSun, uSC, uAmb, uHz; uniform float uK, uGY, uN, uJ;
float dens(vec3 p,float fine){ float h=(p.y-${B0}.)/${B1 - B0}.; if(h<0.||h>1.) return 0.; float c=textureLod(uCov,p.xz/${KM}.,0.).r; c=smoothstep(.46,.80,c); if(c<=0.) return 0.; vec4 a=texture(N3,p*vec3(.00042,.00056,.00042)); float prof=smoothstep(0.,.06,h)*smoothstep(1.,.2,h/max(.10,c)); float d=c*prof-(1.-a.r)*.58; if(fine>.5){ vec4 b=texture(N3,p*.0021+.3); d-=(1.-b.g)*.24*(.35+h); } return clamp(d*3.4,0.,1.); }
void main(){ vec3 d=normalize(vD), o=vec3(uC.x,uC.y-uGY,uC.z); float t0,t1; if(abs(d.y)<1e-4) d.y=1e-4; float a=(${B0}.-o.y)/d.y, b=(${B1}.-o.y)/d.y; t0=max(0.,min(a,b)); t1=min(max(a,b),60000.); if(t1<=t0||t0>58000.){ gl_FragColor=vec4(0.); return; } t1=min(t1,t0+17000.);
 float n=uN, L=t1-t0, T_=1., mu=dot(d,uSun), hg=mix(.75/pow(1.30-1.1*mu,1.5),.62,.45)+.06/pow(1.72-1.68*mu,1.5); vec3 S=vec3(0.); float j=fract(52.9829*fract(dot(gl_FragCoord.xy+uJ*5.588,vec2(.06711056,.00583715)))), tw=0.;
 for(float i=0.;i<n;i++){ float u=(i+j)/n; float t=t0+L*mix(u,u*u,.55), dt=L/n*mix(1.,2.*u,.55); vec3 p=o+d*t; float q=dens(p,t<9000.?1.:0.); if(q>.004){ float od=0.,s=70.; vec3 l=p; for(int k=0;k<4;k++){ l+=uSun*s; od+=dens(l,0.)*s; s*=2.; } float hh=clamp((p.y-${B0}.)/900.,0.,1.); float sh=exp(-od*.0060)*.80+exp(-od*.0012)*.26; vec3 e=uSC*sh*hg*(1.-.62*exp(-q*3.))*1.05+uAmb*(.42+.80*hh); float ex=exp(-q*dt*.013); S+=T_*(1.-ex)*e; tw+=T_*(1.-ex)*t; T_*=ex; if(T_<.012) break; } }
 float al=1.-T_; if(al<.004){ gl_FragColor=vec4(0.); return; } float dist=tw/al, f=1.-exp(-pow(dist/23000.,1.5)); S=mix(S,uHz*al,f); gl_FragColor=vec4(S,al)*uK; }`;
export class Aloft {
  constructor(r, sky, { small = false } = {}) {
    this.r = r; this.small = small; this.cov = HIGH.uCov.value = cover(); this.k = 0; this.t = 0; const H = { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }; this.rt = new T.WebGLRenderTarget(8, 8, H);
    const u = this.u = { N3: sky.u.N3, uCov: HIGH.uCov, uC: { value: new T.Vector3() }, uSun: HIGH.uSun, uSC: HIGH.uSC, uAmb: { value: new T.Vector3() }, uHz: HIGH.uHz, uK: { value: 0 }, uGY: HIGH.uGY, uN: { value: small ? 26 : 44 }, uJ: { value: 0 } };
    this.sc = new T.Scene(); this.m = new T.Mesh(new T.SphereGeometry(10, 24, 16), new T.ShaderMaterial({ side: T.BackSide, uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }', fragmentShader: FS })); this.m.frustumCulled = false; this.sc.add(this.m);
    this.v = new T.Mesh(new T.SphereGeometry(260, 24, 16), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, uniforms: { m: { value: this.rt.texture }, s: { value: new T.Vector2() } }, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, vertexShader: 'void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }', fragmentShader: `uniform sampler2D m; uniform vec2 s; void main(){ vec4 q=texture2D(m,gl_FragCoord.xy*s); if(q.a<.003) discard; vec3 c=q.rgb/q.a; gl_FragColor=vec4(c,q.a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
 gl_FragColor.rgb*=q.a; }` })); this.v.frustumCulled = false; this.v.renderOrder = 60; this.v.visible = false; this.at = new T.Vector2();
  }
  /** colours for the hour */
  light(P) { HIGH.uZen.value.set(...P.zen); HIGH.uMid.value.set(...P.mid); HIGH.uHz.value.set(...P.hor); const l = Math.hypot(...P.sun); HIGH.uSun.value.set(...P.sun).divideScalar(l); HIGH.uSC.value.set(...P.sunC).multiplyScalar(P.night > .8 ? .10 : P.I * .30); HIGH.uNt.value = P.night; this.u.uAmb.value.set(...P.cloudA); this.fog = P.fog; }
  /** before the main picture is drawn */
  draw(cam, sc, dt) {
    const H = cam.position.y - HIGH.uGY.value, s = x => x * x * (3 - 2 * x), k = this.k = s(Math.min(1, Math.max(0, (H - 420) / 700))); HIGH.uHi.value = k; const H0 = 1500; sc.fog.density = this.fog * (H < 60 ? 1 : H0 / H * (1 - Math.exp(-H / H0))); this.v.visible = k > .01; if (H > 500) cam.far = 60000; else cam.far = 20000; if (!this.v.visible) return;
    const r = this.r, w = r.vw?.w || r.domElement.width, h = r.vw?.h || r.domElement.height, q = this.small ? .34 : .5, W = Math.max(8, Math.round(w * q)), Z = Math.max(8, Math.round(h * q)); if (this.rt.width !== W || this.rt.height !== Z) this.rt.setSize(W, Z); this.v.material.uniforms.s.value.set(1 / w, 1 / h); this.u.uC.value.copy(cam.position); this.u.uK.value = k; this.t = (this.t + 1) % 8; this.u.uJ.value = 0; const o = r.getRenderTarget(), ac = r.autoClear; r.autoClear = true; r.setRenderTarget(this.rt); r.render(this.sc, cam); r.setRenderTarget(o); r.autoClear = ac;
  }
  /** how much cloud is round a point: for bumps and grey windows */
  inside(p) { const h = p.y - HIGH.uGY.value; if (h < B0 || h > B1) return 0; const n = 512, d = this.cov.image.data, f = v => ((Math.floor(v / KM * n) % n) + n) % n, c = d[(f(p.x) + f(p.z) * n) * 4] / 255; return Math.min(1, Math.max(0, (c - .5) * 4)); }
}
