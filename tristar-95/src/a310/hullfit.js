export * from './shape.js'; import { K, FLOOR } from './shape.js';
/** door L1, shared by the outside, the cabin and the feet */
export const DOOR = { s: K.doors[0], w: 1.07, h0: FLOOR, h1: FLOOR + 1.93 }, STAIR = { z0: -2.66, z1: -4.2, z2: -12.1, w: .72 };
