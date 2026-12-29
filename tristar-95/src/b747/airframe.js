// The 747-237B from outside: painted body and wings from the parametric airliner, everything that moves cut free of it (india/airframe.js). Five legs: nose, two under
// the wings that fold inwards, two under the body that fold forwards.
import { Airframe as Base } from '../india/airframe.js'; import { K, half, L, OFF, DOOR, STAIR } from './shape.js';
export { DOOR, STAIR };
export class Airframe extends Base { constructor(o) { super(o, { K, half, top: L.top, OFF, FLOOR: -.87, DOOR, STAIR, kind: 'b742', liv: 'ai', fmax: 30, legz: K.mains[0][1], chock: K.mains.map(m => [m[0], m[1] + .62]) }); } }
