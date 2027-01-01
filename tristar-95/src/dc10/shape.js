// The DC-10-30's outline, taken from the parametric airliner. s = metres aft of the nose, h = metres above the body axis. The cabin works in the TriStar cabin's frame (floor at y = -.67),
// and the two bodies are within three centimetres of each other, so the window line falls where that lining expects it.
import { KINDS, lines } from '../ground/airliner.js'; import { fit } from '../aircraft/hull.js';
export const K = { ...KINDS.dc10, id: 'dc10' }, L = lines(K), S0 = 26.55, AXIS = .13, FL = -.67;
export const A = (s, y, z) => [S0 - s, y + .13, z];
export const half = (s, h) => L.half(s, h), GROUND = AXIS - K.y0;
/** the parametric airliner stands on y = 0 with its main wheels at x = 0: where that is in aircraft axes */
export const OFF = [S0 - K.sm, GROUND, 0];
export const DOORS = Object.fromEntries([-1, 1].map(q => [q, K.doors.map(d => [d - .535, d + .535])]));
const row = []; for (const [a, b] of K.windows) for (let s = a; s <= b; s += .508) if (K.doors.every(d => Math.abs(d - s) > .695)) row.push(s);
fit({ A, top: L.top, bot: L.bot, wid: L.wid, skinHalf: half, WINDOWS: { [-1]: row, 1: row }, DOORS, fus: (s, a) => { const t = L.top(s), b = L.bot(s), y = (t + b) / 2 + (t - b) / 2 * Math.cos(a); return [y, half(s, y) * Math.sign(Math.sin(a))]; } });
export const DOOR = { s: K.doors[0], w: 1.07, h0: -.67, h1: 1.26 }, STAIR = { z0: -2.72, z1: -4.3, z2: -12.9, w: .74 };
