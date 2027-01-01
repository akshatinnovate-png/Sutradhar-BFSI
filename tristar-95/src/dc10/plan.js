// The plan of Biman's DC-10-30 cabin: first class, washrooms and galley at doors 2, two rooms of economy nine abreast with doors 3 between them, galley and washrooms round the tail.
import './shape.js'; import { A, FL } from './shape.js';
import { L1011, midLavs, midWalls, aftWalls, arcLavs } from '../aircraft/cabin.js'; import { LOOKS } from '../cabin/looks.js';
const R = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n, i)), S = s => 26.55 - s, D2 = -2.43, D4 = 2.415, FE = 14.49, ES = 16.93, M0 = 31.06, M1 = 32.94, AE = 40.435, GUN = [11.4, 23.0, 36.6];
const ec = (s0, n, row) => R(n - 1, (_, i) => ({ s: s0 + i * .813, row: row + i, tags: ['AB', 'CDEFG', 'HJ'], cp: [-.5, -.25, 0, .25, .5] }));
export const PLAN = {
  ...L1011, type: 'DC-10', s0: 5.17, s1: 43.4, print: s => s < 15 ? 0 : 2, hull: [5.0, 43.6], sun: [3.0, 20.5, 3.5], data: 'cabindc10.pack.json',
  bake: { DIM: [250, 20, 40], ORG: [S(43.9), -.60, -2.92], EXT: [39.0, 2.62, 5.84], floor: -.54, c: .045, aft: -99 },
  floor: [['vin', 5.1, 8.12, 1.2], ['carF', 8.12, FE, 1.5], ['vin', FE, ES, 1.2], ['carE', ES, M0, 1.2], ['vin', M0, M1, 1.2], ['carE', M1, AE, 1.2], ['vin', AE, 43.6, 1.2]], strips: [8.12, FE, ES, M0, M1, AE], ceil: 43.5,
  vest: [[5.17, 8.12], [FE - .02, ES + .02], [M0 - .02, M1 + .02], [AE - .09, 43.5]], psr: [[8.14, FE - .04], [ES + .04, M0 - .04], [M1 + .04, AE - .09]], runs: [[8.12, FE - .02, 8.115, FE - .018], [ES + .02, M0 - .02, ES + .018, M0 - .018], [M1 + .02, AE - .07, M1 + .018, AE - .068]], mids: [[21.6, 30.6, 30.66], [34.6, 39.9, 39.7]], jseat: 42.3,
  fc: [9.42, 10.77, 12.12, 13.47].map((s, i) => ({ s, row: i + 1, c: [-2.17, 0, 2.17], L: 'ABCDHJ', tags: ['AB', 'CD', 'HJ'], cp: [-.32, .32] })), ec: [...ec(18.07, 16, 11), ...ec(34.06, 8, 27)],
  dividers: C => { const { div } = C; div(8.10, -1.02, 1.02, 'cream', 'mur0'); for (const q of [-1, 1]) { div(8.10, 1.78 * q, 2.86 * q, 'cream', 'mur0'); div(FE, 1.72 * q, 2.92 * q, 'mur0', 'cream'); div(ES, 1.72 * q, 2.92 * q, 'cream', 'mur1'); div(M0, 1.72 * q, 2.92 * q, 'mur1', 'cream'); div(M1, 1.72 * q, 2.92 * q, 'cream', 'mur1'); div(AE + .02, 1.72 * q, 2.66 * q, 'mur1', 'cream'); } div(FE, -.98, .98, 'mur0', 'cream'); div(ES, -1.22, 1.22, 'cream', 'mur1'); div(M0, -1.10, 1.10, 'mur1', 'cream'); div(M1, -1.10, 1.10, 'cream', 'mur1'); },
  screens: [[8.135, .62], [ES + .037, .72], [M1 + .037, .66]], guns: GUN, vents: q => [[9.8, 14.1], [17.3, 30.6], [33.4, 39.9]].some(([a, b]) => q > a && q < b) && GUN.every(g => Math.abs(q - g) > .8),
  curtains: q => [[8.16, 1.03 * q, 1.24 * q, 'curr', 1.77 * q], [FE - .06, 1.70 * q, 1.48 * q, 'curr', 1.0 * q], [ES + .07, 1.70 * q, 1.50 * q, 'cur', 1.24 * q], [M0 - .05, 1.70 * q, 1.50 * q, 'cur', 1.12 * q], [AE - .03, 1.70 * q, 1.50 * q, 'cur', .94 * q]], heads: [8.10, FE, ES, M0, M1, AE + .02],
  lavs: (front, h) => { for (const q of [-1, 1]) front(A(5.90, FL, .46 * q), [-1, 0, 0], .92); midLavs(front, D2); arcLavs(front, h, D4, 2.0); },
  galleys: C => { C.side(5.9, 7.36, .92); const a = midWalls(C, D2), b = aftWalls(C, D4); C.wallAt(6.79, 'cream', -1, -.92, .92); return [[0, 7.355, { D: .5, bar: true }], a, b]; }, carts: [[41.86, -.35, .5], [16.29, 1.30, 0]], stations: [[7.16, 0], [15.71, 1], [40.74, 2]],
  ...LOOKS.bg
};
