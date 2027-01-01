export * from './shape.js'; import { K, FLOOR } from './shape.js';
/** door L1, shared by the outside, the cabin and the feet */
export const DOOR = { s: K.doors[0], w: .86, h0: FLOOR, h1: FLOOR + 1.85 }, STAIR = { z0: -1.86, z1: -3.2, z2: -9.3, w: .62 };
