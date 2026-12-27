// Every small light on the airfield and in the town, drawn as one cloud of points: street lamps, runway and taxiway lights, approach bars, beacons, headlamps.
import * as T from '../../lib/three.module.min.js';
export const M = { STEADY: 0, WIGA: 1, WIGB: 2, PAPI: 3, BEACON: 4, RUN: 5, ONEWAY: 6, STREET: 7 };
export class Lamps {
  constructor() { this.P = []; this.C = []; this.K = []; this.D = []; this.U = { uT: { value: 0 }, uN: { value: 0 }, uPx: { value: 800 }, uFog: { value: .0003 }, uE: { value: 1 } }; }
  /** size in metres of the glow, mode from M, a: PAPI switch angle in degrees or run order, dir: where a one-way light faces */
  add(x, y, z, col, size = .5, mode = 0, a = 0, dir = [0, 0]) { const c = col.r !== undefined ? col : new T.Color(col); this.P.push(x, y, z); this.C.push(c.r, c.g, c.b); this.K.push(size, mode, a); this.D.push(...dir); return this; }
  mesh(dyn = 0) {
    const g = new T.BufferGeometry(); for (const [k, a, n] of [['position', this.P, 3], ['aC', this.C, 3], ['aK', this.K, 3], ['aD', this.D, 2]]) { const b = new T.Float32BufferAttribute(a, n); if (dyn) b.setUsage(T.DynamicDrawUsage); g.setAttribute(k, b); }
    const m = new T.ShaderMaterial({ uniforms: this.U, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `attribute vec3 aC, aK; attribute vec2 aD; varying vec3 vC; uniform float uT,uN,uPx,uFog,uE;
void main(){ vec4 w=modelMatrix*vec4(position,1.); vec4 v=viewMatrix*w; float d=length(v.xyz); vec3 c=aC; float k=aK.y, b=mix(.10,1.,uN);
 if(k>.5&&k<2.5){ float s=sin(uT*5.5); b=max(b,.55)*step(0.,k<1.5?s:-s)*1.6; }
 else if(k>2.5&&k<3.5){ vec2 h=cameraPosition.xz-w.xz; float an=degrees(atan(cameraPosition.y-w.y,length(h))); c=mix(vec3(1.,.05,.02),vec3(1.,.93,.80),smoothstep(aK.z-.04,aK.z+.04,an)); b=1.5*smoothstep(.1,.5,dot(normalize(h),aD)); b=max(b,.05); }
 else if(k>3.5&&k<4.5){ float f=fract(uT*.75+aK.z); b=max(b,.6)*2.2*exp(-pow((f-.5)*16.,2.)); }
 else if(k>4.5&&k<5.5){ float f=fract(uT*2.-aK.z); b=b*3.*step(f,.10); }
 else if(k>5.5&&k<6.5){ vec2 h=normalize(cameraPosition.xz-w.xz); b*=smoothstep(-.05,.35,dot(h,aD))*.94+.06; }
 else if(k>6.5) b=uN*uN*1.15;
 float s=aK.x*uPx/max(d,.1), q=clamp(s,mix(1.6,2.2,uN),64.); b*=min(1.,pow(s/q,.62)*1.9+.10*uN)*mix(1.,1.7,uN); b*=exp(-pow(d*uFog*.85,2.)); vC=c*b*uE; gl_PointSize=q*(b>.002?1.:0.); gl_Position=projectionMatrix*v; if(b<=.002) gl_Position=vec4(2.,2.,2.,1.); }`, fragmentShader: `varying vec3 vC; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.) discard; float g=exp(-r*4.5)*.8+smoothstep(.10,.0,r)*1.6; gl_FragColor=vec4(vC*g,1.); }` });
    const o = this.o = new T.Points(g, m); o.frustumCulled = false; o.renderOrder = 8; return o;
  }
  tick(t, night, px, fog) { const u = this.U; u.uT.value = t; u.uN.value = night; u.uPx.value = px; u.uFog.value = fog; }
}
