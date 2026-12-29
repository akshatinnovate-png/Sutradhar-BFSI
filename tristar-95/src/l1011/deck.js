// The TriStar's flight deck over India: the same cockpit as in the Bombay sim.
import { Cockpit } from '../aircraft/cockpit.js'; import { Deck as Panel } from '../india/panel3.js';
export const EYE = [2.95, .66, .53]; // station, height over the body axis, metres to the side
export class Deck extends Panel { constructor() { super(new Cockpit({ res: 1 }), { air: [24, .79, 0], ne: 3, flap: [0, 2, 5, 7], deg: [0, 10, 22, 33] }); } }
