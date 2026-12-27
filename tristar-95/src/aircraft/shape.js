// Lockheed L-1011-385-3 (TriStar 500) outer lines. s = metres aft of the nose tip, y = metres above the fuselage axis, z = metres starboard.
// Stations were measured off scaled side-view photographs and checked against published dimensions: see docs/AIRCRAFT.md.
import { spline, line } from './mesh.js';
export const S0 = 26.95, Y0 = .13;               // CG station and axis height above CG: the flight model's origin
export const A = (s, y, z) => [S0 - s, y + Y0, z];
export const DIM = { len: 50.05, span: 50.09, height: 16.87, tail: 21.82, fus: 5.97, track: 10.98, base: 18.79, ground: -5.18, ng: 9.31, mg: 28.10, zmg: 5.49, eng: 10.0 };
export const top = spline([.2, .235, .33, .52, .80, 1.05, 1.48, 1.78, 2.07, 2.77, 3.3, 4.15, 5.4, 6.5, 7.5, 9, 10.5, 33, 37, 41, 44, 46.7], [-.87, -.70, -.49, -.27, -.05, .08, .29, .46, .92, 1.46, 1.75, 2.13, 2.48, 2.68, 2.81, 2.93, 2.985, 2.985, 2.95, 2.8, 2.58, 2.36]);
export const bot = spline([.2, .235, .33, .52, .88, 1.5, 2.77, 3.8, 4.9, 5.9, 7, 8, 9.1, 10.5, 31.5, 34.3, 36.8, 39, 40.3, 41.3, 42.1, 43.4, 44.5, 45.6, 46.7], [-.88, -1.04, -1.20, -1.37, -1.56, -1.76, -2.04, -2.23, -2.42, -2.59, -2.73, -2.84, -2.93, -2.985, -2.985, -2.78, -2.52, -2.2, -1.96, -1.7, -1.46, -1.02, -.62, -.16, .4]);
export const wid = spline([.2, .235, .33, .52, .88, 1.48, 2.1, 2.77, 3.8, 4.9, 5.9, 7, 8, 9.5, 10.8, 33, 36, 38.5, 41, 43, 44.8, 46.7], [.01, .19, .39, .60, .87, 1.19, 1.5, 1.77, 2.14, 2.44, 2.64, 2.8, 2.9, 2.97, 2.985, 2.985, 2.93, 2.72, 2.28, 1.8, 1.35, .99]);
/** fuselage section point, a = 0 crown .. PI keel */
export function fus(s, a) { const t = top(s), b = bot(s), w = wid(s), ym = (t + b) / 2 - (s < 5 ? .10 * (1 - s / 5) * (t - b) / 2 : 0), c = Math.cos(a), h = c > 0 ? t - ym : ym - b; const e = s < 6 ? 1 + .04 * Math.sin(Math.min(1, s / 3) * Math.PI) : 1; return [ym + h * Math.sign(c) * Math.abs(c) ** e, w * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** (s < 4 ? .96 : 1)]; }
/** inverse of fus: section angle whose height is y */
export function fusA(s, y) { const t = top(s), b = bot(s), ym = (t + b) / 2 - (s < 5 ? .10 * (1 - s / 5) * (t - b) / 2 : 0), e = s < 6 ? 1 + .04 * Math.sin(Math.min(1, s / 3) * Math.PI) : 1, q = (y - ym) / (y > ym ? t - ym : ym - b); return Math.acos(Math.sign(q) * Math.min(1, Math.abs(q)) ** (1 / e)); }
// wing planform -------------------------------------------------------------
export const W = { z0: 2.0, kink: 9.5, tip: 25.045, le: z => 19.8 + (z - 2.9) * .765, te: line([0, 2.9, 9.5, 25.045], [28.75, 29.8, 31.95, 39.55]), ref: line([0, 2.9, 9.5, 25.045], [-1.52, -1.50, -.66, .86]), thick: line([0, 2.9, 9.5, 25.045], [.128, .125, .108, .088]), inc: line([0, 2.9, 9.5, 25.045], [3.6, 3.4, 1.7, -1.2]) };
export const chord = z => W.te(z) - W.le(z);
const yt = (x, t) => 5 * t * (.2969 * Math.sqrt(Math.max(0, x)) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1030 * x ** 4);
const camb = x => .016 * (x < .45 ? (2 * .45 * x - x * x) / .2025 : (1 - .9 + .9 * x - x * x) / .3025) + .010 * Math.sin(Math.PI * Math.min(1, Math.max(0, (x - .55) / .45))) ;
export const foil = (z, x, up) => camb(x) + (up ? 1 : -1) * yt(x, W.thick(z)) * (up ? .94 : 1.06);
/** wing point at span z, chord fraction x, thickness coordinate v (fractions of chord above chord line) */
export function wp(z, x, v, sg = 1) { const c = chord(z), i = W.inc(z) * Math.PI / 180, dx = (x - .3) * c, dy = v * c; return A(W.le(z) + .3 * c + dx * Math.cos(i) + dy * Math.sin(i), W.ref(z) - dx * Math.sin(i) + dy * Math.cos(i), z * sg); }
export const wskin = (z, x, up, sg = 1, off = 0) => wp(z, x, foil(z, x, up) + (up ? 1 : -1) * off / chord(z), sg);
// fin, tailplane --------------------------------------------------------------
export const finLE = spline([2, 5.4, 6.04, 6.13, 6.29, 6.46, 6.78, 7.3, 8.9, 10.6, 11.45, 11.62], [41.5, 40.4, 40.7, 41.25, 42.22, 42.76, 43.20, 43.67, 45.10, 46.60, 47.36, 47.60]);
export const finTE = line([2, 3.85, 7.5, 11.3, 11.62], [48.0, 48.20, 48.98, 49.93, 49.60]);
export const finH = spline([2, 6, 7.3, 11.62], [.52, .50, .44, .15]);
export const HT = { y: z => .30 + Math.max(0, z - 1.2) * .055, le: z => 38.98 + z * .757, te: z => 46.95 + z * .302, tip: 10.91, piv: 44.0 };
export const nacT = (x, t) => 5 * t * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1036 * x ** 4) / .5; // unit half thickness ~1 at t=.5
// number-two intake -------------------------------------------------------------
export const D2 = { y: 4.69, r: 1.36, lip: 35.22 };
export const ductTop = spline([35.6, 37, 41, 45, 46.7], [6.01, 6.03, 6.03, 5.7, 5.2]);
export const ductW = spline([35.6, 36.8, 39, 41, 42.5, 44, 45.5, 46.7], [1.36, 1.41, 1.33, 1.13, .92, .72, .56, .5]);
export const ductWaist = spline([35.6, 37, 39, 41, 43, 45, 46.7], [.52, .66, .82, .84, .74, .6, .5]);
