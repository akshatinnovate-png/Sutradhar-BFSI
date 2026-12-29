// The A300B4 from outside: see india/airframe.js.
import { Airframe as Base } from '../india/airframe.js'; import * as H from './hullfit.js';
export { DOOR, STAIR } from './hullfit.js';
export class Airframe extends Base { constructor(o) { super(o, { ...H, kind: 'a300', liv: 'ia', fmax: 25, chock: [[H.K.sm, 5.27]] }); } }
