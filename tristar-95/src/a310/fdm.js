// The figures of the Airbus A310-300 (2 x CF6-80C2) for the shared jet flight model.
import { jet } from '../india/jet.js';
export const AC = {
  S: 219, b: 43.9, c: 5.83, oew: 80500, mtow: 150000, mlw: 123000, mzfw: 113000, fuelMax: 48000, T0: 222000,
  I: [8.6e6, 2.3e7, 1.5e7], m0: 110000, gh: 4.35, fuel: 15000, pay: 19500, eng: [[-1.93, -8.1], [-1.93, 8.1]],
  flaps: [0, 15, 20, 40], names: ['0 / 0', '15 / 15', '15 / 20', '30 / 40'], vfe: [360, 210, 195, 180], vmo: 360, mmo: .84, vle: 270,
  dCL: [0, .44, .58, .88], dCD: [0, .016, .026, .064], cls: [1.45, 2.35, 2.50, 2.85],
  gear: [{ p: [14, -4.458, 0], k: 8.0e5, c: 1.6e5, n: 1 }, { p: [-1.2, -4.49, -4.8], k: 3.7e6, c: 5.6e5 }, { p: [-1.2, -4.49, 4.8], k: 3.7e6, c: 5.6e5 }],
  touch: [[-15.3, -.05, 0, 'tail'], [-7, 1.2, -21.9, 'wing tip'], [-7, 1.2, 21.9, 'wing tip'], [6, -3.35, -8.1, 'engine pod'], [6, -3.35, 8.1, 'engine pod'], [20, -1, 0, 'nose'], [0, -2.4, 0, 'belly']]
};
export const FDM = jet(AC);
