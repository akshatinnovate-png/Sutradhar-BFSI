// Sky for ground scenes: haze-laden tropical air with fair-weather cumulus and high cirrus, marched once into a panorama and then simply shown. The panorama is
// first drawn small, then refined in tiles over the following frames so nothing stalls. It also lights the scene (PMREM) and gives the fog its colours.
import * as T from '../../lib/three.module.min.js';
import { rng } from '../geo.js';
import { HIGH, DOME } from './aloft.js';
/** low smoke haze: density at the ground, 1/scale height, ground level, patchiness; and its colour. Nothing is drawn where a material does not carry these. */
export const SMOG = { uSmog: { value: new T.Vector4(0, .02, 0, 0) }, uSmogC: { value: new T.Color(0, 0, 0) }, uHor: { value: new T.Color(0, 0, 0) } };
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const FS = `precision highp float; precision highp sampler3D; varying vec2 vUv; uniform vec3 sun, zen, mid, hor, glow, sunC, gnd, cloudA; uniform float cover, stars; uniform sampler3D N3;
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n2(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.7; a*=.5; } return s; }
float dens(vec3 p,bool fine){ float h=(p.y-1250.)/1500.; if(h<0.||h>1.) return 0.; vec2 q=p.xz*.00016; float c=fb(q*1.9+11.)*.62+n2(q*.55+4.)*.5; c=smoothstep(1.-cover,1.-cover+.30,c); if(c<=0.) return 0.; vec4 a=texture(N3,p*vec3(.00042,.00052,.00042)); float prof=smoothstep(0.,.07,h)*smoothstep(1.,.25,h/max(.12,c)); float d=c*prof-(1.-a.r)*.62; if(fine){ vec4 b=texture(N3,p*.0019+.3); d-=(1.-b.g)*.20*(.35+h); d-=(1.-texture(N3,p*.0068).g)*.07; } return clamp(d*3.6,0.,1.); }
void main(){ float th=(vUv.x-.5)*6.2831853, ph=(vUv.y-.5)*3.14159265; vec3 d=vec3(cos(ph)*cos(th),sin(ph),cos(ph)*sin(th)); float y=max(d.y,0.), mu=dot(d,sun);
 vec3 c=mix(mid,zen,smoothstep(.10,.75,y)); float hz=exp(-y*7.5); vec3 H=hor*(1.+.42*pow(max(mu*.5+.5,0.),4.)); c=mix(c,H,hz*.94); c+=glow*(.20*pow(max(mu,0.),6.)+.30*pow(max(mu,0.),42.)+.55*pow(max(mu,0.),380.)); c+=sunC*14.*smoothstep(.99986,.99993,mu);
 if(stars>0.){ vec2 g=vec2(th*cos(ph)*330.,ph*330.); vec2 id=floor(g); float s=step(.9972,h2(id)); c+=stars*s*smoothstep(.5,.1,length(fract(g)-.5))*smoothstep(.05,.35,y)*h2(id+3.); }
 // cirrus: combed streaks
 if(d.y>.02){ vec2 p=d.xz/(d.y+.05)*1.4; float w=fb(vec2(p.x*.55+p.y*.35,p.y*2.6-p.x*.8)+fb(p*.7)*1.4); float ci=smoothstep(.50,.86,w)*smoothstep(.03,.22,d.y)*.42; c=mix(c,mix(cloudA*1.5,sunC*.42,.55)+glow*.35*pow(max(mu,0.),8.),ci); }
 // cumulus
 if(d.y>.012){ float t0=1250./d.y,t1=min(2750./d.y,34000.); if(t0<30000.){ float L=t1-t0; int n=int(clamp(L/70.,34.,72.)); float dt=L/float(n), T_=1.; vec3 S=vec3(0.); float t=t0+dt*h2(gl_FragCoord.xy); float hg=mix(.75/(pow(1.+.55*.55-1.1*mu,1.5)),.62,.42)+.05/pow(1.+.72-1.7*mu*.98,1.5); for(int i=0;i<n;i++){ vec3 p=d*t; float q=dens(p,true); if(q>.004){ float od=0.,s=50.; vec3 l=p; for(int j=0;j<5;j++){ l+=sun*s; od+=dens(l,j<2)*s; s*=1.75; } float hh=clamp((p.y-1250.)/1100.,0.,1.); float sh=exp(-od*.0062)*.80+exp(-od*.0013)*.24; float pw=1.-.72*exp(-q*3.2); vec3 e=sunC*sh*hg*pw*.98+cloudA*(.50+.75*hh)+H*.10*(1.-hh); float ex=exp(-q*dt*.0125); S+=T_*(1.-ex)*e; T_*=ex; if(T_<.01) break; } t+=dt; } float fade=1.-exp(-pow(t0/16500.,1.9)); S=mix(S,H*(1.-T_),fade); c=c*T_+S; } }
 if(d.y<0.) c=mix(H,gnd,smoothstep(0.,-.12,d.y)); gl_FragColor=vec4(max(c,0.),1.); }`;
function noise3() { const n = 64, d = new Uint8Array(n ** 3 * 4), r = rng(9), P = k => Array.from({ length: k ** 3 }, () => [r(), r(), r()]), W = [[4, P(4)], [8, P(8)], [16, P(16)]]; const wor = (x, y, z, [k, p]) => { const X = x * k, Y = y * k, Z = z * k, a = X | 0, b = Y | 0, c = Z | 0; let m = 9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let l = -1; l < 2; l++) { const q = p[((a + i + k) % k) + k * (((b + j + k) % k) + k * ((c + l + k) % k))], e = a + i + q[0] - X, f = b + j + q[1] - Y, g = c + l + q[2] - Z, h = e * e + f * f + g * g; if (h < m) m = h; } return 1 - Math.min(1, Math.sqrt(m)); }; for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) { const a = wor(x / n, y / n, z / n, W[0]), b = wor(x / n, y / n, z / n, W[1]), c = wor(x / n, y / n, z / n, W[2]); d[i] = 255 * (a * .60 + b * .28 + c * .12); d[i + 1] = 255 * (b * .6 + c * .4); } const t = new T.Data3DTexture(d, n, n, n); t.format = T.RGBAFormat; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.needsUpdate = true; return t; }
export const TIMES = {
  afternoon: { label: 'Afternoon', sun: [-.52, .40, -.70], zen: [.085, .215, .52], mid: [.29, .46, .70], hor: [.80, .70, .55], glow: [1.0, .66, .34], sunC: [1.0, .76, .49], I: 5.6, env: .62, haze: [.645, .60, .525], cloudA: [.42, .47, .56], gnd: [.34, .30, .24], cover: .47, exp: .80, fog: .00030, night: 0, stars: 0 },
  noon: { label: 'Midday', sun: [-.25, .90, -.36], zen: [.10, .26, .60], mid: [.36, .56, .82], hor: [.80, .82, .82], glow: [.8, .72, .6], sunC: [1.0, .94, .84], I: 5.2, env: .7, haze: [.62, .66, .69], cloudA: [.55, .62, .72], gnd: [.36, .34, .29], cover: .44, exp: .74, fog: .00024, night: 0, stars: 0 },
  dusk: { label: 'Sunset', sun: [-.80, .085, -.59], zen: [.070, .105, .24], mid: [.30, .27, .35], hor: [.90, .47, .23], glow: [1.25, .52, .16], sunC: [1.0, .47, .18], I: 3.0, env: .85, haze: [.46, .29, .22], cloudA: [.24, .22, .29], gnd: [.17, .13, .11], cover: .50, exp: 1.12, fog: .00036, night: .55, stars: .1 },
  night: { label: 'Night', sun: [.62, .55, -.42], zen: [.0035, .006, .016], mid: [.009, .012, .024], hor: [.050, .037, .027], glow: [.012, .014, .02], sunC: [1.0, .78, .52], I: .16, env: 1, haze: [.024, .0195, .021], cloudA: [.012, .012, .017], gnd: [.012, .010, .008], cover: .40, exp: 1.35, fog: .00034, night: 1, stars: 1.1 },
};
export class LightSky {
  constructor(renderer, { size = 3072, radius = 5200 } = {}) {
    this.r = renderer; this.size = size; const u = this.u = { N3: { value: noise3() } }; for (const k of ['sun', 'zen', 'mid', 'hor', 'glow', 'sunC', 'gnd', 'cloudA']) u[k] = { value: new T.Vector3() }; u.cover = { value: .4 }; u.stars = { value: 0 }; this.q = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: u, depthTest: false, depthWrite: false })); this.q.frustumCulled = false; this.qs = new T.Scene(); this.qs.add(this.q); this.qc = new T.Camera();
    const rt = (w, h) => { const t = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); t.texture.mapping = T.EquirectangularReflectionMapping; t.texture.wrapS = T.RepeatWrapping; return t; }; this.lo = rt(Math.min(1024, size), Math.min(1024, size) / 2); this.hi = rt(size, size / 2); this.pm = new T.PMREMGenerator(renderer); this.tiles = 0;
    this.mesh = new T.Mesh(new T.SphereGeometry(radius, 48, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { m: { value: this.lo.texture }, ...SMOG, ...HIGH }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `${DOME}
uniform sampler2D m; uniform vec4 uSmog; uniform vec3 uSmogC; varying vec3 d; void main(){ vec3 n=normalize(d); vec2 uv=vec2(atan(n.z,n.x)/6.2831853+.5,asin(clamp(n.y,-1.,1.))/3.14159265+.5); vec3 c=textureLod(m,uv,0.).rgb; if(uHi>.001) c=aloft(n,c); if(uSmog.x>0.){ float h=max(0.,(cameraPosition.y-uSmog.z)*uSmog.y), y=n.y+.004*sin(atan(n.z,n.x)*9.)*uSmog.w, tau=uSmog.x/uSmog.y*exp(-h)/max(y,.0085); if(y<0.) tau=uSmog.x*7000.*exp(-min(h,2.5+22.*uHi)*.5); c=mix(c,uSmogC*(1.+.25*dot(c,vec3(.33))),1.-exp(-min(tau,3.2))); } gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = -10;
  }
  set(name) { const p = this.p = { ...TIMES[name] }, l = Math.hypot(...p.sun); p.sun = p.sun.map(v => v / l); for (const k of ['sun', 'zen', 'mid', 'hor', 'glow', 'gnd', 'cloudA']) this.u[k].value.set(...p[k]); this.u.sunC.value.set(...p.sunC).multiplyScalar(p.I * (p.night > .8 ? .11 : .30)); this.u.cover.value = p.cover; this.u.stars.value = p.stars; this.draw(this.lo, null); this.mesh.material.uniforms.m.value = this.lo.texture; if (this.envRT) this.envRT.dispose(); this.envRT = this.pm.fromEquirectangular(this.lo.texture); this.env = this.envRT.texture; this.tiles = this.size > 1024 ? 1 : 0; return p; }
  draw(rt, sc) { const r = this.r, o = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false; rt.scissorTest = !!sc; if (sc) rt.scissor.set(...sc); r.setRenderTarget(rt); r.render(this.qs, this.qc); r.setRenderTarget(o); r.autoClear = ac; }
  /** refine one tile per frame */
  update() { if (!this.tiles) return; const N = 12, M = 5, i = this.tiles - 1, w = Math.ceil(this.size / N), h = Math.ceil((this.size / 4 + 4) / M), x = i % N, y = Math.floor(i / N); this.draw(this.hi, [x * w, this.size / 4 - 4 + y * h, w, h]); if (++this.tiles > N * M) { this.tiles = 0; this.draw(this.hi, [0, 0, this.size, this.size / 4 - 4]); this.mesh.material.uniforms.m.value = this.hi.texture; } }
}
/** aerial perspective that knows where the sun is; must run before any material compiles */
export function sunFog() { const C = T.ShaderChunk; if (C._sf) return; C._sf = 1; C.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogV;\n#endif'; C.fog_vertex = '#ifdef USE_FOG\n vFogDepth=-mvPosition.z; vFogV=mvPosition.xyz;\n#endif'; C.fog_pars_fragment = C.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vFogV; uniform vec4 uSmog; uniform vec3 uSmogC, uHor;'); C.fog_fragment = `#ifdef USE_FOG
 { float fd=length(vFogV), ff=1.-exp(-fd*fogDensity*(1.+fd*fogDensity*.9)); vec3 fc=fogColor; if(uHor.r>0.) fc=mix(fc,uHor,smoothstep(1800.,8500.,fd)*.8);
#if defined(STANDARD) && NUM_DIR_LIGHTS > 0
 float fm=max(dot(normalize(vFogV),directionalLights[0].direction),0.); fc+=directionalLights[0].color*(.012*pow(fm,3.)+.028*pow(fm,14.));
#endif
 gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,ff);
 if(uSmog.x>0.){ vec3 wd=vec3(dot(viewMatrix[0].xyz,vFogV),dot(viewMatrix[1].xyz,vFogV),dot(viewMatrix[2].xyz,vFogV)), wp=cameraPosition+wd; float a=max(0.,(cameraPosition.y-uSmog.z)*uSmog.y), b=max(0.,(wp.y-uSmog.z)*uSmog.y), k=b-a, m=abs(k)>.002?(exp(-a)-exp(-b))/k:exp(-a); vec2 q=wp.xz*.0021; float pt=1.+uSmog.w*(sin(q.x+1.7*sin(q.y*.7))*sin(q.y*1.3+sin(q.x*.6))+.5*sin(q.x*2.7+q.y*1.9)); float tau=uSmog.x*min(fd,2600.+fd*.18)*m*pt;
 vec3 sc=uSmogC;
#if defined(STANDARD) && NUM_DIR_LIGHTS > 0
 sc+=directionalLights[0].color*.022*pow(max(dot(normalize(vFogV),directionalLights[0].direction),0.),6.);
#endif
 gl_FragColor.rgb=mix(gl_FragColor.rgb,sc,1.-exp(-tau)); } }
#endif`; }
