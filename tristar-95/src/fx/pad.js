// Gamepads and flight sticks. Read once a frame; gives axes -1..1 and calls a named action when a button goes down.
const dz = (v, d = .09) => Math.abs(v) < d ? 0 : Math.sign(v) * (Math.abs(v) - d) / (1 - d);
const PAD = ['brake', 'gear', 'flapDn', 'flapUp', 'ap', 'rev', null, null, 'view', 'map', 'step', 'mate', null, null, null, null], STICK = ['brake', 'gear', 'flapDn', 'flapUp', 'ap', 'rev', 'view', 'step', 'mate', 'map', 'hush', 'ils'];
export class Pad {
  constructor(o) { this.o = o; this.was = []; this.name = null; addEventListener('gamepadconnected', q => { const p = q.gamepad; this.name = p.id; this.said = 0; o.hello?.(p.mapping === 'standard' ? 'Gamepad found. Left stick flies, triggers set the power.' : 'Flight stick found. Move the throttle once to take the power.'); }); addEventListener('gamepaddisconnected', () => { this.name = null; o.hello?.('Controller unplugged.'); }); }
  read() {
    let g = null; try { for (const p of navigator.getGamepads?.() || []) if (p?.connected && p.axes.length >= 2) { g = p; break; } } catch { } if (!g) return null; const std = g.mapping === 'standard', a = g.axes, b = i => g.buttons[i]?.value || 0, M = std ? PAD : STICK; g.buttons.forEach((q, i) => { const d = q.pressed; if (d && !this.was[i] && M[i]) this.o.act(M[i]); this.was[i] = d; });
    const r = { roll: dz(a[0]), pitch: dz(a[1]), yaw: 0, thr: 0, set: null, brake: !!g.buttons[0]?.pressed, lx: 0, ly: 0 }; if (std) { r.yaw = dz(a[2] || 0, .15); r.ly = dz(a[3] || 0, .15); r.thr = b(7) - b(6); r.lx = (b(15) - b(14)); r.up = b(12) - b(13); } else { r.yaw = dz(a.length > 3 ? a[2] : a[5] || 0, .14); const i = a.length > 3 ? 3 : a.length > 2 ? 2 : -1; if (i >= 0) { const v = (1 - a[i]) / 2; if (this.t0 == null) this.t0 = v; if (Math.abs(v - this.t0) > .06) this.t0 = 9; if (this.t0 === 9) r.set = Math.min(1, Math.max(0, v)); } if (i === 2) r.yaw = 0; const h = a[9]; if (h != null && h <= 1) { const k = Math.round((h + 1) * 3.5); r.lx = [0, 1, 1, 1, 0, -1, -1, -1][k] || 0; r.up = [1, 1, 0, -1, -1, -1, 0, 1][k] || 0; } }
    return r;
  }
}
