// Where the concrete is: runway 09-27 along Z, runway 14-32 crossing it on the diagonal, taxiways Alpha and Bravo. Pure numbers in the stand frame
// (x north, z east), shared by the ground shader, the city builder, the lamps, the traffic and the flight model.
const A = 134.2 * Math.PI / 180, r5 = v => Math.round(v * 1e5) / 1e5;
/** runway 14-32: crossing point with 09-27, unit vector along a landing on 14, unit vector to its left (north-east), thresholds along it, widths */
export const X = { x: -245, z: -460, u: [r5(Math.cos(A)), r5(Math.sin(A))], n: [r5(Math.sin(A)), r5(-Math.cos(A))], a: -1588, b: 1337, hdg: 134.2, w: 22.5, pave: 30, half: 90, over: 150, q: 330, qlen: 321, pad: 75 };
/** metres along and across runway 14-32 */
export const local = (x, z) => [(x - X.x) * X.u[0] + (z - X.z) * X.u[1], (x - X.x) * X.n[0] + (z - X.z) * X.n[1]];
export const world = (s, d = 0) => [X.x + X.u[0] * s + X.n[0] * d, X.z + X.u[1] * s + X.n[1] * d];
/** where Alpha (x = -85) crosses its centreline */
export const ALX = -624.53, ALS = (-85 - X.x) / X.u[0];
/** cleared strip: s from the far end of the overrun to the other */
export const strip = (x, z, m = 0) => { const [s, d] = local(x, z); return Math.abs(d) < X.half + m && s > X.a - X.over - m && s < X.b + X.over + m; };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; }, A0 = Math.abs, MX = Math.max;
/** signed distance to the parts of the pavement, metres; the same figures as PAVE below */
export function parts(x, z) { const [s, d] = local(x, z); return { s, d, rwy: Math.min(MX(A0(d) - X.pave, A0(s - (X.a + X.b) / 2) - (X.b - X.a) / 2 - X.pad), Math.hypot(s - Math.min(X.b - 40, Math.max(X.b - 95, s)), d - 26) - 34, Math.hypot(s - Math.min(X.a + 95, Math.max(X.a + 40, s)), d - 26) - 34), bravo: MX(A0(s - X.q) - 11.5, MX(d - X.qlen - 10, -d)), main: MX(A0(x + 245) - 30, A0(z) - 1651), alpha: MX(A0(x + 85) - 22.3, A0(z) - 1612), link: MX(Math.min(A0(z), Math.min(A0(A0(z) - 800), A0(A0(z) - 1590))) - 12, MX(x + 105, -216 - x)) }; }
export function pave(x, z) { const p = parts(x, z); return Math.min(p.main, p.alpha, p.link, smin(p.rwy, p.alpha, 24), smin(p.rwy, p.bravo, 35), smin(p.main, p.bravo, 35), smin(p.rwy, p.main, 10)); }
const f = v => v.toFixed(5);
export const PAVE = `
float smn(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
vec2 x32(vec2 p){ vec2 q=p-vec2(${f(X.x)},${f(X.z)}); return vec2(dot(q,vec2(${f(X.u[0])},${f(X.u[1])})),dot(q,vec2(${f(X.n[0])},${f(X.n[1])}))); }
/* x: whole pavement of 14-32 and Bravo with fillets, y: runway 14-32 alone, z: older concrete that keeps its own surface */
vec3 pave32(vec2 p,vec2 q){ float rw=min(max(abs(q.y)-${f(X.pave)},abs(q.x-(${f((X.a + X.b) / 2)}))-${f((X.b - X.a) / 2 + X.pad)}),min(length(vec2(q.x-clamp(q.x,${f(X.a + 40)},${f(X.a + 95)}),q.y-26.)),length(vec2(q.x-clamp(q.x,${f(X.b - 95)},${f(X.b - 40)}),q.y-26.)))-34.), bv=max(abs(q.x-${f(X.q)})-11.5,max(q.y-${f(X.qlen + 10)},-q.y)), mn=max(abs(p.x+245.)-30.,abs(p.y)-1651.), al=max(abs(p.x+85.)-22.3,abs(p.y)-1612.);
 float lz=min(abs(p.y),min(abs(abs(p.y)-800.),abs(abs(p.y)-1590.))), lk=max(lz-12.,max(p.x+105.,-216.-p.x)); return vec3(min(min(smn(rw,al,24.),smn(rw,bv,35.)),min(smn(mn,bv,35.),smn(rw,mn,10.))),rw,min(mn,min(lk,al))); }`;
