// The DC-10's cabin: the TriStar cabin's workshop, given Biman's plan.
import './shape.js'; import { Cabin } from '../aircraft/cabin.js'; import { PLAN } from './plan.js';
export class Room extends Cabin { constructor(o = {}) { super({ ...o, plan: PLAN }); } }
