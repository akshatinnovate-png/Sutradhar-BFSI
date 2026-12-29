// The figures of the Airbus A300B4-203 (2 x CF6-50C2) for the shared jet flight model.
import { jet } from '../india/jet.js';
export const AC = {
  S: 260, b: 44.84, c: 6.61, oew: 88500, mtow: 165000, mlw: 134000, mzfw: 124000, fuelMax: 48000, T0: 230000,
  I: [1.05e7, 3.3e7, 2.25e7], m0: 126000, gh: 4.35, fuel: 17000, pay: 21000, eng: [[-1.93, -7.95], [-1.93, 7.95]], mdd: .846,
  flaps: [0, 8, 15, 25], names: ['0 / 0', '16 / 8', '16 / 15', '25 / 25'], vfe: [345, 230, 205, 180], vmo: 345, mmo: .82, vle: 270,
  dCL: [0, .42, .56, .82], dCD: [0, .014, .025, .062], cls: [1.42, 2.22, 2.40, 2.68],
  gear: [{ p: [17.3, -4.458, 0], k: 9.0e5, c: 1.8e5, n: 1 }, { p: [-1.3, -4.49, -4.8], k: 4.3e6, c: 6.6e5 }, { p: [-1.3, -4.49, 4.8], k: 4.3e6, c: 6.6e5 }],
  touch: [[-19.7, -.05, 0, 'tail'], [-8, 1.2, -22.3, 'wing tip'], [-8, 1.2, 22.3, 'wing tip'], [6.5, -3.35, -7.95, 'engine pod'], [6.5, -3.35, 7.95, 'engine pod'], [23.3, -1, 0, 'nose'], [0, -2.4, 0, 'belly']]
};
export const FDM = jet(AC);
