// The DC-10's cabin over India and Bengal: the big-cabin workshop given Biman's plan, cloth and crew.
import { S0 } from './shape.js'; import { Cabin as Wide } from '../india/wide.js'; import { Room } from './room.js';
export const FLOOR = -.67;
export class Cabin extends Wide {
  constructor() { super({ Room, open: true, wall: 2.0, pax: 185, keep: ['2A', '1A', '14A', '14B', '20A', '20J', '28D'], plan: { y: -.54, x0: -17.3, z0: -2.9, nx: 780, nz: 117, start: [S0 - 6.05, -1.9], max: x => S0 - x < 8 ? 2.42 : 2.75 }, staff: [['Shirin Akhtar', 'hostess', 7.62, -1.02, -.9, '#b98560'], ['Nasrin Chowdhury', 'hostess2', 16.57, 1.35, 2.6, '#9a6a48'], ['Rokeya Sultana', 'hostess', 32.2, -1.3, .2, '#c49270'], ['Farhana Haque', 'hostess2', 40.62, -1.25, .2, '#b07a54'], ['Kamal Hossain', 'steward', 40.7, 1.3, .1, '#a87852']] }); }
}
