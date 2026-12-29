// The 747's cabin: the TriStar cabin's workshop, given the 747's body and plan, with an upper deck on top.
import './shape.js'; import { Cabin } from '../aircraft/cabin.js'; import { PLAN, upstairs } from './plan.js';
export class Room extends Cabin { constructor(o = {}) { super({ ...o, plan: PLAN }); } extra() { upstairs(this); } }
