// Keeps the picture at the screen's own rate: watches how long frames really take and trades sharpness, never detail, for smoothness.
// steps: settings from best to lightest; set(step) applies one. A step up is tried after a calm spell; a step that proved too heavy waits longer each time before it is tried again.
// When lighter pictures do not make frames shorter, the graphics chip was not the cause, and the better picture comes back.
export class Pace {
  constructor(steps, set, { start = 0, fps = 58 } = {}) { this.steps = steps; this.set = set; this.i = start; this.top = 0; this.fps = fps; this.w = []; this.calm = 0; this.bad = 0; this.ban = new Map(); this.skip = 40; this.t = 0; this.avg = 16; this.from = null; this.held = 0; }
  /** ms: time since the last frame */
  frame(ms) {
    if (document.hidden || ms > 400) { this.skip = 20; return; } this.t += ms; if (this.skip > 0) { this.skip--; return; } this.w.push(ms); if (this.w.length < 24) return; const s = [...this.w].sort((a, b) => a - b), med = s[12], p80 = s[19]; this.w.length = 0; this.avg += (med - this.avg) * .5; const goal = 1000 / this.fps * 1.12, F = this.from;
    if (F && !F.ok) { F.ok = 1; if (med > goal && med > F.med * .93) { F.n++; } else F.n = 0; if (F.n >= 2 && this.i > F.i) { this.held = this.t + 45000; const i = F.i; this.from = null; return this.go(i); } }
    if (med > goal || p80 > goal * 1.5) {
      this.calm = 0; this.bad += med > goal * 1.5 ? 2 : 1; if (this.bad < 2 || this.i >= this.steps.length - 1 || this.t < this.held) return; const b = this.ban.get(this.i) || { n: 0 }; b.n++; b.t = this.t + 12000 * 2 ** Math.min(4, b.n - 1); this.ban.set(this.i, b); if (!this.from || !this.from.n) this.from = { i: this.i, med, n: 0 }; else this.from.med = Math.min(this.from.med, med); this.from.ok = 0; this.go(Math.min(this.steps.length - 1, this.i + (med > goal * 2.4 ? 3 : med > goal * 1.5 ? 2 : 1)));
    } else { this.from = null; this.bad = 0; this.calm++; if (this.calm > 5 && this.i > this.top && !(this.ban.get(this.i - 1)?.t > this.t)) this.go(this.i - 1); }
  }
  go(i) { this.i = i; this.bad = this.calm = 0; this.skip = 14; this.w.length = 0; this.set(this.steps[i], i); }
}
