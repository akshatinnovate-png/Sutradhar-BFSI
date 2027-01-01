// The Airbus A320's own outline, from the parametric airliner whose lines were read off side-on photographs. Same station / height / side frame as the other types:
// s = metres aft of the nose, h = metres above the body axis, z = metres to starboard; A() turns them into aircraft axes (x forward, y up) about the centre of gravity.
import { KINDS, lines } from '../ground/airliner.js';
export const K = { ...KINDS.a320, id: 'a320' }, L = lines(K), S0 = 16.9, Y0 = -.60;
export const A = (s, h, z) => [S0 - s, h - Y0, z];
export const top = L.top, bot = L.bot, wid = L.wid, half = (s, h) => L.half(s, h), GH = 3.35;
/** the parametric airliner stands on y = 0 with its main wheels at x = 0: where that is in aircraft axes */
export const OFF = [S0 - K.sm, -(K.y0 + Y0), 0];
/** point k metres inside the skin on the ring at station s; a = 0 crown, PI keel */
export function ring(s, a, sg = 1, k = .09) { const t = top(s), b = bot(s), w = wid(s), m = (t + b) / 2, q = 1 - k / Math.max(.3, w), v = 1 - k / Math.max(.3, (t - b) / 2), p = L.pow(s), c = Math.cos(a), S = c > 0 && p > 2.001 && a > .001 ? Math.pow(Math.max(0, 1 - Math.pow(c, p)), 1 / p) : Math.sin(a); return A(s, m + (t - m) * c * v, w * S * q * sg); }
export const angOf = (s, h) => { const t = top(s), b = bot(s); return Math.acos(Math.min(1, Math.max(-1, (h - (t + b) / 2) / ((t - b) / 2)))); };
// ---------------------------------------------------------------- the plan: one aisle, 20 seats two and two in front, 125 three and three behind (145, as Indian Airlines had them)
export const FLOOR = -.50, CKF = -.55, PIT = 3.91, WY = K.wy, DX = 15.60;
export const J = { s0: 7.05, p: .965, n: 5, z: [-1.34, -.73, .73, 1.34], L: 'ACDF' };
/** the two rows at the overwing exits stand farther apart */
export const Y = { s0: 12.28, p: .762, n: 21, at: r => 12.28 + r * .762 + (r > 3 ? .13 : 0) + (r > 4 ? .13 : 0), z: [-1.50, -.99, -.48, .48, .99, 1.50], L: 'ABCDEF', r0: 6 };
export const SEC = [[5.95, 28.75]], WINS = [[6.18, 43]], AFT = 28.75, END = 31.1, D2 = K.doors[3];
