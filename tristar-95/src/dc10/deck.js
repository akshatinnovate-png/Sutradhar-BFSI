// The DC-10's flight deck: two pilots and a flight engineer, three of everything, one throttle for the engine in the fin. The room, seats, columns and panels are those of the other three-crew,
// three-engine deck of the day, laid out again with this aircraft's own names, limits and flap settings.
import { Cockpit, TYPE } from '../aircraft/cockpit.js'; import { Deck as Panel } from '../india/panel3.js'; import { S0 } from './shape.js';
const F = [0, 5, 15, 22, 25, 35, 50], PLACARD = [['5', '260'], ['15', '240'], ['22', '230'], ['25', '220'], ['35', '195'], ['50', '180']];
export const TDC10 = { ...TYPE, ne: 3, reg: 'S2-ACO', sel: 'CJ-AM', name: 'DC-10-30', plate: 'McDONNELL DOUGLAS DC-10-30', motor: 'CF6-50C2', egt: 'EGT', n3: 'N2', hyd: ['1', '2', '3'], flaps: F, vfe: PLACARD };
export const EYE = [2.95, .66, .53];
export class Deck extends Panel { constructor() { super(new Cockpit({ res: 1, type: TDC10 }), { air: [S0 - EYE[0], EYE[1] + .13, 0], ne: 3, flap: [0, 2, 3, 5], deg: [0, 15, 22, 35] }); } }
