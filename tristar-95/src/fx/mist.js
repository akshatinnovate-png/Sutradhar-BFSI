// Visibility the player can set: a layer of fog or haze over the ground, integrated exactly along every line of sight, with a thin remainder up to the cruising levels.
import * as T from '../../lib/three.module.min.js';
/** uMist: thickness per metre, height of the top, softness of the top, height of the eye (all over the ground); uMistU: up, w = metres in front of the eye that stay clear */
export const MU = { uMist: { value: new T.Vector4(0, 500, 140, 0) }, uMistU: { value: new T.Vector4(0, 1, 0, 0) }, uMistF: { value: new T.Color() }, uMistG: { value: new T.Color() } };
export const MIST = /* glsl */`
uniform vec4 uMist,uMistU;
float mistA(float h){ float x=(h-uMist.y)/uMist.z; return h-uMist.z*(x>30.?x:log(1.+exp(x)))-720.*exp(-max(h,0.)/9000.); }
float mistTau(vec3 d,float L){ if(uMist.x<2e-6) return 0.; L=min(max(0.,L-uMistU.w),160000.); float mu=dot(d,uMistU.xyz), q=(1.-mu*mu)/12742000., tm=clamp(-mu*6371000.,0.,L), h0=uMist.w, h1=h0+tm*(mu+q*tm), h2=h0+L*(mu+q*L), s=0.;
  for(int i=0;i<2;i++){ float a=i==0?h0:h1, b=i==0?h1:h2, l=i==0?tm:L-tm, e=b-a; if(l<=0.) continue; if(abs(e)<2.){ float m=.5*(a+b); s+=l*(1./(1.+exp(min(30.,(m-uMist.y)/uMist.z)))+.08*exp(-max(m,0.)/9000.)); } else s+=l*(mistA(b)-mistA(a))/e; }
  return uMist.x*s; }
`;
/** how high a fog of this visibility reaches: a dense one lies flat, haze fills the air up to the clouds */
const top = V => Math.min(2600, Math.max(160, 160 * Math.pow(V / 100, .55)));
/** the same sum straight along one direction, for the sun: h height of the eye, mu sine of the elevation */
export function tau(h, mu) { const m = MU.uMist.value; if (m.x < 2e-6) return 0; const A = h => { const x = (h - m.y) / m.z; return h - m.z * (x > 30 ? x : Math.log(1 + Math.exp(x))) - 720 * Math.exp(-Math.max(h, 0) / 9000); }; return m.x * (A(60000) - A(h)) / Math.max(.09, mu); }
/** V: metres one can see, or Infinity; k: how far to go there in this frame */
export function mist(V, k, h, up, clear, amb, sun, mu, night, lamps) {
  const m = MU.uMist.value, b = V < 6e4 ? 3 / V : 1e-7, H = V < 6e4 ? top(V) : m.y; m.x = Math.exp(Math.log(Math.max(1e-7, m.x)) + (Math.log(b) - Math.log(Math.max(1e-7, m.x))) * k); m.y += (H - m.y) * k; m.z = m.y * .28; m.w = h; MU.uMistU.value.set(up.x, up.y, up.z, clear);
  const t = tau(h, mu), thru = Math.exp(-t * .45), d = Math.max(0, mu) / Math.PI, F = MU.uMistF.value, G = MU.uMistG.value, w = (.60 + .25 * thru) * (1 - .72 * night), l = night * (.0004 + .0016 * lamps); for (const c of ['r', 'g', 'b']) { F[c] = w * (amb[c] + sun[c] * d * .95); G[c] = sun[c] * .085 * Math.exp(-t * .8) * Math.min(1, Math.max(0, mu + .05) * 12); } const g = (F.r + F.g + F.b) / 3; F.r = F.r * .55 + g * .45 + l; F.g = F.g * .55 + g * .45 + l * .84; F.b = F.b * .55 + g * .46 + l * .66;
  return { thru: Math.exp(-t * .55), t };
}
