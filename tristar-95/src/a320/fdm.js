// The figures of the Airbus A320-231 (2 x V2500-A1, 25,000 lb each) for the shared jet flight model, and its flight-control laws: see india/fbw.js.
import { jet } from '../india/jet.js'; import { fbw } from '../india/fbw.js';
export const AC = {
  S: 122.6, b: 33.91, c: 4.19, oew: 41500, mtow: 73500, mlw: 64500, mzfw: 60500, fuelMax: 19100, T0: 111000,
  I: [1.28e6, 3.35e6, 2.25e6], m0: 62000, gh: 3.35, fuel: 8500, pay: 13500, eng: [[-1.68, -5.75], [-1.68, 5.75]], mdd: .825, flareH: 15,
  flaps: [0, 10, 15, 20, 35], names: ['0', '1', '2', '3', 'FULL'], vfe: [350, 215, 200, 185, 177], vmo: 350, mmo: .82, vle: 280,
  dCL: [0, .38, .56, .70, 1.02], dCD: [0, .013, .022, .034, .066], cls: [1.42, 2.15, 2.42, 2.58, 2.80], nws: 75,
  gear: [{ p: [11.83, -3.45, 0], k: 3.9e5, c: 7.0e4, n: 1 }, { p: [-.81, -3.48, -3.8], k: 1.9e6, c: 2.9e5 }, { p: [-.81, -3.48, 3.8], k: 1.9e6, c: 2.9e5 }],
  touch: [[-13.5, -.12, 0, 'tail'], [-4.2, .55, -16.9, 'wing tip'], [-4.2, .55, 16.9, 'wing tip'], [4.6, -2.62, -5.75, 'engine pod'], [4.6, -2.62, 5.75, 'engine pod'], [16.4, -.7, 0, 'nose'], [0, -1.75, 0, 'belly']]
};
export const FDM = fbw(jet(AC), AC);
