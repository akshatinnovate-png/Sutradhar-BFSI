// The figures of the McDonnell Douglas DC-10-30 (3 x CF6-50C2) for the shared jet flight model. Number 2 sits in the fin, well above the middle of the aircraft: its thrust pushes the nose down.
import { jet } from '../india/jet.js';
export const AC = {
  S: 367.7, b: 50.39, c: 7.50, oew: 121200, mtow: 259450, mlw: 182800, mzfw: 166900, fuelMax: 111400, T0: 233500,
  I: [2.25e7, 5.5e7, 3.5e7], m0: 195000, gh: 5.27, fuel: 27000, pay: 21000, eng: [[-2.79, -8.07], [4.75, 0, .9], [-2.79, 8.07]], nmax: 1.05e7, mdd: .876, flareH: 18, nws: 65,
  flaps: [0, 15, 22, 35], names: ['0', '15', '22', '35'], vfe: [375, 240, 230, 195], vmo: 375, mmo: .88, vle: 270,
  dCL: [0, .42, .58, .84], dCD: [0, .016, .030, .066], cls: [1.40, 2.10, 2.32, 2.60],
  gear: [{ p: [20.45, -5.32, 0], k: 1.4e6, c: 2.8e5, n: 1 }, { p: [-1.6, -5.40, -5.335], k: 6.2e6, c: 1.0e6 }, { p: [-1.6, -5.40, 5.335], k: 6.2e6, c: 1.0e6 }],
  touch: [[-17, -.95, 0, 'tail'], [-10.8, 1.0, -25.1, 'wing tip'], [-10.8, 1.0, 25.1, 'wing tip'], [5.6, -4.25, -8.07, 'engine pod'], [5.6, -4.25, 8.07, 'engine pod'], [25, -1.9, 0, 'nose'], [0, -2.9, 0, 'belly']]
};
export const FDM = jet(AC);
