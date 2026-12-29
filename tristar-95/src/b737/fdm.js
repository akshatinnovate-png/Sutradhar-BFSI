// The figures of the Boeing 737-200 freighter (2 x JT8D-15) for the shared jet flight model.
import { jet } from '../india/jet.js';
export const AC = {
  S: 91.1, b: 28.35, c: 3.41, oew: 27600, mtow: 52390, mlw: 46720, mzfw: 43090, fuelMax: 15600, T0: 69000,
  I: [5.1e5, 1.67e6, 1.19e6], m0: 45000, gh: 2.70, fuel: 8000, pay: 12600, eng: [[-1.05, -4.83], [-1.05, 4.83]], mdd: .80, flareH: 18, flareG: 2.2,
  flaps: [0, 5, 15, 30], names: ['0', '5', '15', '30'], vfe: [340, 225, 195, 180], vmo: 340, mmo: .82, vle: 270,
  dCL: [0, .42, .68, 1.18], dCD: [0, .016, .032, .072], cls: [1.38, 2.05, 2.38, 2.94],
  gear: [{ p: [11.0, -2.80, 0], k: 3.1e5, c: 5.4e4, n: 1 }, { p: [-.95, -2.83, -2.62], k: 1.42e6, c: 2.1e5 }, { p: [-.95, -2.83, 2.62], k: 1.42e6, c: 2.1e5 }],
  touch: [[-9.0, -.17, 0, 'tail'], [-2.6, .55, -14.1, 'wing tip'], [-2.6, .55, 14.1, 'wing tip'], [5.0, -1.95, -4.83, 'engine pod'], [5.0, -1.95, 4.83, 'engine pod'], [14.8, -.1, 0, 'nose'], [0, -1.45, 0, 'belly']]
};
export const FDM = jet(AC);
