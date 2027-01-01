// Quadtree globe terrain (web-mercator tiles on a sphere, camera-relative) with a layered PBR ground shader.
import * as T from '../../lib/three.module.min.js';
import { C, D2R, latOf, lonOf, mercX, mercY, ecef, enu, clamp, R } from '../geo.js';
import { ATM } from '../fx/atmosphere.js';
import { CLOUD } from '../fx/clouds.js'; import { AREAGL } from './area.js'; import { hire } from '../hire.js';
export const GBUF = /* glsl */`
layout(location=0) out highp vec4 oCol; layout(location=1) out highp vec4 oG;
vec2 octE(vec3 n){ n/=abs(n.x)+abs(n.y)+abs(n.z); return n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); }
`;
export const SHADOW = /* glsl */`
uniform sampler2D uShMap; uniform mat4 uShMat; uniform float uShOn;
float unpackD(vec4 v){ return dot(v,vec4(255./256.,255./65536.,255./16777216.,1./16777216.)); }
`+AREAGL+/* glsl */`float acShadow1(vec3 wp){ if(uShOn<.5) return 1.; vec4 s=uShMat*vec4(wp,1.); vec3 p=s.xyz/s.w; if(p.x<.002||p.x>.998||p.y<.002||p.y>.998||p.z>1.||p.z<0.) return 1.; float r=0.; vec2 px=1.2/vec2(textureSize(uShMap,0)); bool rv=uShOn>1.5; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ float d=unpackD(texture(uShMap,p.xy+vec2(x,y)*px)); r+=rv?step(d,p.z+.0008):step(p.z-.0008,d); } return r/9.; }
float acShadow(vec3 wp){ return acShadow1(wp)*areaSh(wp); }
`;
const VS = /* glsl */`
in vec3 position; in vec2 uv; uniform mat4 modelViewMatrix, projectionMatrix, modelMatrix; out vec2 vUv; out vec3 vP;
void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const FS = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp sampler2DArray;
` + GBUF + ATM + CLOUD + SHADOW + /* glsl */`
in vec2 vUv; in vec3 vP;
uniform sampler2D tNrm,tCol,tCov,tNtl,tNoise,tField,tCity,tCanopy,tLights; uniform sampler2DArray tOc0,tOc1,tOc2;
uniform vec3 uTC,uTV; uniform vec3 uF0,uF1,uF2,uF3,uF4,uF5; uniform float uSea,uCosL,uFarm,uHi,uSnow; uniform vec3 uCenter; 
uniform vec3 uAmb,uSunC; uniform float uTime,uNight,uWind,uNet; uniform vec4 uOcS; uniform float uSeason; uniform vec3 uApO,uApF,uApR; uniform vec4 uApB;
uniform float uRich;
/** how high the grass stands at a place, 0 to 1: tufts of about a metre in larger patches */
float turf(vec2 p,float l){ vec4 a=textureLod(tNoise,mat2(.043,.026,-.026,.043)*p,max(0.,l-2.)), b=textureLod(tNoise,mat2(.0091,-.0057,.0057,.0091)*p+.3,0.); return clamp((a.g*.62+a.a*.38-.5)*2.1+.42+(b.r-.5)*.9,0.,1.); }
vec2 at(vec3 f){ return f.xy+vUv*f.z; }
vec3 rnm(vec3 n,vec2 d){ return normalize(vec3(n.xy+d*n.z,n.z)); }
vec4 oc(sampler2DArray s,vec2 uv,float loop){ float f=fract(uTime/loop)*48.; float a=floor(f), b=mod(a+1.,48.); return mix(texture(s,vec3(uv,a)),texture(s,vec3(uv,b)),f-a)*2.-1.; }
void main(){
  float dist=length(vP); vec3 V=-vP/dist; vec3 up=normalize(vP+uCenter); vec3 E=normalize(vec3(-up.y,up.x,0.)), N0=cross(up,E);
  vec2 cu=(vUv*uTC.z+uTC.xy)*(256./258.)+1./258., vu=(vUv*uTV.z+uTV.xy)*(256./258.)+1./258.;
  vec4 nm=texture(tNrm,vUv*(128./129.)+.5/129.); vec3 nt; nt.xy=(nm.xy*255.-127.5)/127.5; nt.z=sqrt(max(.02,1.-dot(nt.xy,nt.xy))); float ao=nm.a, slope=1.-nt.z;
  vec3 c=texture(tCol,cu).rgb; c*=c; vec4 cv=uSea>.5?vec4(0.,0.,1.,0.):texture(tCov,vu); float ntl=uSea>.5?0.:texture(tNtl,vu).r;
  float water=uSea>.5?1.:nm.b;
  vec4 n0=texture(tNoise,at(uF0)), n1=texture(tNoise,at(uF1)), n2=texture(tNoise,at(uF3)), n3=texture(tNoise,at(uF4)*1.0), n4=texture(tNoise,at(uF5));
  float near1=1.-smoothstep(9000.,42000.,dist), near2=1.-smoothstep(1200.,7000.,dist), near3=1.-smoothstep(120.,900.,dist);
  float lum=dot(c,vec3(.3,.6,.1)), green=clamp((c.g-c.r)/(c.g+c.r+.001)*7.+.25,0.,1.), snow=smoothstep(.34,.55,lum)*smoothstep(.80,.96,c.b/(c.r+.001));
  float tree=clamp(cv.r*1.15,0.,1.), crop=clamp(cv.g*1.1,0.,1.), built=cv.a;
  vec3 col=c; float rough=.94, spec=.03; vec2 dn=vec2(0.);
  // macro break-up of the ~1 km source pixels
  col*=mix(1.,.62+.76*n0.r,(.55*near1+.2)*(1.-uHi)); col*=mix(1.,.7+.6*n1.g,.5*near1*(1.-uHi*.75));
  // --- grass / bare soil / sand
  float bare=(1.-green)*(1.-snow); vec3 soil=col*mix(vec3(1.),vec3(1.12,.97,.82),n1.b); vec3 grass=mix(col,vec3(.075,.105,.030)*(.7+lum*4.),.35*green); vec3 base=mix(grass,soil,bare);
  base*=mix(1.,.72+.56*n2.r,near2*.8); base*=mix(1.,.66+.68*n3.g,near3); dn+=(n2.rg-.5)*.35*near2+(n4.rg-.5)*.7*near3;
  // --- cultivated land: parcels, bunds, furrows
  if(crop>.02&&near1>.0){ vec4 f=uFarm>.5?texture(tField,at(uF0)*.5):texture(tField,at(uF1)*(1.+uHi)); vec3 g=col*vec3(.78,1.22,.62)+vec3(-.004,.012,-.004), y=col*vec3(1.45,1.22,.72)+vec3(.02,.012,0.), b=col*vec3(1.05,.86,.70);
    vec3 p=f.r<.42?g:(f.r<.68?y:b); p*=.78+.44*f.b; p*=1.+(f.a-.5)*.25*near2; p=mix(p,vec3(.05,.065,.025),(1.-smoothstep(.12,.45,f.g))*.65); float k=smoothstep(.25,.6,crop+(n1.a-.5)*.5)*near1; p=mix(p,col*(.84+.34*f.b)*mix(.80,1.,smoothstep(.12,.45,f.g)),uHi*.9); base=mix(base,p,k*.9*mix(1.,1.-smoothstep(1500.,7000.,dist),uHi)); dn+=vec2((f.a-.5)*.3)*near2*k; }
  // --- forest canopy
  float tm=smoothstep(.30,.62,tree+(n1.r-.5)*.55+(n0.b-.5)*.25); vec4 cn=texture(tCanopy,at(uF2)); { vec3 t=mix(col,vec3(.028,.052,.018),.45)*(.55+.9*mix(.5,cn.b,near2)); t*=mix(vec3(1.),mix(vec3(.8,.9,.8),vec3(1.25,1.12,.7),cn.a),near2*.6); t=mix(t,col*(.50+1.0*mix(.5,cn.b,near2)),uHi*.80); base=mix(base,t,tm); dn=mix(dn,(cn.rg*2.-1.)*1.3*near2,tm); ao*=mix(1.,.55+.55*cn.b,tm*near2); }
  // --- rock faces with strata
  float hgt=uCamAlt+dot(vP,uCUp)+dist*dist/12742000.; snow=max(snow,uHi*smoothstep(uSnow-150.,uSnow+420.,hgt+(n1.r-.5)*500.+(n0.b-.5)*500.-slope*900.)); float rk=smoothstep(.16,.34,slope+(n2.g-.5)*.12*near2+(n1.g-.5)*.10)*(1.-tm*.75); { float st=.5+.5*sin(hgt*.09+n1.r*9.+n2.r*3.); vec3 r=mix(vec3(lum),col,.7)*(.62+.45*st)*(.7+.6*n2.b); r=mix(r,col*(.80+.30*st)*(.72+.56*n2.b),uHi*.8); base=mix(base,mix(r,base,snow*.35),rk*(.85-.45*snow)*(1.-.35*uHi)); dn+=(n2.ba-.5)*1.1*rk*near2; }
  // --- snow
  { vec3 sn=vec3(.78,.81,.86)*(.9+.1*n1.r); base=mix(base,mix(sn,col*1.12,uHi*.45),snow*(1.-rk*.75*(1.-uHi*.5))); rough=mix(rough,.6,snow); }
  // --- towns
  float bt=smoothstep(.10,.55,built+(n1.g-.5)*.35); if(bt>.001){ vec4 ct=texture(tCity,at(uF2)*1.0); vec3 cc=ct.rgb*ct.rgb*.62; vec3 av=vec3(.115,.105,.088); cc=mix(av,cc,1.-smoothstep(5000.,16000.,dist)); cc=mix(cc,col*(.55+1.5*dot(cc,vec3(3.))),uHi*(.90-.30*near3)); if(uNet>.5){ vec3 du=mix(vec3(.235,.20,.150),vec3(.150,.140,.125),smoothstep(.35,.65,n1.g*.6+n2.r*.4))*(.70+.55*n2.g)*(.80+.4*n3.g); float gr=clamp((col.g-col.r)*9.+tree*.6,0.,.75); du=mix(du,vec3(.060,.075,.030)*(.7+.7*n3.r),gr*smoothstep(.3,.6,n2.b*.5+n1.r*.5)); cc=mix(du*(.55+2.2*lum),col*.9,smoothstep(900.,5000.,dist)*.6); bt=smoothstep(.04,.30,built+(n1.g-.5)*.12); }
    base=mix(base,uNet>.5?cc:mix(cc,col*1.1,.22+.3*uHi),bt*.86*mix(1.,1.-smoothstep(900.,4200.,dist),uHi*(1.-uNet))); dn*=1.-bt; rough=mix(rough,.85,bt); ao=mix(ao,1.,bt*.5); }
  // --- mown grass inside the fence of the one airfield that is drawn in full
  if(uApB.y>uApB.x){ vec3 q=vP-uApO; float s=dot(q,uApF), x=dot(q,uApR), e=max(max(uApB.x-s,s-uApB.y),max(uApB.z-x,x-uApB.w)), k=1.-smoothstep(-30.,90.,e+(n1.r-.5)*120.); if(k>0.){ vec3 g=mix(vec3(.098,.092,.048),vec3(.058,.080,.030),smoothstep(.36,.66,n1.g*.5+n2.r*.5))*(.82+.36*n3.g); float tall=0.,shade=1.; if(dist<520.){ vec2 qq=vec2(s,x); if(uRich>.5&&dist<170.&&e<-2.){ vec3 v3=vec3(dot(V,uApF),dot(V,uApR),max(.10,dot(V,up))), l3=vec3(dot(uSunDir,uApF),dot(uSunDir,uApR),max(.12,dot(uSunDir,up))); const float HG=.55; float fd=1.-smoothstep(70.,170.,dist), lod=log2(max(1.,dist*.05)); vec2 st=v3.xy/v3.z*HG; float h=1.,hp=1.,g0=0.,gp=0.; vec2 p=qq+st*.5; for(int i=0;i<18;i++){ g0=turf(p,lod); if(g0>=h) break; hp=h; gp=g0; h-=1./18.; p-=st/18.; } float f=clamp((hp-gp)/max(.001,(hp-gp)+(g0-h)),0.,1.); p+=st/18.*(1.-f); h=mix(h,hp,1.-f); tall=h; vec2 ls=l3.xy/l3.z*HG; for(int i=1;i<6;i++){ float u=float(i)*.11, t=turf(p+ls*u,lod); shade=min(shade,1.-clamp((t-h-u)*5.,0.,1.)*(1.-u)); } shade=mix(1.,.38+.62*shade,fd); tall=mix(.5,tall,fd); qq=mix(qq,p,fd); } vec4 ta=texture(tNoise,mat2(.170,.060,-.060,.170)*qq), tb=texture(tNoise,mat2(.053,-.031,.031,.053)*qq+.37), t1=clamp((mix(ta,tb,.42)-.5)*1.45+.5,0.,1.), t2=mix(texture(tNoise,mat2(.71,.43,-.43,.71)*qq),texture(tNoise,mat2(1.31,-.88,.88,1.31)*qq+.21),.5); t2=clamp((t2-.5)*1.4+.5,0.,1.); float w=1.-smoothstep(120.,520.,dist),w2=1.-smoothstep(14.,90.,dist); g*=1.+((t1.g-.5)*1.5+(t1.r-.5)*.8)*w*.8+((t2.g-.5)*2.4)*w2; g=mix(g,vec3(.19,.165,.085)*(.6+.8*t2.r),smoothstep(.54,.66,t1.b)*.55*w); g=mix(g,vec3(.15,.125,.085)*(.7+.6*t2.g),smoothstep(.60,.70,n3.r*.6+t1.a*.4)*.7*w); dn+=((t1.rg-.5)*1.2+(t2.rg-.5)*1.6*w2)*w; if(uRich>.5&&dist<170.&&e<-2.){ vec3 tip=mix(vec3(.150,.150,.060),vec3(.205,.180,.090),t1.b); g=mix(g*(.50+.62*tall),tip*(.75+.5*t2.g),smoothstep(.55,.98,tall)*.55)*shade; } } base=mix(base,g,k); bt*=1.-k; crop*=1.-k; dn=mix(dn,(n2.rg-.5)*.3*near2,k); rough=mix(rough,.95,k); } }
  // --- winter: snow lies on everything flat; bunds, roads, bare hedges and steep rock show through
  float ws=snowAt(vP), hill=0.; if(ws>.001){ { vec4 mC=texture(tNoise,mat2(6.,-4.,4.,6.)*at(uF1)); float w=smoothstep(500.,2600.,dist); n2=mix(n2,clamp((mix(n2,mC,.62)-.5)*1.25+.5,0.,1.),w); } float drift=smoothstep(.25,.62,n2.r*.6+n1.g*.4);
    float con=smoothstep(1720.,1880.,hgt+(n1.r-.5)*160.)*(1.-smoothstep(3250.,3650.,hgt+(n1.g-.5)*500.)); hill=smoothstep(.05,.20,slope); float far1=1.-smoothstep(9000.,60000.,dist); vec4 mA=texture(tNoise,mat2(2.,1.,-1.,2.)*at(uF0)), mB=texture(tNoise,mat2(2.,-1.,1.,2.)*at(uF1));
    // crags: steep ground sheds its snow in ribs and gullies
    float sg2=slope-.225+(n0.g-.5)*.10+(n1.b-.5)*.24*far1+(n2.g-.5)*.22*near2; float crag=smoothstep(.0,.10,sg2)*(1.-tm*con*.8); vec3 rock=mix(vec3(.105,.098,.094),vec3(.165,.145,.125),n1.g)*(.55+.55*n2.b+.35*n0.r)*(.82+.30*(.5+.5*sin(hgt*.11+n1.r*9.+n2.r*3.)));
    float wood=tm*con, bareT=tm*(1.-con); float crown=mix(.5,cn.b,near2);
    float open=1.-crag*.90-bareT*.24-bt*mix(.26,.06,near3); vec4 wf=texture(tField,at(uF1)*(1.+uHi)); float bund=(1.-smoothstep(.08,.36,wf.g))*smoothstep(.2,.6,crop)*near1*(1.-smoothstep(2500.,9000.,dist)); float k=clamp(ws*open*(1.-bund*.50)*(.80+.24*drift),0.,1.); k*=1.-.45*smoothstep(.50,.66,n3.r)*near3*step(.35,crop+tm); float tr=(1.-smoothstep(.0,.35,n4.r))*near3;
    float pk=wf.b*.6+wf.a*.4, wide=smoothstep(.15,.5,crop+.25*bareT)*(1.-hill)*(1.-smoothstep(5000.,17000.,dist))*(.30+.85*smoothstep(.34,.66,n0.r*.55+n0.b*.45)); vec3 sn=mix(vec3(.62,.69,.79),vec3(.735,.775,.825),drift)*(1.-wide*(.16-.20*pk))*(.90+.12*mix(n0.g,mix(mA.b,n1.b,.4),1.-smoothstep(4000.,15000.,dist)))*(.93+.09*n3.g*near2)*(1.-tr*.10); base=mix(base,vec3(.115,.10,.082)*(.7+.6*n2.b),bt*near3*.85*ws); vec3 under=mix(base,vec3(dot(base,vec3(.33)))*vec3(1.12,.94,.76),.6*ws); under=mix(under,vec3(.20,.155,.115)*(.7+.6*crown),bareT*.7*ws); under=mix(under,rock,crag*ws); base=mix(under,sn,k); { float hed=(1.-smoothstep(.10,.42,wf.g))*smoothstep(.46,.60,n1.r*.6+n0.g*.4)*wide*smoothstep(500.,2200.,dist)*(1.-bt); base=mix(base,vec3(.155,.125,.098)*(.7+.6*n2.r),hed*.62*ws); }
    { vec3 fir=mix(vec3(.020,.036,.026),vec3(.036,.056,.036),n1.r)*(.45+1.1*crown); float load=.10+.30*smoothstep(.45,.75,n0.r*.5+n1.g*.5+(hgt-2300.)*.0002)+.25*smoothstep(.62,.80,crown)*near2; float gap=smoothstep(.46,.78,mix(n1.b,mA.b,.45)+(n2.r-.5)*.42*near2)*.55; fir=mix(fir,sn*.85,clamp(load+gap*(1.-near2*.3),0.,.85)); base=mix(base,fir,wood*ws*.96); }
    dn=mix(dn,(n1.rg-.5)*.22*near2+(n3.rg-.5)*.26*near3,k); dn+=hill*(1.-wood*.6)*((n0.ba-.5)*.75+((n1.ba-.5)*(.18+.34*n0.g)+(mA.ab-.5)*(.30+.62*n1.r)+(mB.ba-.5)*.34*near1)*far1*(.35+.65*smoothstep(.10,.32,slope))+(n2.ba-.5)*.7*near2*crag)*(1.-uSea); rough=mix(rough,.55,k); ao=mix(ao,1.,k*.5*(1.-hill)); }
  vec3 nrm=rnm(nt,dn*.55); float shC=cloudShade(vP,uSunDir), shA=acShadow(vP), sunUp=smoothstep(-.02,.06,dot(up,uSunDir));
  vec3 L=vec3(dot(uSunDir,E),dot(uSunDir,N0),dot(uSunDir,up)); float ndl=max(0.,dot(nrm,L)); vec3 sun=uSunC*shC*shA*sunUp;
  vec3 W=normalize(E*nrm.x+N0*nrm.y+up*nrm.z);
  vec3 bounce=uAmb*ao*(.55+.45*nrm.z)+uSunC*.028*base*sunUp*2.; vec3 lit=base*(sun*ndl/PI+bounce);
  { vec3 H=normalize(L+vec3(dot(V,E),dot(V,N0),dot(V,up))); lit+=sun*ndl*pow(max(0.,dot(nrm,H)),24.)*.02*(1.-rough+.05); }
  vec4 g=vec4(octE(W),0.,rough);
  // --- water: JONSWAP spectrum slopes, sun glitter, reflectance resolved in the screen-space pass
  if(water>.01){
    float lod1=1.-smoothstep(2500.,9000.,dist), lod2=1.-smoothstep(250.,1100.,dist); float wnd=uWind*mix(.45,1.,uSea>.5?1.:smoothstep(.85,1.,cv.b));
    vec4 a=oc(tOc0,at(uF2)*.25,20.), b=oc(tOc1,at(uF3)*.5,9.), d=oc(tOc2,at(uF5)*.5,4.); vec4 a2=oc(tOc0,at(uF1)*.37+.31,20.);
    vec2 s=a.xy*uOcS.x+a2.xy*uOcS.x*.6*(1.-lod1*.6)+b.xy*uOcS.y*lod1+d.xy*uOcS.z*lod2; float still=uHi*(1.-uSea); s*=wnd*mix(1.,mix(.13,.045,uWin),still); float var=((.0035+.008*(1.-lod1)+.006*(1.-lod2))*wnd*wnd)*mix(1.,.22,still)+.0004; 
    vec3 wn=normalize(vec3(-s.x,s.y,1.)); vec3 vt=vec3(dot(V,E),dot(V,N0),dot(V,up)); if(dot(wn,vt)<.02) wn=normalize(wn+vt*(.03-dot(wn,vt)));
    vec3 H=normalize(L+vt); float nh=max(1e-3,H.z); vec2 hs=H.xy/nh-vec2(-s.x,s.y); float D=exp(-dot(hs,hs)/(2.*var))/(2.*PI*var*pow(nh,4.)); float F=.02+.98*pow(1.-max(0.,dot(H,L)),5.); float gl=D*F/(4.*max(.06,vt.z)*1.0);
    float depthTint=max(smoothstep(.3,1.,cv.b),smoothstep(-1.6,-2.6,hgt)); vec3 deep=mix(vec3(.020,.045,.042),vec3(.006,.022,.034),depthTint); vec3 wc=mix(deep,c*.9,.45*(1.-depthTint*.6)); float inl=uHi*(1.-uSea); float foam=(1.-inl)*max(0.,a.a*.5+.5)*max(0.,b.a*.5+.5)*smoothstep(.9,1.7,wnd)*lod1; float shore=(1.-smoothstep(.45,.85,nm.b))*(1.-uSea)*near2*n3.r;
    vec3 wl=wc*(sun*max(0.,L.z)/PI*1.2+uAmb*1.1)+min(gl,40.)*sun*max(0.,L.z)*.5+(foam*.5+shore*.35)*(sun*max(0.,L.z)/PI+uAmb)*.7;
    if(ws>.001&&uSea<.5){ float ice=ws*smoothstep(.50,.60,n1.r*.55+n2.r*.35+(1.-depthTint)*.16)*(1.-smoothstep(.62,.95,depthTint)*.75); vec3 ic=mix(vec3(.30,.36,.40),vec3(.60,.64,.69),smoothstep(.45,.62,n2.g)); wl=mix(wl,ic*(sun*max(0.,L.z)/PI+uAmb),ice*.85); wn=normalize(mix(wn,vec3(0.,0.,1.),ice)); var=mix(var,.03,ice); foam=mix(foam,1.,ice*.75); }
    vec3 Wn=normalize(E*wn.x+N0*wn.y+up*wn.z); lit=mix(lit,wl,water); g=mix(g,vec4(octE(Wn),1.-foam*.7,sqrt(var)*2.2),step(.5,water)); }
  if(uNight>.01){ vec4 l=texture(tLights,at(uF1)); float pt=mix(.055,l.r*1.7,1.-smoothstep(4000.,30000.,dist)); vec3 lc=mix(vec3(1.,.50,.14),vec3(.85,.95,1.),step(.86,l.g)*.6); float k=(ntl*ntl*1.2+ntl*.12)*(1.-smoothstep(.02,.07,slope))*(uNet>.5?smoothstep(.02,.22,built):1.)+bt*.10; lit+=lc*pt*k*uNight*1.6*(1.-water); }
  oCol=vec4(lit,1.); oG=g;
}`;
const N = 64;
function gridIndex() {
  const id = [], w = N + 1; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * w + i; (i + j) & 1 ? id.push(a, a + w, a + 1, a + 1, a + w, a + w + 1) : id.push(a, a + w, a + w + 1, a, a + w + 1, a + 1); }
  let s = w * w; for (let e = 0; e < 4; e++, s += w) for (let t = 0; t < N; t++) { const f = k => e === 0 ? k : e === 1 ? N * w + k : e === 2 ? k * w : k * w + N; const a = f(t), b = f(t + 1), c = s + t, d = s + t + 1; (e === 0 || e === 3) ? id.push(a, b, c, b, d, c) : id.push(a, c, b, b, c, d); }
  return new T.BufferAttribute(new Uint16Array(id), 1);
}
function gridUv() { const w = N + 1, u = new Float32Array((w * w + 4 * w) * 2); let p = 0; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { u[p++] = i / N; u[p++] = j / N; } for (let e = 0; e < 4; e++) for (let t = 0; t <= N; t++) { u[p++] = (e < 2 ? t : e === 2 ? 0 : N) / N; u[p++] = (e === 0 ? 0 : e === 1 ? N : t) / N; } return new T.BufferAttribute(u, 2); }
const K = (z, x, y) => z + '/' + x + '/' + y;
export class Terrain {
  constructor(renderer, scene, shared, airports, opt = {}) {
    this.r = renderer; this.scene = scene; this.group = new T.Group(); scene.add(this.group); this.idx = gridIndex(); this.uv = gridUv(); this.nodes = new Map(); this.tex = new Map(); this.inflight = 0; this.maxZ = opt.maxZ || 15; this.detail = 2.1; this.frame = 0; this.drawn = []; this.onLeaf = null; this.onDrop = null; this.queue = []; this.pending = 0;
    const tx = () => ({ value: null }), v3 = () => ({ value: new T.Vector3() });
    this.local = { tNrm: tx(), tCol: tx(), tCov: tx(), tNtl: tx(), uTC: v3(), uTV: v3(), uF0: v3(), uF1: v3(), uF2: v3(), uF3: v3(), uF4: v3(), uF5: v3(), uSea: { value: 0 }, uCosL: { value: 1 }, uFarm: { value: 0 }, uNet: { value: 0 }, uHi: { value: 0 }, uSnow: { value: 4150 } };
    this.u = { ...shared, ...this.local, uApO: { value: new T.Vector3() }, uApF: { value: new T.Vector3() }, uApR: { value: new T.Vector3() }, uApB: { value: new T.Vector4() }, tNoise: tx(), tField: tx(), tCity: tx(), tCanopy: tx(), tLights: tx(), tOc0: tx(), tOc1: tx(), tOc2: tx(), uOcS: { value: new T.Vector4(.4, .4, .4, 1) }, uCenter: v3(), uSeason: { value: 0 } };
    this.mat = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: FS, uniforms: this.u });
    this.white = new T.DataTexture(new Uint8Array([20, 40, 50, 255]), 1, 1); this.white.needsUpdate = true; this.zero = new T.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); this.zero.needsUpdate = true;
    this.base = new URL(opt.data || '../../data/world/', import.meta.url).href; const nW = opt.workers || Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) - 2)); this.workers = [];
    this.live = false;
    const crew = () => hire(() => { const w = new Worker(new URL('./terrain.worker.js', import.meta.url), { type: 'module' }); w.load = 0; return w; }, { t: 'init', base: this.base, ap: airports, live: opt.live }, m => m.t === 'ready', (m, w) => { if (m.t === 'ready') { this.bounds = m.bounds; this.workers.push(w); } else this.msg(w, m); }, 'Land data', 90000);
    this.ready = crew().then(() => { for (let i = 1; i < nW; i++) crew().catch(e => console.warn(e.message)); }); // the rest join once the first has the data
    this.texReady = hire(() => new Worker(new URL('./textures.worker.js', import.meta.url), { type: 'module' }), 0, m => m.k === 'done', m => { if (m.k !== 'done') this.detailTex(m); }, 'Ground textures', 90000).then(w => { w.terminate(); });
  }
  detailTex(m) {
    const an = this.r.capabilities.getMaxAnisotropy(); let t;
    if (m.k.startsWith('ocean')) { t = new T.DataArrayTexture(m.d, m.w, m.w, m.F); this.u.uOcS.value.setComponent(+m.k[5], m.kS); this.u['tOc' + m.k[5]].value = t; } else { t = new T.DataTexture(m.d, m.w, m.w); this.u[{ noise: 'tNoise', field: 'tField', city: 'tCity', canopy: 'tCanopy', lights: 'tLights' }[m.k]].value = t; }
    t.wrapS = t.wrapT = T.RepeatWrapping; t.format = T.RGBAFormat; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, an); t.needsUpdate = true;
  }
  send(m) { const w = this.workers.reduce((a, b) => a.load <= b.load ? a : b); w.load++; this.pending++; w.postMessage(m); }
  msg(w, m) {
    if (m.t === 'live') { if (m.on && !this.live) { this.live = true; } return; }
    w.load--; this.pending--;
    if (m.t === 'err') { if (!this.errs) this.errs = 0; if (this.errs++ < 5) console.error('terrain', m.was, m.id, m.e); const n = m.was === 'chunk' && this.nodes.get(m.id); if (n) n.st = 3; return; }
    if (m.t === 'tex') return this.gotTex(m);
    const n = this.nodes.get(m.id); if (!n) return; const g = new T.BufferGeometry(); g.setIndex(this.idx); g.setAttribute('position', new T.BufferAttribute(m.pos, 3)); g.setAttribute('uv', this.uv); g.boundingSphere = new T.Sphere(new T.Vector3(), m.rad);
    const t = new T.DataTexture(m.nm, 129, 129); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    const mesh = new T.Mesh(g, this.mat); mesh.matrixAutoUpdate = false; mesh.matrixWorldAutoUpdate = false; mesh.visible = false; mesh.renderOrder = -n.z; n.mesh = mesh; n.nrm = t; n.cen = m.cen; n.ht = m.ht; n.mn = m.mn; n.mx = m.mx; n.rad = m.rad; n.sea = m.sea; n.ct = m.ct; n.cv = m.cv; n.lc = m.lc; n.demz = m.demz; n.st = 2;
    mesh.onBeforeRender = () => this.bind(n); this.group.add(mesh); if (this.onLeaf && n.z >= 12) this.onLeaf(n);
  }
  gotTex(m) {
    const e = this.tex.get(m.id); if (!e) return; const fin = t => { t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
    if (m.blob) createImageBitmap(new Blob([m.blob], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }).then(b => { const t = new T.Texture(b); t.flipY = false; t.colorSpace = T.NoColorSpace; e.a = fin(t); e.st = 2; });
    else if (m.rgba) { e.a = fin(new T.DataTexture(m.rgba, 258, 258)); const n = new T.DataTexture(m.ntl, 258, 258, T.RedFormat); n.unpackAlignment = 1; e.b = fin(n); e.st = 2; } else e.st = 3;
  }
  getTex(kind, t) { // nearest loaded ancestor of tile t=[z,x,y]; requests the exact one
    let [z, x, y] = t, first = true; while (z >= 3) { const k = kind + K(z, x, y); let e = this.tex.get(k); if (!e && (first || z === 3 || z === 5)) { e = { st: 1, t: 0 }; this.tex.set(k, e); this.send({ t: 'tex', id: k, k: kind, z, x, y }); } if (e) { e.t = this.frame; if (e.st === 2) return [e, z, x, y]; } first = false; z--; x >>= 1; y >>= 1; } return null;
  }
  bind(n) {
    const u = this.local, f = (o, s, q) => { const k = 2 ** (s - n.z); o.value.set((n.x * k) % 1, (n.y * k) % 1, k); }; u.tNrm.value = n.nrm; u.uSea.value = n.sea ? 1 : 0; u.uCosL.value = n.cosl; u.uFarm.value = n.lat > 43 ? 1 : 0; u.uNet.value = this.net && this.net(n) ? 1 : 0;
    f(u.uF0, 12); f(u.uF1, 14); f(u.uF2, 18); f(u.uF3, 18); f(u.uF4, 20); f(u.uF5, 21);
    const s = (t, o) => { const k = 2 ** (t[1] - n.z); o.value.set(n.x * k - t[2], n.y * k - t[3], k); };
    const c = n.ct && this.getTex('c', n.ct), v = n.cv && this.getTex('v', n.cv); if (c) { u.tCol.value = c[0].a; s(c, u.uTC); u.uHi.value = c[1] >= 11 ? 1 : c[1] === 10 ? .8 : c[1] === 9 ? .5 : 0; } else { u.tCol.value = this.white; u.uHi.value = 0; } if (v) { u.tCov.value = v[0].a; u.tNtl.value = v[0].b; s(v, u.uTV); } else { u.tCov.value = this.zero; u.tNtl.value = this.zero; }
    this.mat.uniformsNeedUpdate = true;
  }
  node(z, x, y) { const k = K(z, x, y); let n = this.nodes.get(k); if (!n) { const lat = latOf((y + .5) / 2 ** z), lon = lonOf((x + .5) / 2 ** z), cosl = Math.cos(lat * D2R); n = { k, z, x, y, st: 0, lat, lon, cosl, size: C / 2 ** z * cosl, c0: ecef(lat, lon, 0), used: 0 }; this.nodes.set(k, n); } n.used = this.frame; return n; }
  ask(n, d) { if (n.st === 0) this.queue.push([d / n.size, n]); }
  update(camE, camAlt, frustum) {
    this.frame++; this.queue.length = 0; for (const n of this.drawn) n.mesh.visible = false; this.drawn.length = 0; this.cam = camE; this.u.uCenter.value.set(camE[0], camE[1], camE[2]); this.horizon = Math.sqrt(2 * R * Math.max(camAlt, 2)) + 420000; const b = this.bounds, s = 2 ** -3;
    for (let y = Math.floor(b.y0 / 32); y < b.y1 / 32; y++) for (let x = Math.floor(b.x0 / 32); x < b.x1 / 32; x++) this.visit(this.node(3, x, y));
    this.queue.sort((a, b) => a[0] - b[0]); for (const [, n] of this.queue) { if (this.pending > this.workers.length * 3) break; n.st = 1; this.send({ t: 'chunk', id: n.k, z: n.z, x: n.x, y: n.y }); }
    for (const n of this.drawn) { const m = n.mesh; m.visible = true; m.matrixWorld.makeTranslation(n.cen[0] - camE[0], n.cen[1] - camE[1], n.cen[2] - camE[2]); m.matrixWorldNeedsUpdate = false; }
    if (this.frame % 60 === 0) this.gc();
  }
  dist(n) { const c = n.cen || n.c0, d = Math.hypot(c[0] - this.cam[0], c[1] - this.cam[1], c[2] - this.cam[2]); return Math.max(0, d - (n.rad ? n.rad * .72 : n.size * .7)); }
  visit(n) {
    const d = this.dist(n); if (d > this.horizon + n.size) return true; const want = n.z < 5 || (n.z < this.maxZ && !(n.sea && n.z >= 13) && d < n.size * this.detail * .62);
    if (want) { const ch = [0, 1, 2, 3].map(i => this.node(n.z + 1, n.x * 2 + (i & 1), n.y * 2 + (i >> 1))); let ok = true; for (const c of ch) if (c.st !== 2) { ok = false; this.ask(c, this.dist(c)); } if (ok || n.st !== 2) { let all = true; for (const c of ch) all = this.visit(c) && all; if (n.st === 0 && n.z >= 4) this.ask(n, d * .2); return all; } }
    if (n.st === 2) { this.drawn.push(n); return true; } this.ask(n, d); return false;
  }
  gc() {
    if (this.nodes.size > 1500) for (const [k, n] of this.nodes) if (this.frame - n.used > 240 && n.st !== 1) { if (n.mesh) { this.group.remove(n.mesh); n.mesh.geometry.index = null; n.mesh.geometry.deleteAttribute('uv'); n.mesh.geometry.dispose(); n.nrm.dispose(); if (this.onDrop) this.onDrop(n); } this.nodes.delete(k); }
    if (this.tex.size > 260) for (const [k, e] of this.tex) if (this.frame - e.t > 400 && e.st !== 1) { e.a && e.a.dispose(); e.b && e.b.dispose(); this.tex.delete(k); }
  }
  /** rendered ground height (m) and whether it is water */
  /** what covers the land at a point, 0..1 each: trees, crops, water, houses; null when that tile has not been read */
  cover(lat, lon) {
    const u = mercX(lon), v = mercY(lat); for (const z of [15, 14, 13, 12]) { const k = 2 ** z, x = Math.floor(u * k), y = Math.floor(v * k), n = this.nodes.get(K(z, x, y)); if (!n?.lc) continue; const p = (Math.min(32, Math.round((v * k - y) * 32)) * 33 + Math.min(32, Math.round((u * k - x) * 32))) * 4; return [n.lc[p] / 255, n.lc[p + 1] / 255, n.lc[p + 2] / 255, n.lc[p + 3] / 255]; } return null;
  }
  heightAt(lat, lon) {
    const u = mercX(lon), v = mercY(lat); for (let z = this.maxZ; z >= 4; z--) { const k = 2 ** z, x = Math.floor(u * k), y = Math.floor(v * k), n = this.nodes.get(K(z, x, y)); if (n && n.st === 2) { const X = clamp((u * k - x) * N, 0, N - 1e-6), Y = clamp((v * k - y) * N, 0, N - 1e-6), i = X | 0, j = Y | 0, a = X - i, b = Y - j, w = N + 1, h = n.ht, o = j * w + i; this.hz = z; const t = n.nrm.image.data[((j * 2) * 129 + i * 2) * 4 + 2]; this.lastWater = n.sea || t > 128; return (h[o] * (1 - a) + h[o + 1] * a) * (1 - b) + (h[o + w] * (1 - a) + h[o + w + 1] * a) * b; } } this.hz = 0; this.lastWater = false; return 0;
  }
}
