// The 747's cabin over India: two decks, 300-odd seats.
import { S0, UF, SP, half } from './shape.js'; import { Cabin as Wide } from '../india/wide.js'; import { Room } from './room.js';
export const FLOOR = -.67;
export class Cabin extends Wide {
  constructor() {
    super({ Room, open: true, wall: 2.0, pax: 230, keep: ['1A', '21A', '21B', '32A', '42A', '7A', '83A'], plan: { y: -.54, x0: -25, z0: -3.2, nx: 1120, nz: 128, start: [22.6, -1.9], max: x => S0 - x < 8.3 ? 2.55 : 2.95 }, plan2: { y: UF + .13, x0: 14.4, z0: -2.0, nx: 190, nz: 80, start: [22.6, 0], max: () => 1.62 },
      staff: [['Shalini Deshmukh', 'hostess', 8.62, -1.05, -.9, '#b98560'], ['Rukmini Iyer', 'hostess2', 19.55, 1.35, 2.6, '#9a6a48'], ['Zarine Batliwala', 'hostess', 29.9, -1.3, .2, '#c49270'], ['Vikram Rathore', 'steward', 40.8, 1.3, .1, '#a87852'], ['Nalini Bose', 'hostess2', 54.0, -1.3, .1, '#b07a54'], ['Kabir Anand', 'steward', 9.75, -.3, -1.4, '#a87852', UF]] });
  }
  /** the staircase, climbed in one go for whoever would rather not steer round it */
  things(w) {
    const L = super.things(w), xs = S0 - SP.s, F = FLOOR + .13, U = UF + .13, go = (name, p, d) => ({ id: 'do', k: 'stair', p, r: .34, far: 1.9, name, f: () => { this.climb = { w, d, t: d > 0 ? 0 : 1 }; w.c.snd.click(); }, on: () => !w.low && !this.climb }); L.push(go('Climb the spiral stair', [xs + .62, F + .75, SP.z + .1], 1), go('Go down the spiral stair', [xs - .1, U + .55, SP.z - .55], -1)); return L;
  }
  tick(dt, cam) {
    super.tick(dt, cam); const c = this.climb; if (!c) return; if (c.w.c.view() !== 'walk') { this.climb = null; return; } c.t += c.d * dt / 6.5; const end = c.t < 0 || c.t > 1, t = Math.min(1, Math.max(0, c.t)), a = t * SP.turn, f = c.w.foot, xs = S0 - SP.s, y = FLOOR + .13 + (UF - FLOOR) * t;
    f.p = end ? c.d > 0 ? [xs - .05, UF + .13, SP.z - SP.hole - .22] : [xs + SP.hole + .15, FLOOR + .13, SP.z - .1] : [xs + .50 * Math.cos(a), y, SP.z + .50 * Math.sin(a)]; const h = a + c.d * .35; f.yaw = end ? c.d > 0 ? Math.PI : 0 : Math.atan2(Math.cos(h) * c.d, -Math.sin(h) * c.d); f.pit = end ? -.08 : c.d > 0 ? .06 : -.30; if (end) this.climb = null;
  }
  /** a blind upstairs hangs higher and closer in */
  blindAt(b) { const x = S0 - b.s; return b.y > 1.5 ? [x, b.y + .13, 1.72 * b.sg] : [x, .61, Math.min(3.0, half(b.s, .28) - .2) * b.sg]; }
}
