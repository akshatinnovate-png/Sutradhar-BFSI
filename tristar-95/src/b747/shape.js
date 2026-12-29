// The 747-200's own outline, taken from the parametric airliner whose lines were read off side-on photographs. s = metres aft of the nose, h = metres above the body axis.
// The cabin works in the TriStar cabin's frame, whose floor is at y = -.67: here that is .87 m under the body axis, which puts the window line where the photographs have it.
import { KINDS, lines } from '../ground/airliner.js'; import { fit } from '../aircraft/hull.js';
export const K = { ...KINDS.b742, id: 'b742' }, L = lines(K), S0 = 31.9, DY = .20; // y (cabin frame) = h + DY; aircraft axes: height over the centre of gravity = y + .13
export const A = (s, y, z) => [S0 - s, y + .13, z], AXIS = DY + .13;
export const half = (s, h) => L.half(s, h), GROUND = AXIS - K.y0;
/** the parametric airliner stands on y = 0 with its main wheels at x = 0: where that is in aircraft axes */
export const OFF = [S0 - K.sm, GROUND, 0];
/** upper deck floor in the cabin frame, and the spiral staircase that leads to it: centre, radii, rise, and how far round it goes */
export const UF = 1.98, FL = -.67, SP = { s: 11.2, z: 1.05, r: .84, hole: .93, turn: Math.PI * 1.5, n: 13 };
export const DOORS = Object.fromEntries([-1, 1].map(q => [q, K.doors.map(d => [d - .535, d + .535])]));
const row = []; for (const [a, b] of K.windows) for (let s = a; s <= b; s += .508) if (K.doors.every(d => Math.abs(d - s) > .695)) row.push(s);
export const UPWIN = []; for (const [a, b] of K.up) for (let s = a; s <= b; s += .508) UPWIN.push(s);
const top = s => L.top(s) + DY, bot = s => L.bot(s) + DY, skinHalf = (s, y) => L.half(s, y - DY);
fit({ A, top, bot, wid: L.wid, skinHalf, WINDOWS: { [-1]: row, 1: row }, DOORS, fus: (s, a) => { const t = top(s), b = bot(s), y = (t + b) / 2 + (t - b) / 2 * Math.cos(a); return [y, skinHalf(s, y) * Math.sign(Math.sin(a))]; } });
export const DOOR = { s: K.doors[0], w: 1.07, h0: -.87, h1: 1.06 }, STAIR = { z0: -3.12, z1: -4.75, z2: -13.4, w: .76 };
