// What a lens and an eye add to the picture: light that spills round bright windows and lamps, soft shade where things meet, beams from a low sun,
// a gentle film grade, and a sharp enlargement when the scene is drawn smaller than the screen. No grain.
import * as T from '../../lib/three.module.min.js';
import { FullScreen } from './fsq.js';
const Z = `uniform sampler2D tZ; uniform vec4 uC; uniform vec2 uT; float lz(vec2 u){ return uC.x*uC.y/(uC.y-textureLod(tZ,u,0.).r*(uC.y-uC.x)); } vec3 vp(vec2 u,float z){ return vec3((u*2.-1.)*uT*z,z); }`;
const q = v => ({ value: v ?? null }), v2 = () => q(new T.Vector2());
export class Film {
  constructor(r, { small = false } = {}) {
    this.r = r; this.small = small; this.level = 3; this.w = this.h = 0; this.C = new T.Vector4(); this.K = new T.Vector2(); const cam = { tZ: q(), uC: q(this.C), uT: q(this.K) };
    this.uAo = { ...cam, px: v2(), uR: q(1), uS: q(1) };
    this.ao = new FullScreen(`${Z} uniform vec2 px; uniform float uR,uS; in vec2 vUv; out vec4 o;
void main(){ float z=lz(vUv); if(z>uR*90.){ o=vec4(1.); return; } vec3 P=vp(vUv,z);
 vec2 e=vec2(px.x,0.), f=vec2(0.,px.y); float zl=lz(vUv-e),zr=lz(vUv+e),zd=lz(vUv-f),zu=lz(vUv+f);
 vec3 dx=abs(zl-z)<abs(zr-z)?P-vp(vUv-e,zl):vp(vUv+e,zr)-P, dy=abs(zd-z)<abs(zu-z)?P-vp(vUv-f,zd):vp(vUv+f,zu)-P, N=normalize(cross(dx,dy)); if(N.z>0.) N=-N;
 float R=uR*(1.+z*.02), rp=min(uS*R/z,.11), a=6.2831853*fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))), s=0., as=px.y/px.x;
 if(rp<px.y*1.5){ o=vec4(1.); return; }
 for(int i=0;i<11;i++){ float t=(float(i)+.5)/11., g=a+t*6.2831853*3.; vec2 u=vUv+vec2(cos(g)/as,sin(g))*rp*t; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.){ s+=s/float(i+1); continue; } vec3 v=vp(u,lz(u))-P; float d=dot(v,v), w=max(0.,1.-d/(R*R)); s+=w*w*max(0.,dot(v,N)-.004*z-.006)/(d+.0025*R); }
 o=vec4(1.-.62*(1.-exp(-s*R*.17))); }`, this.uAo);
    this.uBl = { ...cam, t: q(), d: v2() };
    this.bl = new FullScreen(`${Z} uniform sampler2D t; uniform vec2 d; in vec2 vUv; out vec4 o; void main(){ float z=lz(vUv), s=0., w=0.; for(int i=-4;i<=4;i++){ vec2 u=vUv+d*float(i); float k=exp(-float(i*i)*.09)*max(0.,1.-abs(lz(u)-z)*22./(z+.4)); s+=texture(t,u).r*k; w+=k; } o=vec4(s/max(w,1e-4)); }`, this.uBl);
    this.uDn = { t: q(), px: v2(), th: q(0) };
    this.dn = new FullScreen(`uniform sampler2D t; uniform vec2 px; uniform float th; in vec2 vUv; out vec4 o; vec3 s(vec2 d){ vec3 c=min(texture(t,vUv+d*px).rgb,vec3(24.)); return th>0.?c/(1.+max(c.r,max(c.g,c.b))*.35):c; }
void main(){ vec3 c=s(vec2(0))*.25+(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125+(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625; if(th>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(th*.5,th*1.6,l); } o=vec4(max(c,0.),1.); }`, this.uDn);
    this.uUp = { t: q(), t2: q(), px: v2(), k: q(.8) };
    this.up = new FullScreen('uniform sampler2D t,t2; uniform vec2 px; uniform float k; in vec2 vUv; out vec4 o; void main(){ vec3 c=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) c+=texture(t,vUv+vec2(x,y)*px).rgb*float((2-abs(x))*(2-abs(y))); o=vec4(texture(t2,vUv).rgb+c/16.*k,1.); }', this.uUp);
    this.uSh = { ...cam, t: q(), uS: q(new T.Vector3()), uE: q(1) };
    this.sh = new FullScreen(`${Z} uniform sampler2D t; uniform vec3 uS; uniform float uE; in vec2 vUv; out vec4 o; void main(){ vec2 d=(uS.xy-vUv)*.92; float j=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); vec3 s=vec3(0.); float w=1.,W=0.; for(int i=0;i<28;i++){ vec2 u=vUv+d*(float(i)+j)/28.; float sky=step(.99999,textureLod(tZ,u,0.).r); vec3 c=min(texture(t,u).rgb*uE,vec3(4.)); float l=max(c.r,max(c.g,c.b)); s+=c*sky*smoothstep(.35,1.6,l)*w; W+=w; w*=.965; } o=vec4(s/W*uS.z,1.); }`, this.uSh);
    this.uF = { t: q(), tA: q(), tB: q(), tS: q(), uE: q(1), uA: q(1), uB: q(1), uSh: q(0), uV: q(1), px: v2(), uK: q(0), uP: q(0), uX: q(2.0) };
    this.fin = new FullScreen(`uniform sampler2D t,tA,tB,tS; uniform float uX,uE,uA,uB,uSh,uV,uK,uP; uniform vec2 px; in vec2 vUv; out vec4 o;
vec3 aces(vec3 x){ const mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*(x*uE/.6); x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(b*x,0.,1.); }
vec3 agx(vec3 c){ c=mat3(.6274,.0691,.0164,.3293,.9195,.0880,.0433,.0113,.8956)*c; c=mat3(.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859)*c; c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);
        vec3 a=c*c, b=a*a; c=15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232; float l=dot(c,vec3(.2126,.7152,.0722)); c=pow(max(c,0.),vec3(1.36)); l=dot(c,vec3(.2126,.7152,.0722)); c=l+(c-l)*1.3;
        c=mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405)*c; c=pow(max(c,0.),vec3(2.2)); return clamp(mat3(1.6605,-.1246,-.0182,-.5876,1.1329,-.1006,-.0728,-.0083,1.1187)*c,0.,1.); }
vec3 enc(vec3 c){ return mix(pow(c,vec3(.41666))*1.055-.055,c*12.92,vec3(lessThanEqual(c,vec3(.0031308)))); }
vec3 cub(vec2 u){ vec2 s=1./px, p=u*s, c=floor(p-.5)+.5, f=p-c, w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w=w1+w2, a=(c-1.)*px, b=(c+w2/w)*px, d=(c+2.)*px;
 return max((texture(t,vec2(b.x,a.y)).rgb*w.x*w0.y+texture(t,vec2(a.x,b.y)).rgb*w0.x*w.y+texture(t,b).rgb*w.x*w.y+texture(t,vec2(d.x,b.y)).rgb*w3.x*w.y+texture(t,vec2(b.x,d.y)).rgb*w.x*w3.y)/(w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y),0.); }
void main(){ vec2 c=vUv-.5; vec3 m=uP>.5?cub(vUv):texture(t,vUv).rgb;
 if(uK>0.){ vec3 a=texture(t,vUv+vec2(px.x,0.)).rgb,b=texture(t,vUv-vec2(px.x,0.)).rgb,d=texture(t,vUv+vec2(0.,px.y)).rgb,e=texture(t,vUv-vec2(0.,px.y)).rgb, lo=min(m,min(min(a,b),min(d,e))), hi=max(m,max(max(a,b),max(d,e))); m=clamp(m+(m*4.-a-b-d-e)*uK*(.25/(1.+(hi-lo)*2.)),lo*.86,hi*1.08); }
 float l=dot(m,vec3(.3,.59,.11))*uE, a=mix(1.,texture(tA,vUv).r,uA*(1.-smoothstep(.9,3.2,l))); m*=mix(vec3(a),pow(vec3(a),vec3(.80,1.02,1.12)),.7);
 vec3 bl=texture(tB,vUv).rgb; m+=bl*uB*vec3(1.05,.98,.90); m+=texture(tS,vUv).rgb*uSh/uE;
 vec3 g=enc(agx(m*uE*uX)); float L=dot(g,vec3(.3,.59,.11)); g=mix(vec3(L),g,1.07);  g+=vec3(.010,.004,-.008)*smoothstep(.35,.95,L)+vec3(-.004,.001,.008)*(1.-smoothstep(0.,.35,L)); g*=1.-uV*smoothstep(.16,.62,dot(c,c)*1.5)*.18;
 vec3 n=fract(vec3(gl_FragCoord.xyx)*vec3(.1031,.1030,.0973)); n+=dot(n,n.yxz+33.33); o=vec4(g+(fract((n.x+n.y)*n.z)-.5)/255.,1.); }`, this.uF);
    const one = (...c) => { const t = new T.DataTexture(new Uint8Array(c), 1, 1); t.needsUpdate = true; return t; }; this.white = one(255, 255, 255, 255); this.black = one(0, 0, 0, 255); this.S = new T.Vector3();
  }
  size(w, h) {
    w = Math.max(16, Math.round(w)); h = Math.max(16, Math.round(h)); const n = this.level > 1 ? 4 : 2; if (this.w === w && this.h === h && this.n === n) return; this.free(); this.w = w; this.h = h; this.n = n; const H = { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }, D = new T.DepthTexture(w, h, T.UnsignedInt248Type); D.format = T.DepthStencilFormat; D.minFilter = D.magFilter = T.NearestFilter;
    this.rt = new T.WebGLRenderTarget(w, h, { ...H, depthBuffer: true, stencilBuffer: true, samples: n, depthTexture: D }); const R = (a, b, o = H) => new T.WebGLRenderTarget(Math.max(2, a >> 0), Math.max(2, b >> 0), o), A = { ...H, type: T.UnsignedByteType }; this.a = [R(w / 2, h / 2, A), R(w / 2, h / 2, A)]; this.m = []; this.u = []; for (let i = 1; i < 7 && (h >> i) > 6; i++) { this.m.push(R(w >> i, h >> i)); this.u.push(R(w >> i, h >> i)); } this.s = R(w / 4, h / 4);
  }
  free() { for (const t of [this.rt, ...this.a || [], ...this.m || [], ...this.u || [], this.s]) t?.dispose(); if (this.rt) this.rt.depthTexture?.dispose(); this.w = 0; }
  begin() { this.r.setRenderTarget(this.rt); }
  /** cam: the camera of the outside world; sun: direction towards it; o: exposure, inside (shorter shade), night */
  end(cam, sun, o) {
    const r = this.r, { w, h, rt } = this, L = this.level, ac = r.autoClear; r.autoClear = false; const D = rt.depthTexture, F = this.uF; this.C.set(cam.near, cam.far, 0, 0); const ty = 1 / cam.projectionMatrix.elements[5], tx = 1 / cam.projectionMatrix.elements[0]; this.K.set(tx, ty); F.t.value = rt.texture; F.tA.value = this.white; F.tS.value = this.black; F.uSh.value = 0;
    if (L > 2 && !o.noAo) { const u = this.uAo; u.tZ.value = D; u.px.value.set(1 / w, 1 / h); u.uR.value = o.inside ? .42 : 1.1; u.uS.value = .5 / ty; this.ao.render(r, this.a[0]); const b = this.uBl; b.tZ.value = D; b.t.value = this.a[0].texture; b.d.value.set(2 / w, 0); this.bl.render(r, this.a[1]); b.t.value = this.a[1].texture; b.d.value.set(0, 2 / h); this.bl.render(r, this.a[0]); F.tA.value = this.a[0].texture; F.uA.value = .85; }
    let src = rt.texture, pw = w, ph = h; if (L > 1) this.m.forEach((m, i) => { const u = this.uDn; u.t.value = src; u.px.value.set(1 / pw, 1 / ph); u.th.value = i ? 0 : .95 / o.exposure; this.dn.render(r, m); src = m.texture; pw = m.width; ph = m.height; });
    if (L > 1) for (let i = this.m.length - 2; i >= 0; i--) { const u = this.uUp, a = i === this.m.length - 2 ? this.m[i + 1] : this.u[i + 1]; u.t.value = a.texture; u.t2.value = this.m[i].texture; u.px.value.set(1 / a.width, 1 / a.height); u.k.value = .86; this.up.render(r, this.u[i]); } F.tB.value = L > 1 ? this.u[0].texture : this.black; F.uB.value = o.night ? .11 : .075;
    if (L > 2 && !o.night) { const s = this.S.copy(sun).multiplyScalar(1000).add(cam.position).project(cam), f = sun.x * -cam.matrixWorld.elements[8] + sun.y * -cam.matrixWorld.elements[9] + sun.z * -cam.matrixWorld.elements[10]; const k = f > .05 ? Math.max(0, 1 - Math.max(0, Math.hypot(s.x * .8, s.y * .8) - .7) / 1.1) : 0; if (k > .02) { const u = this.uSh; u.tZ.value = D; u.t.value = this.m[0].texture; u.uS.value.set(s.x * .5 + .5, s.y * .5 + .5, k); u.uE.value = o.exposure; this.sh.render(r, this.s); F.tS.value = this.s.texture; F.uSh.value = .22; } }
    const cw = r.domElement.width, up = cw / w; F.uE.value = o.exposure; F.px.value.set(1 / w, 1 / h); F.uP.value = up > 1.02 ? 1 : 0; F.uK.value = up > 1.02 ? .55 : .28; r.setRenderTarget(null); this.fin.render(r, null); r.autoClear = ac;
  }
}
