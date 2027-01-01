// The A320 from outside: see india/airframe.js. Indian Airlines' own had four wheels on each main leg, for the runways of the time; no other airline took them.
import { Airframe as Base } from '../india/airframe.js'; import * as H from './hullfit.js';
export { DOOR, STAIR } from './hullfit.js';
export class Airframe extends Base { constructor(o) { super(o, { ...H, kind: 'a320', liv: 'ia', fmax: 35, legz: 3.8, chock: [[H.K.sm, 3.8]] }); } }
