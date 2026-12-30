// Precomputed atmosphere after Hillaire 2020: transmittance, multiple scattering and sky-view tables. Lengths in km.
import * as T from '../../lib/three.module.min.js';
import { FullScreen } from './fsq.js';
export const ATM = /* glsl */`
const float RG=6371.0, RT=6471.0; const float PI=3.14159265;
uniform sampler2D tTrans, tMulti; uniform float uHaze; uniform vec3 uSunDir; uniform float uSunE;
void atmCoef(float h, out vec3 sR, out float sM, out vec3 ext){
  float dR=exp(-h/8.0), dM=exp(-h/1.25)*uHaze+.022*uHaze*exp(-max(h-1.8,0.)/2.6), dO=max(0.,1.-abs(h-25.)/15.);
  sR=vec3(5.802e-3,13.558e-3,33.1e-3)*dR; sM=3.996e-3*dM; ext=sR+vec3(4.44e-3)*dM+vec3(.650e-3,1.881e-3,.085e-3)*dO;
}
vec2 uvTrans(float r,float mu){ float H=sqrt(RT*RT-RG*RG), rho=sqrt(max(0.,r*r-RG*RG)); float d=max(0.,-r*mu+sqrt(max(0.,r*r*(mu*mu-1.)+RT*RT)));
  float a=RT-r,b=rho+H; return vec2((d-a)/(b-a), rho/H); }
vec3 transTo(float r,float mu){ return texture(tTrans, uvTrans(r,mu)).rgb; }
float horizonFade(float r,float mu){ float s=-sqrt(max(0.,1.-RG*RG/(r*r))); return smoothstep(s-.012,s+.012,mu); }
vec3 sunTrans(float r,float mu){ return transTo(max(r,RG+.001),mu)*horizonFade(max(r,RG+.001),mu); }
vec3 multi(float h,float mu){ return texture(tMulti, vec2(mu*.5+.5, clamp(h/(RT-RG),0.,1.))).rgb; }
float phR(float c){ return 3./(16.*PI)*(1.+c*c); }
float phM(float c){ const float g=.78; return 3./(8.*PI)*((1.-g*g)*(1.+c*c))/((2.+g*g)*pow(max(1e-4,1.+g*g-2.*g*c),1.5)); }
// in-scatter integral along a segment, o relative to earth centre in km
vec3 scatter(vec3 o,vec3 d,float tmax,int N,out vec3 Tr){
  vec3 L=vec3(0.); Tr=vec3(1.); float c=dot(d,uSunDir), pr=phR(c), pm=phM(c), t0=0.;
  for(int i=0;i<N;i++){ float f=(float(i)+1.)/float(N); float t1=tmax*f*f, t=t0+(t1-t0)*.4, dt=t1-t0; t0=t1;
    vec3 p=o+d*t; float r=length(p),h=max(0.,r-RG); vec3 sR,e; float sM; atmCoef(h,sR,sM,e); float mu=dot(p,uSunDir)/r;
    vec3 S=(sR*pr+sM*pm)*sunTrans(r,mu)+(sR+sM)*multi(h,mu); vec3 st=exp(-e*dt); L+=Tr*(S-S*st)/max(e,1e-7); Tr*=st; }
  return L*uSunE; }
`;
const SKYMAP = /* glsl */`
// sky-view table: horizon-weighted elevation, sun-relative azimuth
vec2 skyUV(vec3 d,vec3 up,vec3 sun,float r){ float hz=acos(clamp(sqrt(max(0.,1.-RG*RG/(r*r))),-1.,1.)); float zen=acos(clamp(dot(d,up),-1.,1.)), zh=PI-hz; float v;
  if(zen<zh){ v=.5*(1.-sqrt(max(0.,1.-zen/zh))); } else v=.5+.5*sqrt(max(0.,(zen-zh)/max(1e-4,PI-zh)));
  vec3 a=normalize(sun-up*dot(sun,up)+vec3(1e-5)), b=d-up*dot(d,up); float c=length(b)>1e-5?dot(a,normalize(b)):1.; float u=sqrt(max(0.,.5-.5*c)); return vec2(u*(191./192.)+.5/192.,v); }
`;
export const SKY = ATM + SKYMAP + /* glsl */`
uniform sampler2D tSky; uniform vec3 uUp; uniform float uCamR;
vec3 skyLight(vec3 d){ return texture(tSky, skyUV(d,uUp,uSunDir,uCamR)).rgb; }
`;
const rt = (w, h) => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, generateMipmaps: false });
export class Atmosphere {
  constructor(renderer) {
    this.r = renderer; this.trans = rt(256, 64); this.multi = rt(32, 32); this.sky = rt(192, 160);
    this.u = { tTrans: { value: this.trans.texture }, tMulti: { value: this.multi.texture }, tSky: { value: this.sky.texture }, uHaze: { value: 2 }, uSunDir: { value: new T.Vector3(1, 0, 0) }, uSunE: { value: 20 }, uUp: { value: new T.Vector3(0, 0, 1) }, uCamR: { value: 6371.1 } };
    this.pTrans = new FullScreen(ATM.replace('uniform sampler2D tTrans, tMulti;', '').replace(/vec3 transTo[\s\S]*?\n/, '').replace(/vec3 sunTrans[\s\S]*$/, '') + `
      in vec2 vUv; out vec4 o; void main(){ float H=sqrt(RT*RT-RG*RG), rho=H*vUv.y, r=sqrt(rho*rho+RG*RG), a=RT-r, b=rho+H, d=a+vUv.x*(b-a); float mu=d==0.?1.:(H*H-rho*rho-d*d)/(2.*r*d); mu=clamp(mu,-1.,1.);
      vec3 t=vec3(0.); for(int i=0;i<48;i++){ float s=d*(float(i)+.5)/48.; float h=sqrt(r*r+s*s+2.*r*mu*s)-RG; vec3 R,e; float M; atmCoef(max(h,0.),R,M,e); t+=e*d/48.; } o=vec4(exp(-t),1.); }`, this.u);
    this.pMulti = new FullScreen(ATM.replace(', tMulti', '').replace(/vec3 multi[^\n]*\n/, 'vec3 multi(float h,float mu){return vec3(0.);}\n') + `
      in vec2 vUv; out vec4 o; void main(){ float mu=vUv.x*2.-1., r=RG+.01+vUv.y*(RT-RG-.02); vec3 s=vec3(sqrt(max(0.,1.-mu*mu)),0.,mu), L2=vec3(0.), f=vec3(0.);
      for(int i=0;i<8;i++) for(int j=0;j<8;j++){ float th=2.*PI*(float(i)+.5)/8., cp=1.-2.*(float(j)+.5)/8., sp=sqrt(1.-cp*cp); vec3 d=vec3(sp*cos(th),sp*sin(th),cp), p=vec3(0.,0.,r);
        float b=r*d.z, c=r*r-RG*RG, q=b*b-c; bool g=q>0.&&-b-sqrt(max(q,0.))>0.; float tm=g?-b-sqrt(q):-b+sqrt(b*b-(r*r-RT*RT)); vec3 tr=vec3(1.);
        for(int k=0;k<20;k++){ float dt=tm/20.; vec3 x=p+d*(float(k)+.3)*dt; float rr=length(x),h=max(0.,rr-RG); vec3 R,e; float M; atmCoef(h,R,M,e); vec3 sc=R+M, st=exp(-e*dt); float m=dot(x,s)/rr;
          vec3 S=sc*sunTrans(rr,m)/(4.*PI); L2+=tr*(S-S*st)/max(e,1e-7)/64.; f+=tr*(sc-sc*st)/max(e,1e-7)/64.; tr*=st; }
        if(g){ vec3 x=p+d*tm; float m=dot(x,s)/length(x); L2+=tr*sunTrans(RG+.01,m)*max(0.,m)*.2/PI/64.; } }
      o=vec4(L2/(1.-f),1.); }`, this.u);
    this.pSky = new FullScreen(ATM + `uniform vec3 uUp; uniform float uCamR; in vec2 vUv; out vec4 o;
      void main(){ float r=uCamR, zh=PI-acos(clamp(sqrt(max(0.,1.-RG*RG/(r*r))),-1.,1.)), zen; if(vUv.y<.5){ float q=1.-2.*vUv.y; zen=zh*(1.-q*q);} else { float q=2.*vUv.y-1.; zen=zh+q*q*(PI-zh);}
      float u=(vUv.x-.5/192.)*192./191., ca=1.-2.*u*u, sa=sqrt(max(0.,1.-ca*ca)); vec3 a=normalize(uSunDir-uUp*dot(uSunDir,uUp)+vec3(1e-5)), b=cross(uUp,a); vec3 d=uUp*cos(zen)+sin(zen)*(a*ca+b*sa), p=uUp*r;
      float B=r*cos(zen), q=B*B-(r*r-RG*RG), tm=(vUv.y>=.5&&q>0.)?-B-sqrt(q):-B+sqrt(max(0.,B*B-(r*r-RT*RT))); vec3 Tr; vec3 L=scatter(p,d,max(tm,0.),30,Tr); 
      if(vUv.y>=.5) L+=Tr*.10*uSunE/PI*max(0.,dot(normalize(p+d*tm),uSunDir))*sunTrans(RG+.01,dot(normalize(p+d*tm),uSunDir));
      o=vec4(L,1.); }`, this.u);
    this.small = new T.WebGLRenderTarget(4, 4, { type: T.FloatType, depthBuffer: false });
    this.lastHaze = -1; this.ambient = new T.Color(); this.horizon = new T.Color(); this.sunCol = new T.Color();
    this.pAmb = new FullScreen(SKY + `in vec2 vUv; out vec4 o; void main(){ // 4x4: average upper hemisphere (row 0) and horizon ring (row 1), rest unused
      vec3 a=normalize(abs(uUp.z)<.9?cross(uUp,vec3(0,0,1)):cross(uUp,vec3(1,0,0))), b=cross(uUp,a), s=vec3(0.); bool hz=vUv.y>.3;
      for(int i=0;i<12;i++) for(int j=0;j<4;j++){ float t=2.*PI*(float(i)+.5)/12., c=hz?.05+.05*float(j):sqrt((float(j)+.5)/4.), q=sqrt(1.-c*c); s+=skyLight(uUp*c+q*(a*cos(t)+b*sin(t)))/48.; } o=vec4(s,1.); }`, this.u);
    this.buf = new Float32Array(64); this.t = 0;
  }
  /** colour of direct sunlight at altitude h (m) for sun elevation sine mu; mirrors the GLSL model on the CPU */
  sunAt(h, mu, out) {
    const r = 6371 + Math.max(h, 1) / 1000, RT = 6471, d = -r * mu + Math.sqrt(Math.max(0, r * r * (mu * mu - 1) + RT * RT)), hz = this.u.uHaze.value; let a = 0, b = 0, c = 0;
    const hs = -Math.sqrt(Math.max(0, 1 - 6371 * 6371 / (r * r))); let f = (mu - hs + .012) / .024; f = f < 0 ? 0 : f > 1 ? 1 : f; f = f * f * (3 - 2 * f);
    for (let i = 0; i < 32; i++) { const s0 = (i / 32) ** 2 * d, s1 = ((i + 1) / 32) ** 2 * d, s = (s0 + s1) / 2, ds = s1 - s0, q = Math.max(0, Math.sqrt(r * r + s * s + 2 * r * mu * s) - 6371); const R = Math.exp(-q / 8), M = Math.exp(-q / 1.25) * hz + .022 * hz * Math.exp(-Math.max(q - 1.8, 0) / 2.6), O = Math.max(0, 1 - Math.abs(q - 25) / 15); a += (5.802e-3 * R + 4.44e-3 * M + .65e-3 * O) * ds; b += (13.558e-3 * R + 4.44e-3 * M + 1.881e-3 * O) * ds; c += (33.1e-3 * R + 4.44e-3 * M + .085e-3 * O) * ds; }
    const E = this.u.uSunE.value * f; return out.setRGB(Math.exp(-a) * E, Math.exp(-b) * E, Math.exp(-c) * E);
  }
  update(dt, camAlt, up, sun, haze) {
    const u = this.u; u.uUp.value.copy(up); u.uSunDir.value.copy(sun); u.uCamR.value = 6371 + Math.max(2, camAlt) / 1000; u.uHaze.value = haze;
    if (Math.abs(haze - this.lastHaze) > .02) { this.lastHaze = haze; this.pTrans.render(this.r, this.trans); this.pMulti.render(this.r, this.multi); }
    this.pSky.render(this.r, this.sky);
    if ((this.t -= dt) < 0) { this.t = .7; this.pAmb.render(this.r, this.small); const take = () => { const b = this.buf; if (isFinite(b[0])) { this.ambient.setRGB(b[0], b[1], b[2]); this.horizon.setRGB(b[32], b[33], b[34]); } }; /* once the picture runs, the numbers are fetched when the graphics chip has them, without waiting for it */ if ((this.nr = (this.nr || 0) + 1) < 4) { this.r.readRenderTargetPixels(this.small, 0, 0, 4, 4, this.buf); take(); } else if (!this.wait) { this.wait = 1; const g = this.r.getContext(); this.r.readRenderTargetPixelsAsync(this.small, 0, 0, 4, 4, this.buf).then(() => { g.bindBuffer(g.PIXEL_PACK_BUFFER, null); this.wait = 0; take(); }, () => { this.nr = 0; this.wait = 0; }); g.bindBuffer(g.PIXEL_PACK_BUFFER, null); /* three leaves its buffer bound while it waits, and anyone else who reads would hit it */ } }
    this.sunAt(camAlt, sun.dot(up), this.sunCol);
  }
}
