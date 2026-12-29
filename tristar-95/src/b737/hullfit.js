export * from './shape.js'; import { K, FLOOR } from './shape.js';
/** door L1, shared by the outside, the inside and the feet */
export const DOOR = { s: K.doors[0], w: .86, h0: FLOOR, h1: FLOOR + 1.83 }, STAIR = { z0: -1.74, z1: -2.95, z2: -7.5, w: .52 };
