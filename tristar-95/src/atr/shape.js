// ATR 42-320: outlines read off side-on photographs of VT-ABC and a sister ship, checked against the published size
// (length 22.67 m, span 24.57 m, height 7.586 m, wheelbase 8.78 m, track 4.10 m, propeller 3.96 m).
// Stations: s = metres aft of the nose, h = metres above the body axis, z = metres to starboard.
import { spline, line } from '../aircraft/mesh.js';
export const S0 = 10.02, Y0 = .22; // CG station, CG height above the body axis
export const A = (s, h, z) => [S0 - s, h - Y0, z];
export const DIM = { len: 22.67, span: 24.57, ground: -2.13, sn: 1.77, sm: 10.55, zm: 2.05, ze: 4.05, sp: 6.72, he: 1.17, prop: 1.98 };
const S = P => spline(P.map(p => p[0]), P.map(p => p[1])), L = P => line(P.map(p => p[0]), P.map(p => p[1]));
export const top = S([[0, -.56], [.03, -.44], [.10, -.32], [.25, -.17], [.5, .02], [.85, .22], [1.2, .375], [1.29, .42], [1.6, .72], [1.86, .955], [2.05, 1.065], [2.35, 1.16], [2.9, 1.245], [3.6, 1.30], [4.6, 1.325], [15.5, 1.325], [17.5, 1.315], [19.5, 1.25], [21, 1.16], [22.3, 1.07], [22.55, 1.02], [22.67, .86]]);
export const bot = S([[0, -.60], [.03, -.70], [.10, -.80], [.25, -.92], [.5, -1.02], [.9, -1.12], [1.4, -1.21], [2.2, -1.28], [3.2, -1.315], [4.6, -1.325], [12.2, -1.325], [13.2, -1.27], [14.7, -1.10], [16.3, -.82], [17.8, -.45], [19.3, -.10], [20.8, .25], [22.2, .55], [22.55, .64], [22.67, .78]]);
export const wid = S([[0, .01], [.03, .14], [.10, .27], [.25, .44], [.5, .62], [.9, .85], [1.3, 1.02], [1.8, 1.18], [2.4, 1.31], [3.2, 1.40], [4.4, 1.4325], [13.2, 1.4325], [14.8, 1.33], [16.5, 1.10], [18.2, .81], [20, .51], [21.6, .29], [22.5, .19], [22.67, .05]]);
export const mid = s => (top(s) + bot(s)) / 2 - .10 * Math.min(1, wid(s) / 1.4325) * (s < 4 ? s / 4 : 1);
/** skin point at station s; a = 0 crown, PI keel */
export function fus(s, a) { const t = top(s), b = bot(s), w = wid(s), m = mid(s), c = Math.cos(a), n = Math.sin(a), e = c < 0 ? 2.35 : 2.0, k = Math.pow(Math.pow(Math.abs(c), e) + Math.pow(Math.abs(n), e), -1 / e); return [s, m + (c > 0 ? t - m : m - b) * c * k, w * n * k]; }
/** ring angle of the skin at height h (one side) */
export function angOf(s, h, z = null) { const t = top(s), b = bot(s), m = mid(s); if (z !== null) return Math.atan2(z / wid(s), (h - m) / (h > m ? t - m : m - b)); let lo = 0, hi = Math.PI; for (let i = 0; i < 22; i++) { const q = (lo + hi) / 2; fus(s, q)[1] > h ? lo = q : hi = q; } return (lo + hi) / 2; }
export const half = (s, h) => h >= top(s) || h <= bot(s) ? 0 : fus(s, angOf(s, h))[2];
// ---------------------------------------------------------------- wing: constant centre section to z 4.95, tapered outer panels with 2.5 deg dihedral
export const W = { tip: 12.285, k: 4.95, le: L([[0, 9.30], [4.95, 9.30], [12.285, 9.76]]), te: L([[0, 11.87], [4.95, 11.87], [12.285, 11.17]]), y: z => 1.54 + Math.max(0, z - 4.95) * .0437, th: L([[0, .18], [4.95, .18], [12.285, .13]]), inc: L([[0, 2], [4.95, 2], [12.285, 0]]) };
export const chord = z => W.te(z) - W.le(z);
const yt = (x, t) => 5 * t * (.2969 * Math.sqrt(Math.max(0, x)) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1036 * x ** 4), cam = x => .022 * (1 - (2 * x - 1) ** 2) * (1 + .4 * (.5 - x)) ;
export const foil = (x, t, up) => cam(x) + (up ? 1 : -1) * yt(x, t);
export function wp(z, x, v, sg = 1, y = 0) { const c = chord(z), i = W.inc(z) * Math.PI / 180, dx = (x - .3) * c, dy = v * c; return A(W.le(z) + .3 * c + dx * Math.cos(i) + dy * Math.sin(i), W.y(z) + y - dx * Math.sin(i) + dy * Math.cos(i), z * sg); }
export const FL = { x: .70, a: [1.42, 3.42], b: [4.70, 8.72], ail: [8.80, 12.08], ax: .72 };
// ---------------------------------------------------------------- fin with its long dorsal fillet, and the high tailplane
export const finLE = S([[1.18, 13.6], [1.34, 14.05], [1.48, 14.9], [1.70, 15.75], [1.95, 16.62], [2.30, 17.5], [2.86, 18.3], [3.5, 19.1], [4.13, 19.62], [5.0, 20.10], [5.24, 20.24], [5.42, 20.46], [5.50, 20.8]]);
export const finTE = L([[1.0, 21.30], [1.18, 21.36], [5.5, 22.60]]);
export const hinge = L([[1.0, 19.97], [1.25, 20.04], [4.72, 21.30], [5.5, 21.58]]);
export const finT = S([[1.18, .20], [1.6, .30], [2.4, .36], [3.5, .33], [5.5, .20]]); // thickness, metres
export const HT = { y: 4.93, tip: 3.655, le: L([[0, 20.28], [.35, 20.28], [3.655, 20.86]]), te: L([[0, 22.24], [.35, 22.24], [3.655, 22.12]]), hx: .68, th: .12 };
export const NAC = { top: S([[6.86, 1.55], [7.2, 1.63], [7.8, 1.70], [8.6, 1.735], [9.3, 1.74], [10.2, 1.72], [11.6, 1.58], [12.0, 1.45]]), bot: S([[6.86, .60], [7.05, .50], [7.4, .47], [8.2, .50], [9.2, .62], [10.2, .83], [11.2, 1.12], [12.0, 1.36]]), wid: S([[6.86, .40], [7.1, .46], [7.6, .52], [8.6, .55], [9.8, .53], [11, .40], [12.0, .05]]) };
export const SP = { s0: 7.50, s1: 13.05, w: S([[7.5, .02], [7.62, .28], [8.0, .52], [8.7, .74], [9.6, .86], [11, .86], [12, .62], [12.7, .30], [13.05, .02]]), t: S([[7.5, -.86], [7.8, -.52], [8.4, -.30], [9.4, -.18], [10.8, -.18], [12, -.36], [13.05, -.90]]), b: S([[7.5, -.96], [7.8, -1.20], [8.4, -1.38], [9.4, -1.50], [10.9, -1.50], [12, -1.40], [13.05, -1.10]]) };
// openings: station range, height range, corner radius
export const WIN = { p: .533, n: 16, s: 6.40, h: .35, w: .245, t: .355, extra: [5.37] };
export const DOOR = { pax: [14.96, 15.72, -.70, 1.12], serv: [15.18, 15.80, -.44, .80], exit: [5.64, 6.12, -.27, .66], cargo: [3.86, 5.16, -.72, .84] };
export const winS = sg => { const o = Array.from({ length: WIN.n }, (_, i) => WIN.s + i * WIN.p); if (sg > 0) o.push(5.37); return o; };
/** flight-deck glazing, corner points [s, h, z|null]; null = on the skin outline */
export const PANE = [[[1.30, 0, .035], [1.80, 0, .035], [1.905, .80, null], [1.715, .375, null]], [[1.775, .37, null], [1.96, .79, null], [2.225, .80, null], [2.225, .365, null]], [[2.305, .80, null], [2.57, .765, null], [2.72, .40, null], [2.305, .365, null]]].map(P => P.map(([s, h, z]) => { if (z !== null) { const a = .035; return [s, top(s) - .002, a]; } return [s, h, half(s, h)]; }));
