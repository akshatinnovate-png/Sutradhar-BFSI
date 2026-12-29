// The figures of the Boeing 747-237B (4 x JT9D-7J) for the shared jet flight model.
import { jet } from '../india/jet.js';
export const AC = {
  S: 511, b: 59.64, c: 8.32, oew: 171000, mtow: 371900, mlw: 265350, mzfw: 238800, fuelMax: 159000, T0: 222000,
  I: [3.4e7, 9.7e7, 6.6e7], m0: 260000, gh: 5.39, fuel: 45000, pay: 34000, eng: [[-1.5, -21.1], [-2.3, -11.75], [-2.3, 11.75], [-1.5, 21.1]], nmax: 14e6, mdd: .902, cd0: .0168, flareH: 21, nws: 65,
  flaps: [0, 10, 20, 30], names: ['0', '10', '20', '30'], vfe: [375, 238, 225, 180], vmo: 375, mmo: .92, vle: 270,
  dCL: [0, .44, .64, .92], dCD: [0, .016, .030, .072], cls: [1.40, 2.10, 2.32, 2.58],
  gear: [{ p: [24.2, -5.474, 0], k: 1.9e6, c: 4.2e5, n: 1 }, { p: [-1.3, -5.524, -3.71], k: 8.6e6, c: 1.5e6 }, { p: [-1.3, -5.524, 3.71], k: 8.6e6, c: 1.5e6 }],
  touch: [[-24, -.6, 0, 'tail'], [-13, 1.6, -29.6, 'wing tip'], [-13, 1.6, 29.6, 'wing tip'], [1.5, -3.6, -20.9, 'engine pod'], [1.5, -3.6, 20.9, 'engine pod'], [30, -1.7, 0, 'nose'], [0, -3.2, 0, 'belly']]
};
export const FDM = jet(AC);
