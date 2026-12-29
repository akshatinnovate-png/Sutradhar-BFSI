// The figures of the Lockheed L-1011-385-3 TriStar 500 (3 x RB211-524B4) for the shared jet flight model. Four flap detents out of the eight, the ones a crew uses.
import { jet } from '../india/jet.js';
export const AC = {
  S: 329, b: 50.09, c: 7.46, oew: 111300, mtow: 231330, mlw: 166920, mzfw: 153300, fuelMax: 96900, T0: 222400,
  I: [2.05e7, 5.0e7, 3.15e7], m0: 180000, gh: 4.80, fuel: 24000, pay: 20000, eng: [[-2.35, -10.4], [2.2, 0, .9], [-2.35, 10.4]], nmax: 9e6, mdd: .872, flareH: 18, nws: 65,
  flaps: [0, 10, 22, 33], names: ['0', '10', '22', '33'], vfe: [365, 240, 210, 180], vmo: 365, mmo: .88, vle: 270,
  dCL: [0, .40, .60, .86], dCD: [0, .015, .032, .070], cls: [1.40, 2.10, 2.35, 2.62],
  gear: [{ p: [17.64, -5.02, 0], k: 1.3e6, c: 2.6e5, n: 1 }, { p: [-1.15, -5.10, -5.49], k: 5.6e6, c: 9.0e5 }, { p: [-1.15, -5.10, 5.49], k: 5.6e6, c: 9.0e5 }],
  touch: [[-17, -.9, 0, 'tail'], [-11, .6, -24.9, 'wing tip'], [-11, .6, 24.9, 'wing tip'], [3.4, -4.0, -10, 'engine pod'], [3.4, -4.0, 10, 'engine pod'], [25, -1.7, 0, 'nose'], [0, -2.9, 0, 'belly']]
};
export const FDM = jet(AC);
