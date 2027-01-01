// Keeps the picture at the screen's own rate: watches how long frames really take and trades sharpness, never detail, for smoothness.
// steps: settings from best to lightest; set(step) applies one. Only the steps between top and end are used, so every choice keeps a look of its own.
// A step up is tried after a calm spell; a step that proved too heavy waits longer each time before it is tried again.
// A lighter picture only helps when the graphics chip is what is late. Where it can be asked, it is asked (gpu()); otherwise the time the program itself took tells.
export class Pace {
  constructor(steps, set, { start = 0, fps = 58 } = {}) { this.steps = steps; this.set = set; this.i = start; this.top = 0; this.end = steps.length - 1; this.fps = fps; this.w = []; this.j = []; this.calm = 0; this.bad = 0; this.ban = new Map(); this.skip = 40; this.t = 0; this.avg = 16; this.from = null; this.held = 0; this.chip = null; this.late = 0; this.busy = 0; this.onLate = null; }
  /** the part of the ladder in use, and the rate to hold */
  range(top, end, fps, at = top) { this.top = top; this.end = Math.min(end, this.steps.length - 1); this.fps = fps; this.ban.clear(); this.from = null; this.held = this.late = 0; this.go(Math.max(this.top, Math.min(this.end, at))); }
  /** ms: time since the last frame, js: how much of the frame before it the program itself used */
  frame(ms, js = 0) {
    if (document.hidden || ms > 400) { this.skip = 20; return; } this.t += ms; if (this.skip > 0) { this.skip--; return; } this.w.push(ms); this.j.push(js); if (this.w.length < 24) return; const mid = a => [...a].sort((p, q) => p - q), s = mid(this.w), med = s[12], p80 = s[19], own = mid(this.j)[12]; this.w.length = this.j.length = 0; this.avg += (med - this.avg) * .5; const goal = 1000 / this.fps * 1.12, F = this.from;
    if (F && !F.ok) { F.ok = 1; if (med > goal && med > F.med * .93 && !(this.chip > goal * .8)) { F.n++; } else F.n = 0; if (F.n >= 2 && this.i > F.i) { this.held = this.t + 45000; const i = F.i; this.from = null; return this.go(i); } }
    const slow = med > goal || p80 > goal * 1.5; this.busy = slow && (this.chip != null ? this.chip < goal * .7 : own > med * .6) ? 1 : 0; this.late = med > goal * 1.6 && this.i >= this.end ? this.late + 1 : 0; if (this.late === 12 && this.onLate) this.onLate(this.busy);
    if (slow) {
      this.calm = 0; if (this.busy) return; this.bad += med > goal * 1.5 ? 2 : 1; if (this.bad < 3 || this.i >= this.end || this.t < this.held) return; const b = this.ban.get(this.i) || { n: 0 }; b.n++; b.t = this.t + 25000 * 2 ** Math.min(4, b.n - 1); this.ban.set(this.i, b); if (!this.from || !this.from.n) this.from = { i: this.i, med, n: 0 }; else this.from.med = Math.min(this.from.med, med); this.from.ok = 0; this.go(Math.min(this.end, this.i + (med > goal * 2.4 ? 3 : med > goal * 1.5 ? 2 : 1)));
    } else { this.from = null; this.bad = 0; this.calm++; if (this.calm === 5) this.onStay?.(this.i); if (this.calm > 5 && this.i > this.top && !(this.chip * this.up() > Math.min(goal * .86, 15.4)) && !(this.ban.get(this.i - 1)?.t > this.t)) this.go(this.i - 1); }
  }
  /** how much more work the next finer picture is likely to be: its pixels, and a little for the rest */
  up() { const a = this.steps[this.i], b = this.steps[this.i - 1], px = q => q?.px ?? q?.[0] ?? 1; return b ? Math.max(1.12, (px(b) / px(a)) ** 2 * 1.06 * (1 + (b.samples || 0) * .22) / (1 + (a.samples || 0) * .22)) : 1; }
  go(i) { this.i = i; this.bad = this.calm = 0; this.skip = 14; this.w.length = this.j.length = 0; this.chip = null; this.set(this.steps[i], i); }
}
/** Asks the graphics chip how long a picture took it, now and then, without ever waiting for the answer. */
export class Chip {
  constructor(gl) { this.gl = gl; this.x = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.q = null; this.n = 0; this.on = false; this.ms = null; }
  begin() { if (!this.x || this.q || this.n++ % 6) return; this.q = this.gl.createQuery(); this.gl.beginQuery(this.x.TIME_ELAPSED_EXT, this.q); this.on = true; }
  end() { if (this.on) { this.gl.endQuery(this.x.TIME_ELAPSED_EXT); this.on = false; } }
  /** milliseconds of the last picture that was timed, or null while nothing new is known */
  read() { const g = this.gl; if (!this.q || this.on || !g.getQueryParameter(this.q, g.QUERY_RESULT_AVAILABLE)) return null; const bad = g.getParameter(this.x.GPU_DISJOINT_EXT), v = g.getQueryParameter(this.q, g.QUERY_RESULT) / 1e6; g.deleteQuery(this.q); this.q = null; return bad || !(v > .2) ? null : v; }
}
