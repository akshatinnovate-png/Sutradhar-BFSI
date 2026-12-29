// The 747's cabin over India: two decks, 300-odd seats.
import { S0, UF, UPWIN, half } from './shape.js'; import { Cabin as Wide } from '../india/wide.js'; import { Room } from './room.js';
export const FLOOR = -.67; void half;
export class Cabin extends Wide {
  constructor() {
    super({ Room, open: true, wall: 2.0, pax: 230, keep: ['1A', '21A', '21B', '32A', '42A', '7A', '83A'], plan: { y: -.54, x0: -25, z0: -3.2, nx: 1120, nz: 128, start: [22.6, -1.9], max: x => S0 - x < 8.3 ? 2.55 : 2.95 }, plan2: { y: UF + .13, x0: 14.4, z0: -2.0, nx: 190, nz: 80, start: [22.6, 0], max: () => 1.62 },
      staff: [['Shalini Deshmukh', 'hostess', 8.62, -1.05, -.9, '#b98560'], ['Rukmini Iyer', 'hostess2', 19.55, 1.35, 2.6, '#9a6a48'], ['Zarine Batliwala', 'hostess', 29.9, -1.3, .2, '#c49270'], ['Vikram Rathore', 'steward', 40.8, 1.3, .1, '#a87852'], ['Nalini Bose', 'hostess2', 54.0, -1.3, .1, '#b07a54'], ['Kabir Anand', 'steward', 9.75, -.3, -1.4, '#a87852', UF]] });
  }
  /** a blind upstairs hangs higher and closer in */
  blindAt(b) { const x = S0 - b.s; return b.y > 1.5 ? [x, b.y + .13, 1.72 * b.sg] : [x, .61, Math.min(3.0, half(b.s, .28) - .2) * b.sg]; }
}
void UPWIN;
