// The A300B4's own outline, taken from the parametric airliner whose lines were read off side-on photographs. Same station / height / side frame as the ATR:
// s = metres aft of the nose, h = metres above the body axis, z = metres to starboard; A() turns them into aircraft axes (x forward, y up) about the centre of gravity.
import { KINDS, lines } from '../ground/airliner.js';
export const K = { ...KINDS.a300, id: 'a300' }, L = lines(K), S0 = 24.0, Y0 = -.67;
export const A = (s, h, z) => [S0 - s, h - Y0, z];
export const top = L.top, bot = L.bot, wid = L.wid, half = (s, h) => L.half(s, h), GROUND = -4.35;
/** the parametric airliner stands on y = 0 with its main wheels at x = 0: where that is in aircraft axes */
export const OFF = [S0 - K.sm, -(K.y0 + Y0), 0];
/** point k metres inside the skin on the ring at station s; a = 0 crown, PI keel */
export function ring(s, a, sg = 1, k = .09) { const t = top(s), b = bot(s), w = wid(s), m = (t + b) / 2, q = 1 - k / Math.max(.3, w), v = 1 - k / Math.max(.3, (t - b) / 2), p = L.pow(s), c = Math.cos(a), S = c > 0 && p > 2.001 && a > .001 ? Math.pow(Math.max(0, 1 - Math.pow(c, p)), 1 / p) : Math.sin(a); return A(s, m + (t - m) * c * v, w * S * q * sg); }
export const angOf = (s, h) => { const t = top(s), b = bot(s); return Math.acos(Math.min(1, Math.max(-1, (h - (t + b) / 2) / ((t - b) / 2)))); };
// ---------------------------------------------------------------- the cabin's plan
export const FLOOR = -.18, CKF = .125, PIT = 4.96, WY = K.wy;
export const J = { s0: 7.62, p: 1.02, n: 4, z: [-2.17, -1.50, -.335, .335, 1.50, 2.17], L: 'ACDFHK', ai: .92 };
/** economy stands in two blocks with the passage to the emergency exits between them; at(r) is the station of row r */
export const Y = { s0: 14.30, p: .806, n: 28, brk: 19, gap: 1.38, at: r => 14.30 + r * .806 + (r > 18 ? 1.38 : 0), z: [-2.30, -1.785, -.785, -.262, .262, .785, 1.785, 2.30], L: 'ABDEFGHK', ai: 1.285, r0: 5 };
/** low bins and lit ceiling run in two lengths, with the cross-aisle at the second pair of doors between them; window runs [first, how many]; the cabin's rear wall; the end of the tail */
export const SEC = [[6.70, 11.62], [13.62, 38.75]], WINS = [[7.0, 10], [14.0, 52]], AFT = 38.75, END = 42.15, D2 = K.doors[1], DX = 30.256, D4 = K.doors[3];
