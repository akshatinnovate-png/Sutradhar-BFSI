// Keeps the picture at the screen's own rate: watches how long frames really take and trades resolution, never detail, for smoothness.
// steps: list of settings from best to lightest; set(i) applies one. A step up is only tried after a long calm spell, and a step that failed is not tried again for a while.
export class Pace {
  constructor(steps, set, { start = 0, fps = 58 } = {}) { this.steps = steps; this.set = set; this.i = start; this.fps = fps; this.w = []; this.calm = 0; this.bad = 0; this.ban = new Map(); this.skip = 40; this.t = 0; this.avg = 16; this.hz = 60; this.min = 99; }
  /** ms: time since the last frame */
  frame(ms) {
    if (document.hidden || ms > 400) { this.skip = 20; return; } if (this.skip > 0) { this.skip--; return; } this.t += ms; this.w.push(ms); if (this.w.length < 24) return; const s = [...this.w].sort((a, b) => a - b), med = s[12], p80 = s[19]; this.w.length = 0; this.avg += (med - this.avg) * .5; this.min = Math.min(this.min, s[3]); if (this.min < 11.5) this.hz = 90; const goal = 1000 / this.fps * 1.12;
    if (med > goal || p80 > goal * 1.5) { this.calm = 0; this.bad += med > goal * 1.6 ? 2 : 1; if (this.bad >= 2 && this.i < this.steps.length - 1) { this.ban.set(this.i, this.t + 90000); const k = med > goal * 2.2 ? 3 : med > goal * 1.5 ? 2 : 1; this.go(Math.min(this.steps.length - 1, this.i + k)); } } else { this.bad = 0; this.calm++; if (this.calm > 14 && this.i > (this.top || 0) && !((this.ban.get(this.i - 1) || 0) > this.t)) this.go(this.i - 1); }
  }
  go(i) { this.i = i; this.bad = this.calm = 0; this.skip = 14; this.w.length = 0; this.set(this.steps[i], i); }
}
