// The Boeing 737-200's own outline, from the parametric airliner whose lines were read off side-on photographs. Same station / height / side frame as the other types:
// s = metres aft of the nose, h = metres above the body axis, z = metres to starboard; A() turns them into aircraft axes (x forward, y up) about the centre of gravity.
import { KINDS, lines } from '../ground/airliner.js';
export const K = { ...KINDS.b732f, id: 'b732f' }, L = lines(K), S0 = 15.0, Y0 = -.55;
export const A = (s, h, z) => [S0 - s, h - Y0, z];
export const top = L.top, bot = L.bot, wid = L.wid, half = (s, h) => L.half(s, h), GH = 2.70;
/** the parametric airliner stands on y = 0 with its main wheels at x = 0: where that is in aircraft axes */
export const OFF = [S0 - K.sm, -(K.y0 + Y0), 0];
/** point k metres inside the skin on the ring at station s; a = 0 crown, PI keel */
export function ring(s, a, sg = 1, k = .09) { const t = top(s), b = bot(s), w = wid(s), m = (t + b) / 2, q = 1 - k / Math.max(.3, w), v = 1 - k / Math.max(.3, (t - b) / 2), p = L.pow(s), c = Math.cos(a), S = c > 0 && p > 2.001 && a > .001 ? Math.pow(Math.max(0, 1 - Math.pow(c, p)), 1 / p) : Math.sin(a); return A(s, m + (t - m) * c * v, w * S * q * sg); }
export const angOf = (s, h) => { const t = top(s), b = bot(s); return Math.acos(Math.min(1, Math.max(-1, (h - (t + b) / 2) / ((t - b) / 2)))); };
// ---------------------------------------------------------------- the plan: cabin floor, flight-deck floor, flight-deck wall, net, cargo door, positions, rear wall
export const FLOOR = -.54, CKF = -.615, PIT = 4.05, NET = 5.92, CD = { s0: K.cargo[0], s1: K.cargo[1], h: 2.18 }, AFT = 22.45;
/** seven places for 88-inch pallets; the loads stand to starboard and leave a way through along the port side */
export const POS = Array.from({ length: 7 }, (_, i) => 7.25 + i * 2.27), WAY = -1.34;
