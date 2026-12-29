// The 747-200's flight deck: two pilots and a flight engineer, four of everything. The room, seats, columns and panels are those of the TriStar's three-crew deck, laid out again for
// four engines: four throttles, four engine columns, four fire handles, seven tanks on the engineer's fuel panel.
import { Cockpit, TYPE } from '../aircraft/cockpit.js'; import { Deck as Panel } from '../india/panel3.js'; import { S0, UF } from './shape.js';
const F = [0, 1, 5, 10, 20, 25, 30], PLACARD = [['1', '275'], ['5', '250'], ['10', '238'], ['20', '225'], ['25', '205'], ['30', '180']];
export const T747 = { ...TYPE, ne: 4, pitch: .032, reg: 'VT-EFU', sel: 'BF-HL', name: 'B747-237B', plate: 'BOEING 747-237B', motor: 'JT9D-7J', egt: 'EGT', n3: 'N2', hyd: ['1', '2', '3', '4'], flaps: F, vfe: PLACARD };
export const EYE = [6.15, UF + .13 + 1.26, .53];
export class Deck extends Panel { constructor() { super(new Cockpit({ res: 1, type: T747 }), { air: [S0 - EYE[0], EYE[1], 0], ne: 4, flap: [0, 3, 4, 6], deg: [0, 10, 20, 30] }); } }
