// The body a cabin is built inside. The TriStar's own lines stand here from the start; another wide-body puts its lines in with fit() before its cabin is made.
// One page holds one aircraft, so everything that furnishes a cabin can read these as plain names. s = metres aft of the nose, y = metres above the cabin's own
// reference height, z = metres starboard. The floor is always at -.67 of that reference, so seats, bins, galleys and washrooms stand right in every body.
import * as L from './shape.js';
import { WINDOWS as W0, DOORS as D0 } from './livery.js';
export let A = L.A, fus = L.fus, fusA = L.fusA, wid = L.wid, top = L.top, bot = L.bot, WINDOWS = W0, DOORS = D0;
export const FL = -.67;
/** half width of the outer skin at station s, height y */
export let skinHalf = (s, y) => fus(s, fusA(s, y))[1];
export function fit(o) { ({ A = A, fus = fus, fusA = fusA, wid = wid, top = top, bot = bot, WINDOWS = WINDOWS, DOORS = DOORS, skinHalf = skinHalf } = o); }
/** where a seat stands: seats on another deck carry their own floor height */
export const seatAt = q => A(q.s, q.y ?? FL, q.z);
