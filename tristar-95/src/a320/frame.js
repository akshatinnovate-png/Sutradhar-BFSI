// The flight deck is laid out in the same frame of numbers as the A300's (eye 1.40 up, 3.02 back), so that the fittings the types share fit without another set of dimensions.
// These are the A320's lines moved into that frame: s' = s + .61, h' = h + .68. What comes out of A() and ring() is ordinary aircraft axes.
import * as S from './shape.js'; export const DS = .61, DH = .68;
export const A = (s, h, z) => S.A(s - DS, h - DH, z), top = s => S.top(s - DS) + DH, bot = s => S.bot(s - DS) + DH, wid = s => S.wid(s - DS), half = (s, h) => S.half(s - DS, h - DH), ring = (s, a, sg = 1, k = .09) => S.ring(s - DS, a, sg, k), angOf = (s, h) => S.angOf(s - DS, h - DH);
export const CKF = S.CKF + DH, FLOOR = S.FLOOR + DH, PIT = S.PIT + DS;
