// Frame pipeline: opaque MRT -> screen-space reflections + aerial perspective -> clouds -> transparent fx -> cockpit -> bloom, anamorphic flare, grade.
import * as T from '../../lib/three.module.min.js';
import { FullScreen } from './fsq.js';
import { SKY } from './atmosphere.js';
import { CLOUD } from './clouds.js';
const DEPTH = `uniform sampler2D tDepth; uniform mat4 uProjInv,uView2W,uProj; uniform vec4 uZ;
bool isSky(float z){ return uZ.z>0.?z<=0.:z>=1.; }
vec3 viewPos(vec2 uv,float z){ vec4 v=uProjInv*vec4(uv*2.-1.,uZ.z>0.?z:z*2.-1.,1.); return v.xyz/v.w; }
vec3 viewRay(vec2 uv){ vec4 v=uProjInv*vec4(uv*2.-1.,uZ.z>0.?.5:0.,1.); return normalize(v.xyz/v.w); }
float linZ(float z){ return uZ.z>0.?uZ.x*uZ.y/(uZ.x+z*(uZ.y-uZ.x)):uZ.x*uZ.y/(uZ.y-z*(uZ.y-uZ.x)); }
`;
export class Pipeline {
  constructor(renderer, atm, clouds) {
    this.r = renderer; this.atm = atm; this.clouds = clouds; this.samples = 4; this.zp = new T.Vector4(1, 1e6, renderer.capabilities.reversedDepthBuffer ? 1 : 0, 0);
    this.mkEnl(); this.black = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
    this.u = { ...atm.u, ...clouds.su, tDepth: { value: null }, uProjInv: { value: new T.Matrix4() }, uView2W: { value: new T.Matrix4() }, uProj: { value: new T.Matrix4() }, uW2V: { value: new T.Matrix4() }, uZ: { value: this.zp }, tCol: { value: null }, tG: { value: null }, tCloud: { value: null }, uCloudPx: { value: new T.Vector2() }, uSSR: { value: 1 }, uCloudOn: { value: 1 }, uAmb: { value: new T.Color() }, uSunC: { value: new T.Color() }, uJit: { value: 0 }, uStars: { value: 0 }, uTint: { value: 1 }, uMoon: { value: new T.Vector3(0, 0, 1) }, uMoonI: { value: 0 } };
    this.comp = new FullScreen(SKY + CLOUD + DEPTH + `
      uniform sampler2D tCol,tG,tCloud; uniform vec2 uCloudPx; uniform mat4 uW2V; uniform float uSSR,uCloudOn,uJit,uStars,uMoonI; uniform vec3 uAmb,uSunC,uMoon; in vec2 vUv; out vec4 o;
      vec3 octD(vec2 e){ vec3 n=vec3(e,1.-abs(e.x)-abs(e.y)); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); return normalize(n); }
      float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      vec4 cloudUp(vec2 uv,float lz){ // depth-aware upsample
        vec2 p=uv/uCloudPx-.5, f=fract(p), b=(floor(p)+.5)*uCloudPx; vec4 s=vec4(0.); float w=0.; for(int j=0;j<2;j++) for(int i=0;i<2;i++){ vec2 q=b+vec2(i,j)*uCloudPx; float z=linZ(textureLod(tDepth,q,0.).r); float k=((i==0)?1.-f.x:f.x)*((j==0)?1.-f.y:f.y)*(1./(1e-3+abs(log(z/lz))*6.))+1e-5; s+=texture(tCloud,q)*k; w+=k; } return s/w; }
      vec3 skyFull(vec3 d,bool disk){ vec3 L=skyLight(d); float mu=dot(d,uUp); bool above=mu>-sqrt(max(0.,1.-RG*RG/(uCamR*uCamR))); if(above){ vec3 t=transTo(uCamR,mu); float c=dot(d,uSunDir); if(disk) L+=t*uSunE*smoothstep(.999985,.99999,c)*1500.; 
          if(uStars>.01&&disk){ vec3 q=d*220.; vec3 i=floor(q), fr=fract(q)-.5; float r=h12(i.xy+i.z*37.); float s=smoothstep(.985,1.,r)*smoothstep(.22,.0,length(fr)); L+=t*s*uStars*vec3(.8,.9,1.)*(.02+.10*h12(i.yz+i.x*11.)); float m=dot(d,uMoon); L+=t*uMoonI*smoothstep(.99996,.99997,m)*vec3(.9,.92,.85)*.8; } } return L; }
      void main(){
        float z=textureLod(tDepth,vUv,0.).r; bool sky=isSky(z); vec3 dv=viewRay(vUv), d=normalize((uView2W*vec4(dv,0.)).xyz); vec3 c; float lz=linZ(z);
        if(sky) c=skyFull(d,true);
        else { vec3 vp=viewPos(vUv,z); float dist=length(vp); c=texture(tCol,vUv).rgb; vec4 g=texture(tG,vUv);
          if(g.z>.02){ // screen-space reflection against the depth buffer, sky-view table as fallback
            vec3 n=octD(g.xy), R=reflect(d,n); float up=dot(R,uUp); if(up<.01){ R=normalize(R+uUp*(.012-up)); } float cosT=max(0.,dot(-d,n)); float F=.02+.98*pow(1.-cosT,5.)*(1./(1.+18.*g.w*g.w)); vec3 rl=skyFull(R,false); vec4 cl=vec4(0.,0.,0.,1.); float hit=0.; vec3 hc=vec3(0.);
            if(uSSR>.5&&dist<60000.){ vec3 rv=normalize((uW2V*vec4(R,0.)).xyz); float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uJit*.618); float st=dist*.018+.5, t=st*(.3+jit); 
              for(int i=0;i<40;i++){ vec3 q=vp+rv*t; vec4 cp=uProj*vec4(q,1.); vec2 uv=cp.xy/cp.w*.5+.5; if(cp.w<=0.||uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.) break; float sz=textureLod(tDepth,uv,0.).r; if(!isSky(sz)){ float dz=-q.z-linZ(sz); if(dz>0.&&dz<st*2.5+dist*.02){ vec4 g2=textureLod(tG,uv,0.); if(g2.z<.02){ vec2 e=smoothstep(vec2(0.),vec2(.12),uv)*(1.-smoothstep(vec2(.88),vec2(1.),uv)); hit=e.x*e.y; hc=textureLod(tCol,uv,0.).rgb; } break; } } st*=1.13; t+=st; } }
            // cheap cloud reflection: sample the weather field once
            if(uCov>.01){ float mu=max(.02,dot(R,uUp)); vec3 wp=d*dist; float a=altOf(wp); if(a<uBase){ vec3 q=wp+R*min(80000.,(uBase+.25*(uTop-uBase)-a)/mu); float w=weather(q), dn=dens(q,uBase+.3*(cloudTop(w)-uBase),w,false); float k=(1.-exp(-dn*7.*uDens))*smoothstep(.02,.12,mu); rl=mix(rl,uSunC*.10+uAmb*.8,k); } }
            c+=F*g.z*mix(rl,hc,hit); }
          vec3 Tr; vec3 S=scatter(uUp*uCamR,d,dist/1000.,8,Tr); c=c*Tr+S; }
        if(uCloudOn>.5){ vec4 k=cloudUp(vUv,sky?1e7:lz); c=c*k.a+k.rgb; }
        o=vec4(c,1.); }`, this.u);
    const q = () => ({ value: null });
    this.uDown = { t: q(), px: { value: new T.Vector2() }, th: { value: 0 } };
    this.down = new FullScreen('uniform sampler2D t; uniform vec2 px; uniform float th; in vec2 vUv; out vec4 o; vec3 s(vec2 d){ return min(texture(t,vUv+d*px).rgb,vec3(600.)); } void main(){ vec3 c=s(vec2(0))*.25+(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125+(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625; if(th>0.){ float l=max(c.r,max(c.g,c.b)); c*=max(0.,l-th)/max(l,1e-3); } o=vec4(c,1.); }', this.uDown);
    this.uUp = { t: q(), t2: q(), px: { value: new T.Vector2() }, k: { value: .6 } };
    this.up = new FullScreen('uniform sampler2D t,t2; uniform vec2 px; uniform float k; in vec2 vUv; out vec4 o; void main(){ vec3 c=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) c+=texture(t,vUv+vec2(x,y)*px).rgb*float((2-abs(x))*(2-abs(y))); o=vec4(texture(t2,vUv).rgb+c/16.*k,1.); }', this.uUp);
    this.uAna = { t: q(), px: { value: new T.Vector2() }, th: { value: 0 } };
    this.ana = new FullScreen('uniform sampler2D t; uniform vec2 px; uniform float th; in vec2 vUv; out vec4 o; void main(){ vec3 c=vec3(0.); float w=0.; for(int i=-9;i<=9;i++){ float k=exp(-float(i*i)/40.); vec3 s=texture(t,vUv+vec2(float(i)*px.x*1.5,0.)).rgb; if(th>0.){ float l=max(s.r,max(s.g,s.b)); s*=max(0.,l-th)/max(l,1e-3);} c+=s*k; w+=k; } o=vec4(c/w,1.); }', this.uAna);
    this.uFin = { t: q(), tB: q(), tA: q(), uExp: { value: 1 }, uSepia: { value: 1 }, uAnaI: { value: 1 }, uGrain: { value: .5 }, uTime: { value: 0 }, uSun: { value: new T.Vector4() }, uAsp: { value: 1.7 }, px: { value: new T.Vector2() }, uVig: { value: 1 }, uFxaa: { value: 1 }, uDirt: { value: 0 }, uG: { value: 0 } };
    this.fin = new FullScreen(`uniform sampler2D t,tB,tA; uniform float uExp,uSepia,uAnaI,uGrain,uTime,uAsp,uVig,uFxaa,uG; uniform vec4 uSun; uniform vec2 px; in vec2 vUv; out vec4 o;
      vec3 aces(vec3 x){ const mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(b*x,0.,1.); }
      float L(vec3 c){ return dot(c,vec3(.3,.59,.11)); } vec3 tm(vec2 u){ vec3 c=max(texture(t,u).rgb,0.)*uExp; return c/(1.+L(c)); }
      vec3 fx(vec2 u){ vec3 m=tm(u); if(uFxaa<.5) return max(texture(t,u).rgb,0.)*uExp; float a=L(tm(u+vec2(-1,-1)*px)),b=L(tm(u+vec2(1,-1)*px)),c=L(tm(u+vec2(-1,1)*px)),d=L(tm(u+vec2(1,1)*px)),e=L(m), lo=min(e,min(min(a,b),min(c,d))), hi=max(e,max(max(a,b),max(c,d))); vec3 r=m; if(hi-lo>max(.03,hi*.09)){ vec2 g=vec2(-((a+b)-(c+d)),((a+c)-(b+d))); float k=max((a+b+c+d)*.03,.008); g=clamp(g/(min(abs(g.x),abs(g.y))+k),-6.,6.)*px; vec3 A=.5*(tm(u+g*(-.1667))+tm(u+g*.1667)), B=A*.5+.25*(tm(u-g*.5)+tm(u+g*.5)); float l=L(B); r=(l<lo||l>hi)?A:B; } return r/(1.-min(L(r),.995)); }
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      void main(){ vec2 u=vUv, c=u-.5; float r2=dot(c*vec2(1.,.62),c*vec2(1.,.62)); vec2 ud=.5+c*(1.-uAnaI*.012+uAnaI*r2*.045); vec3 col=fx(ud);
        if(uAnaI>.01){ vec2 ca=c*r2*.010*uAnaI; col.r=mix(col.r,max(0.,texture(t,ud+ca).r)*uExp,.7); col.b=mix(col.b,max(0.,texture(t,ud-ca).b)*uExp,.7); }
        vec3 bl=texture(tB,ud).rgb*uExp; col=mix(col,bl,.045)+bl*.012; col+=texture(tA,ud).rgb*uExp*vec3(.35,.62,1.25)*.055*uAnaI;
        if(uSun.z>.001){ // lens ghosts and radial shafts around the visible sun
          vec2 s=uSun.xy, v=s-.5; vec3 gh=vec3(0.); for(int i=0;i<5;i++){ float f=float(i)*.42-.55; vec2 p=.5-v*f; vec2 q=(u-p)*vec2(uAsp*.55,1.); float R=.03+.035*float(i%3); float d=length(q); gh+=smoothstep(R,R*.75,d)*(.35+.65*smoothstep(R*.4,R,d))*mix(vec3(.25,.7,.9),vec3(1.,.6,.2),fract(float(i)*.37)); } col+=gh*uSun.z*.018*uAnaI; 
          vec2 q=(u-s)*vec2(uAsp,1.); float st=exp(-abs(q.y)*150.)*exp(-abs(q.x)*2.1); col+=vec3(.30,.55,1.)*st*uSun.z*.55*uAnaI; col+=vec3(1.,.85,.6)*exp(-length(q)*7.)*uSun.z*.12; }
        col=aces(col*1.15); vec3 g=pow(col,vec3(1./2.2));
        if(uSepia>.001){ float l=L(g); vec3 w=g*vec3(1.045,.985,.80)+vec3(.030,.018,-.004); w=mix(w,vec3(l)*vec3(1.13,.99,.74),.20); w=w*(1.-.05)+.032*vec3(1.,.86,.60); w=mix(w,smoothstep(0.,1.,w),.22); g=mix(g,w,uSepia); }
        g*=1.-uVig*smoothstep(.10,.52,r2)*.55; g+=(h(gl_FragCoord.xy+fract(uTime)*917.)-.5)*.045*uGrain*(1.-.5*L(g)); if(uG!=0.){ float e=smoothstep(.02,.35,r2*1.4)*abs(uG); g=mix(g,uG>0.?vec3(L(g))*(1.-e):vec3(.5,.02,.02),e*.8); }
        o=vec4(g+(h(gl_FragCoord.xy+3.)-.5)/255.,1.); }`, this.uFin);
  }
  /** sharp enlargement: a five-tap Catmull-Rom filter, then contrast put back where there was some, never past its neighbours */
  mkEnl() { this.uEnl = { t: { value: null }, px: { value: new T.Vector2() }, k: { value: .5 } }; this.enl = new FullScreen(`uniform sampler2D t; uniform vec2 px; uniform float k; in vec2 vUv; out vec4 o; void main(){ vec2 p=vUv/px, c=floor(p-.5)+.5, f=p-c, w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w=w1+w2, a=(c-1.)*px, b=(c+w2/w)*px, d=(c+2.)*px;
 vec3 n=texture(t,vec2(b.x,a.y)).rgb, l=texture(t,vec2(a.x,b.y)).rgb, m=texture(t,b).rgb, r=texture(t,vec2(d.x,b.y)).rgb, s=texture(t,vec2(b.x,d.y)).rgb; float A=w.x*w0.y,B=w0.x*w.y,C=w.x*w.y,D=w3.x*w.y,E=w.x*w3.y; vec3 g=(n*A+l*B+m*C+r*D+s*E)/(A+B+C+D+E); vec3 lo=min(m,min(min(n,l),min(r,s))), hi=max(m,max(max(n,l),max(r,s))); vec3 q=g+(g*4.-n-l-r-s)*k*.16/(1.+(hi-lo)*3.); o=vec4(clamp(q,lo*.9,hi*1.06),1.); }`, this.uEnl); }
  resize(w, h) {
    this.w = w; this.h = h; this.ldr?.dispose(); this.ldr = new T.WebGLRenderTarget(w, h, { type: T.UnsignedByteType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); const D = o => o && o.dispose(); D(this.main); D(this.hdr); (this.mips || []).forEach(D); (this.ups || []).forEach(D); (this.an || []).forEach(D);
    const depth = new T.DepthTexture(w, h, T.FloatType); this.main = new T.WebGLRenderTarget(w, h, { count: 2, type: T.HalfFloatType, samples: this.samples, depthTexture: depth, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
    const o = { type: T.HalfFloatType, depthBuffer: false }; this.hdr = new T.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples: 0 }); this.mips = []; this.ups = []; let a = w >> 1, b = h >> 1; for (let i = 0; i < 6 && a > 4 && b > 4; i++) { this.mips.push(new T.WebGLRenderTarget(a, b, o)); this.ups.push(new T.WebGLRenderTarget(a, b, o)); a >>= 1; b >>= 1; }
    this.an = [new T.WebGLRenderTarget(w >> 3, h >> 2, o), new T.WebGLRenderTarget(w >> 4, h >> 2, o), new T.WebGLRenderTarget(w >> 5, h >> 2, o)]; this.clouds.resize(w, h); this.uFin.px.value.set(1 / w, 1 / h); this.uFin.uAsp.value = w / h;
  }
  render(scene, cam, camE, fx, cockpit, ccam, o) {
    const r = this.r, u = this.u; this.zp.x = cam.near; this.zp.y = cam.far; r.setRenderTarget(this.main); r.clear(true, true, false); r.render(scene, cam);
    const cl = this.clouds.enabled && this.clouds.ready; if (cl) this.clouds.render(cam, camE, this.main.depthTexture, this.zp);
    u.tDepth.value = this.main.depthTexture; u.tCol.value = this.main.textures[0]; u.tG.value = this.main.textures[1]; u.uProj.value.copy(cam.projectionMatrix); u.uProjInv.value.copy(cam.projectionMatrixInverse); u.uView2W.value.copy(cam.matrixWorld).setPosition(0, 0, 0); u.uW2V.value.copy(u.uView2W.value).invert(); u.tCloud.value = cl ? this.clouds.out : this.black; u.uCloudOn.value = cl ? 1 : 0; u.uCloudPx.value.set(1 / this.clouds.w, 1 / this.clouds.h); u.uJit.value = this.clouds.frame % 32;
    this.comp.render(r, this.hdr); r.setRenderTarget(this.hdr); r.clear(false, true, false); if (fx) r.render(fx, cam); if (cockpit) { r.clear(false, true, false); if (cockpit.paint) cockpit.paint(r, ccam, this); else { if (this.ckSh) { this.ckSh = false; r.shadowMap.needsUpdate = true; } r.render(cockpit, ccam); } }
    let src = this.hdr.texture; this.mips.forEach((m, i) => { this.uDown.t.value = src; this.uDown.px.value.set(1 / (i ? this.mips[i - 1].width : this.w), 1 / (i ? this.mips[i - 1].height : this.h)); this.uDown.th.value = 0; this.down.render(r, m); src = m.texture; });
    for (let i = this.mips.length - 2; i >= 0; i--) { this.uUp.t.value = i === this.mips.length - 2 ? this.mips[i + 1].texture : this.ups[i + 1].texture; this.uUp.t2.value = this.mips[i].texture; this.uUp.px.value.set(1 / this.mips[i + 1].width, 1 / this.mips[i + 1].height); this.uUp.k.value = .85; this.up.render(r, this.ups[i]); }
    if (o.ana > .01) { this.an.forEach((m, i) => { this.uAna.t.value = i ? this.an[i - 1].texture : this.mips[Math.min(1, this.mips.length - 1)].texture; this.uAna.px.value.set(1 / (i ? this.an[i - 1].width : m.width), 0); this.uAna.th.value = i ? 0 : 2.2 / o.exposure; this.ana.render(r, m); }); }
    const f = this.uFin; f.t.value = this.hdr.texture; f.tB.value = this.ups[0].texture; f.tA.value = o.ana > .01 ? this.an[2].texture : this.black; f.uExp.value = o.exposure; f.uSepia.value = o.tint; f.uAnaI.value = o.ana; f.uGrain.value = o.grain; f.uTime.value = o.time; f.uSun.value.copy(o.sunScreen); f.uG.value = o.g || 0; const big = this.CW > this.w * 1.02; this.fin.render(r, big ? this.ldr : null); if (big) { this.uEnl.t.value = this.ldr.texture; this.uEnl.px.value.set(1 / this.w, 1 / this.h); this.uEnl.k.value = Math.min(1, .35 + (this.CW / this.w - 1) * .6); this.enl.render(r, null); }
  }
}
