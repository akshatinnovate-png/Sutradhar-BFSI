// Volumetric clouds, crepuscular rays and low-level haze, ray-marched at reduced resolution with temporal accumulation.
import * as T from '../../lib/three.module.min.js';
import { FullScreen } from './fsq.js';
import { SKY } from './atmosphere.js'; import { hire } from '../hire.js';
export const PER = [9600, 1130, 213000, 71000]; // tiling periods in metres: shape, erosion, weather, weather 2
export const CLOUD = /* glsl */`
uniform sampler3D tShape, tErode; uniform vec3 uO0,uO1,uO2,uO3; uniform float uCov,uBase,uTop,uDens,uCamAlt; uniform vec3 uCUp; 
float altOf(vec3 p){ float z=dot(p,uCUp); return uCamAlt+z+max(0.,dot(p,p)-z*z)/(2.*(6371000.+uCamAlt)); }
float weather(vec3 p){ float a=textureLod(tShape,p/213000.+uO2,0.).g, b=textureLod(tShape,p/71000.+uO3,0.).g; return clamp((a*.62+b*.38-.5)*2.6+uCov*1.5-.45,0.,1.); }
float cloudTop(float w){ return mix(uBase+650.,uTop,w*w*sqrt(w)); }
float dens(vec3 p,float alt,float w,bool fine){ float top=cloudTop(w), h=(alt-uBase)/(top-uBase); if(h<=0.||h>=1.||w<=.01) return 0.;
  float prof=smoothstep(0.,.09,h)*(1.-smoothstep(.55,1.,h)*(1.-.25*w)); vec2 s=textureLod(tShape,p/9600.+uO0,0.).rg; float c=w*(.62+.38*uCov)*prof; float d=s.r-(1.-c*.92); if(d<=0.) return 0.; d/=max(.18,c);
  if(fine){ float e=textureLod(tErode,p/1130.+uO1,0.).r; e=mix(e,1.-e,clamp(h*4.,0.,1.)); d=clamp((d-e*.28)/(1.-e*.28),0.,1.); } return clamp(d,0.,1.)*mix(.55,1.35,h); }
uniform float uWin; float snowAt(vec3 p){ return uWin<.001?0.:uWin*smoothstep(1360.,1570.,altOf(p)); }
float cloudShade(vec3 p,vec3 sun){ float mu=max(dot(sun,uCUp),.06), a=altOf(p), m=uBase+.22*(uTop-uBase); if(a>uTop) return 1.; float t=max(0.,(m-a))/mu; if(t>60000.) t=60000.; vec3 q=p+sun*t; float w=weather(q); float d=dens(q,uBase+.32*(cloudTop(w)-uBase),w,false); return mix(1.,exp(-d*5.5*uDens),clamp(uCov*6.,0.,1.)); }
`;
export class Clouds {
  constructor(renderer, atm) {
    this.r = renderer; this.atm = atm; this.scale = .5; this.frame = 0; this.enabled = true;
    const v3 = () => ({ value: new T.Vector3() });
    this.su = { uWin: { value: 0 }, tShape: { value: null }, tErode: { value: null }, uO0: v3(), uO1: v3(), uO2: v3(), uO3: v3(), uCov: { value: .4 }, uBase: { value: 1300 }, uTop: { value: 5200 }, uDens: { value: 1 }, uCamAlt: { value: 0 }, uCUp: v3() };
    this.u = { ...atm.u, ...this.su, tDepth: { value: null }, uProjInv: { value: new T.Matrix4() }, uView2W: { value: new T.Matrix4() }, uZ: { value: new T.Vector4() }, uJit: { value: 0 }, uAmb: { value: new T.Color() }, uSunC: { value: new T.Color() }, uSteps: { value: 72 }, uRays: { value: 1 }, uFog: { value: 0 }, uGnd: { value: 0 }, uCirrus: { value: .35 }, uFlash: { value: 0 }, uGndGlow: { value: new T.Color() } };
    this.march = new FullScreen(SKY + CLOUD + `
      uniform sampler2D tDepth; uniform mat4 uProjInv,uView2W; uniform vec4 uZ; uniform float uJit,uRays,uFog,uCirrus,uFlash,uGnd; uniform vec3 uAmb,uSunC,uGndGlow; uniform int uSteps; in vec2 vUv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
      float hash(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      float hg(float c,float g){ return (1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*c,1.5)); }
      vec2 shell(float a,float mu){ // distance along the ray to altitude a, near/far roots
        float r=6371000.+uCamAlt, b=r*mu, c=(uCamAlt-a)*(2.*6371000.+uCamAlt+a), q=b*b-c; if(q<0.) return vec2(1e9,-1e9); q=sqrt(q); return vec2(-b-q,-b+q); }
      void main(){
        float z=textureLod(tDepth,vUv,0.).r; vec4 v=uProjInv*vec4(vUv*2.-1.,uZ.z>0.?z:z*2.-1.,1.); bool sky=uZ.z>0.?z<=0.:z>=1.; vec4 vf=uProjInv*vec4(vUv*2.-1.,uZ.z>0.?.5:0.,1.); vec3 dv=normalize(vf.xyz/vf.w); vec3 d=normalize((uView2W*vec4(dv,0.)).xyz);
        float tmax=sky?1e9:length(v.xyz/v.w); float mu=dot(d,uCUp), c=dot(d,uSunDir), jit=fract(hash(gl_FragCoord.xy)+uJit*.61803399);
        vec3 S=vec3(0.); float Tr=1., td=0., tw=0.;
        vec2 A=shell(uBase,mu), Bt=shell(uTop,mu); vec2 G=shell(0.,mu); if(G.x>0.&&G.x<1e8) tmax=min(tmax,G.x+20000.);
        float t0,t1; if(uCamAlt<uBase){ t0=A.y; t1=Bt.y; if(G.x>0.&&G.x<1e8&&mu<0.) t0=1e9; } else if(uCamAlt>uTop){ t0=Bt.x>0.?Bt.x:1e9; /* above the clouds and looking up: the layer is behind the eye */ t1=A.x>0.&&A.x<1e8?A.x:Bt.y; } else { t0=0.; t1=A.x>0.&&A.x<1e8?A.x:Bt.y; }
        t1=min(min(t1,tmax),220000.); 
        if(uCov>.005&&t0<t1&&t0<1e8){ float ph=mix(hg(c,.78),hg(c,-.18),.38), ph2=mix(hg(c*.7,.4),1./(4.*PI),.5); float t=t0, dt=max(70.,t0*.022); t+=dt*jit; int em=0;
          for(int i=0;i<uSteps;i++){ if(t>=t1||Tr<.012) break; vec3 p=d*t; float alt=altOf(p), w=weather(p), base=max(60.,t*.021); float ds=w>.01?dens(p,alt,w,t<45000.):0.;
            if(ds>0.){ if(em>2){ em=0; t-=base*1.6; continue; } em=0; float h=clamp((alt-uBase)/(uTop-uBase),0.,1.); float od=0.; float ls=90.; vec3 q=p; for(int k=0;k<5;k++){ q+=uSunDir*ls; float a2=altOf(q); od+=dens(q,a2,w,false)*ls; ls*=1.9; }
              float sg=ds*.035*uDens, sT=exp(-od*.035*uDens); vec3 sunv=uSunC*(sT*ph+ .42*exp(-od*.010*uDens)*ph2+.16*exp(-od*.0032*uDens)/(4.*PI))*(1.-.55*exp(-ds*9.))*1.9;
              vec3 amb=uAmb*(.42+.62*h)*mix(1.,.72,ds)+uGndGlow*(1.-h)*(1.-h); vec3 L=sunv+amb+uFlash*vec3(.8,.85,1.)*hg(c,.1); float st=exp(-sg*base); S+=Tr*L*(1.-st); float wt=Tr*(1.-st); td+=t*wt; tw+=wt; Tr*=st; t+=base; }
            else { em++; t+=base*(em>2?2.6:1.); } }
          float fd=tw>0.?td/tw:0.; if(tw>0.){ float fade=1.-smoothstep(120000.,215000.,fd); S*=fade; Tr=mix(1.,Tr,fade); // aerial perspective over the cloud
            vec3 aT; vec3 aL=scatter(uUp*uCamR,d,fd/1000.,6,aT); S=S*aT+aL*(1.-Tr); } }
        td=tw>0.?td/tw:min(tmax,150000.);
        // cirrus deck: a thin sheet at 9.5 km with wind-combed streaks
        if(uCirrus>.01){ vec2 Q=shell(9600.,mu); float tc=uCamAlt<9600.?Q.y:Q.x; if(tc>0.&&tc<min(tmax,320000.)&&!(uCamAlt<9600.&&G.x>0.&&G.x<1e8)){ vec3 p=d*tc; vec3 q=p/71000.+uO3; float a=textureLod(tShape,q*vec3(1.,3.2,1.6)+.3,0.).g, b=textureLod(tShape,(p/9600.+uO0)*vec3(.23,1.1,.6),0.).g; float w=textureLod(tShape,p/213000.+uO2+.41,0.).g; float ci=smoothstep(.62-uCirrus*.35,1.05,a*.55+b*.35+w*.35)*uCirrus*1.1; { vec3 e=p/5200.+uO0*1.7+(a-.5)*1.1; float f1=textureLod(tShape,e*vec3(.35,1.7,.8),0.).g, f2=textureLod(tShape,(p/1700.+uO0*4.+(b-.5)*.9)*vec3(.4,1.5,.8),0.).g; ci*=.35+1.35*smoothstep(.25,.95,f1*.6+f2*.5); } float g=smoothstep(0.,1800.,abs(uCamAlt-9600.))*(1.-smoothstep(150000.,320000.,tc)); ci*=g;
            vec3 L=uSunC*(hg(c,.7)*.75+.075)+uAmb*.8; vec3 aT; vec3 aL=scatter(uUp*uCamR,d,tc/1000.,5,aT); L=L*aT+aL; if(uCamAlt<9600.) S+=Tr*L*ci; else S=S*(1.-ci)+L*ci; Tr*=1.-ci; } }
        // boundary-layer haze with cloud shadows: visible sunbeams
        if(uRays>.01||uFog>.01){ float hT=3200.+uGnd, m; vec2 H=shell(hT,mu); float a0=uCamAlt<hT?0.:H.x>0.?H.x:1e9, a1=uCamAlt<hT?H.y:(G.x>0.&&G.x<1e8?G.x:H.y); a1=min(min(a1,tmax),70000.); if(a0<a1&&a0<1e8){ int N=14; float pm=hg(c,.72)*.85+hg(c,.2)*.25, Th=1.; vec3 F=vec3(0.); float tp=a0;
            for(int i=0;i<N;i++){ float f=(float(i)+jit)/float(N); float t=a0+(a1-a0)*f*f, dt=(a1-a0)*((2.*f+1./float(N))/float(N)); vec3 p=d*t; float al=max(0.,altOf(p)-uGnd); float n=textureLod(tShape,p/9600.*.8+uO0*.0+uO1*0.,0.).g; float dn=(exp(-al/900.)*.0000125*uRays+uFog*exp(-al/130.)*.0009*(.35+n*1.3)); float sh=cloudShade(p,uSunDir); vec3 L=uSunC*sh*pm+uAmb*.22; float st=exp(-dn*dt); F+=Th*L*(1.-st); Th*=st; }
            float vis=(t0<a1&&tw>0.)?mix(1.,Tr,.5):1.; S=S*Th+F*vis; Tr*=Th; } }
        o0=vec4(min(S,vec3(400.)),Tr); o1=vec4(td,0.,0.,1.); }`, this.u);
    this.tu = { tNew: { value: null }, tDist: { value: null }, tHist: { value: null }, uProjInv: this.u.uProjInv, uView2W: this.u.uView2W, uPrev: { value: new T.Matrix4() }, uShift: v3(), uPx: { value: new T.Vector2() }, uKeep: { value: .9 } };
    this.taa = new FullScreen(`uniform sampler2D tNew,tDist,tHist; uniform mat4 uProjInv,uView2W,uPrev; uniform vec3 uShift; uniform vec2 uPx; uniform float uKeep; in vec2 vUv; out vec4 o;
      void main(){ vec4 n=texture(tNew,vUv), lo=n, hi=n, av=n; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ if(x==0&&y==0) continue; vec4 q=texture(tNew,vUv+vec2(x,y)*uPx); lo=min(lo,q); hi=max(hi,q); av+=q; } av/=9.;
        float t=texture(tDist,vUv).r; vec4 v=uProjInv*vec4(vUv*2.-1.,.5,1.); vec3 d=normalize((uView2W*vec4(normalize(v.xyz/v.w),0.)).xyz); vec4 c=uPrev*vec4(d*t+uShift,1.); vec2 uv=c.xy/c.w*.5+.5; vec4 h=texture(tHist,uv); vec4 e=(hi-lo)*.35+.004; h=clamp(h,min(lo,av)-e,max(hi,av)+e); float k=(c.w<=0.||any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))?0.:uKeep; o=mix(mix(n,av,.35),h,k); if(any(isnan(o))||any(isinf(o))) o=vec4(0.,0.,0.,1.); }`, this.tu);
    this.hist = []; this.prevCam = null; this.ready = false; this.drift = [0, 0, 0];
    this.loaded = hire(() => new Worker(new URL('./clouds.worker.js', import.meta.url), { type: 'module' }), 0, () => true, m => {
      const mk = (d, n, f) => { const t = new T.Data3DTexture(d, n, n, n); t.format = f; t.type = T.UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
      this.su.tShape.value = mk(m.o, m.n, T.RGFormat); this.su.tErode.value = mk(m.d, m.m, T.RedFormat); this.ready = true; }, 'Clouds', 90000).then(w => { w.terminate(); });
  }
  resize(w, h) {
    this.w = Math.max(2, Math.round(w * this.scale)); this.h = Math.max(2, Math.round(h * this.scale)); for (const t of [this.raw, ...this.hist]) t && t.dispose(); const o = { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter };
    this.raw = new T.WebGLRenderTarget(this.w, this.h, { ...o, count: 2 }); this.raw.textures[1].type = T.FloatType; this.raw.textures[1].format = T.RedFormat; this.raw.textures[1].minFilter = this.raw.textures[1].magFilter = T.NearestFilter; this.hist = [new T.WebGLRenderTarget(this.w, this.h, o), new T.WebGLRenderTarget(this.w, this.h, o)]; this.prevCam = null; this.tu.uPx.value.set(1 / this.w, 1 / this.h);
  }
  setCamera(camE, up, alt, wx, dt) { // camE: double-precision camera ECEF
    const s = this.su, f = (v, o) => v.value.set(...camE.map((c, i) => { const q = (c + this.drift[i]) / o; return q - Math.floor(q); }));
    this.drift[0] += dt * 9; this.drift[1] -= dt * 6; f(s.uO0, PER[0]); f(s.uO1, PER[1]); f(s.uO2, PER[2]); f(s.uO3, PER[3]); s.uCUp.value.copy(up); s.uCamAlt.value = alt; s.uCov.value = wx.cover; s.uBase.value = wx.base; s.uTop.value = wx.top; s.uDens.value = wx.density; this.u.uCirrus.value = wx.cirrus; this.u.uFog.value = wx.fog;
  }
  render(cam, camE, depth, zp) {
    const u = this.u; u.tDepth.value = depth; u.uProjInv.value.copy(cam.projectionMatrixInverse); u.uView2W.value.copy(cam.matrixWorld).setPosition(0, 0, 0); u.uZ.value.copy(zp); u.uJit.value = this.frame % 64; this.march.render(this.r, this.raw);
    const a = this.hist[this.frame & 1], b = this.hist[(this.frame + 1) & 1], t = this.tu; t.tNew.value = this.raw.textures[0]; t.tDist.value = this.raw.textures[1]; t.tHist.value = b.texture; t.uKeep.value = this.prevCam ? .9 : 0;
    if (this.prevCam) { t.uShift.value.set(camE[0] - this.prevCam[0], camE[1] - this.prevCam[1], camE[2] - this.prevCam[2]); if (t.uShift.value.length() > 3000) t.uKeep.value = 0; } else t.uPrev.value.identity();
    this.taa.render(this.r, a); this.out = a.texture; this.prevCam = [...camE]; const vw = new T.Matrix4().copy(cam.matrixWorld).setPosition(0, 0, 0).invert(); t.uPrev.value.multiplyMatrices(cam.projectionMatrix, vw); this.frame++;
  }
}
