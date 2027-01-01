// The DC-10-30 from outside: painted body and wings from the parametric airliner, everything that moves cut free of it (india/airframe.js). Four legs: nose, two under the wings, one on the centre line.
import { Airframe as Base } from '../india/airframe.js'; import { K, half, L, OFF, DOOR, STAIR } from './shape.js';
export { DOOR, STAIR };
export class Airframe extends Base { constructor(o) { super(o, { K, half, top: L.top, OFF, FLOOR: -.67, DOOR, STAIR, kind: 'dc10', liv: 'bg', fmax: 35, legz: K.mains[0][1], chock: K.mains.map(m => [m[0], m[1] + .62]) }); } }
