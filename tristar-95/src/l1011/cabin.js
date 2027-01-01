// The TriStar's cabin over India: the Bombay sim's cabin, leased aircraft and all.
import { Cabin as Wide } from '../india/wide.js'; import { Cabin as Base, L1011 } from '../aircraft/cabin.js'; import { LOOKS } from '../cabin/looks.js'; import { X } from '../india/craft.js';
export const FLOOR = -.67;
export class Cabin extends Wide {
  constructor() { const look = LOOKS[X.look], D = CREW[X.look]; super({ ...(look ? { Room: class extends Base { constructor(o = {}) { super({ ...o, plan: { ...L1011, ...look } }); } } } : {}), open: true, wall: 2.0, pax: 175, keep: ['2A', '1A', '14A', '14B', '20A', '20J', '26D'], plan: { y: -.54, x0: -14.6, z0: -2.9, nx: 730, nz: 117, start: [20.9, -1.9], max: x => 26.95 - x < 8 ? 2.42 : 2.75 }, staff: [['Anjali Menon', 'hostess', 7.62, -1.02, -.9, '#b98560'], ['Meenakshi Rao', 'hostess2', 19.0, 1.35, 2.6, '#9a6a48'], ['Farida Contractor', 'hostess', 38.2, -1.25, .2, '#c49270'], ['Dev Malhotra', 'steward', 38.3, 1.3, .1, '#a87852']].map((a, i) => D ? [D[i], ...a.slice(1)] : a) }); }
}
const CREW = { gf: ['Mariam Al Khalifa', 'Sheila D’Souza', 'Layla Haddad', 'Yousif Fernandes'], ul: ['Nirmala Perera', 'Dilani Fernando', 'Chandrika Silva', 'Ruwan Jayasuriya'] };
