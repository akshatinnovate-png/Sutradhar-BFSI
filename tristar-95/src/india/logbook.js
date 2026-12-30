// How good was that landing, and the pilot's logbook: hours, landings, emergencies, rank.
import { X } from './craft.js'; import { clamp, distance, bearing, D2R, wrap180 } from '../geo.js';
export const RANKS = [['Trainee pilot', 0], ['Second officer', 250], ['First officer', 900], ['Senior first officer', 2200], ['Captain', 4500], ['Training captain', 9000]];
const KEY = 'g5log', read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
export class Logbook {
  constructor() { this.d = { s: 0, n: 0, p: 0, e: 0, L: [], ...read() }; this.reset(); }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch { } }
  reset() { this.j = 0; this.t = 0; this.pk = 0; }
  /** comfort: how much the cabin was thrown about, in flight only */
  feel(dt, f) { this.t += dt; if (f.onGround) return; const g = Math.abs(f.gz - 1); this.gA = (this.gA || 0) + (g - (this.gA || 0)) * Math.min(1, dt * 2); this.j += Math.max(0, this.gA - .08) * dt; if (this.gA > this.pk) this.pk = this.gA; }
  rank(p = this.d.p) { let i = 0; while (RANKS[i + 1] && p >= RANKS[i + 1][1]) i++; return i; }
  /** a: the airport; td: m/s down at the first touch. Returns rows of words and the points */
  mark(f, a, td) {
    const v = td, at = f.touchAt || [f.lat, f.lon]; let b = null; for (const r of a?.runs || []) for (const [p, h] of [[r.a, r.hdg], [r.b, r.hdg + 180]]) { if (Math.abs(wrap180(h - (f.touchHdg ?? f.hdg))) > 60) continue; const d = distance(...p, ...at), t = (bearing(...p, ...at) - h) * D2R, x = d * Math.sin(t), y = d * Math.cos(t); if (!b || Math.abs(x) < Math.abs(b.x)) b = { x, y, w: r.w, len: r.len, name: String(Math.round((((h % 360) + 360) % 360) / 10) || 36).padStart(2, '0') }; }
    const S = v < .5 ? 34 : v < 1.8 ? 40 - Math.abs(v - 1) * 4 : clamp(37 - (v - 1.8) * 13, 0, 37), C = b ? clamp(25 - Math.max(0, Math.abs(b.x) - 1) * 2.2, 0, 25) : 0, P = b ? clamp(20 - (b.y < 150 ? (150 - b.y) * .12 : Math.max(0, b.y - 600) * .022), 0, 20) : 0, bumps = this.j * 60 / Math.max(60, this.t), K = clamp(15 - bumps * 9 - Math.max(0, this.pk - .45) * 14, 0, 15), all = Math.round(S + C + P + K);
    return { all, b, rows: [['Landing', `${all} of 100, ${all > 91 ? 'one for the training film' : all > 79 ? 'very good' : all > 62 ? 'good' : all > 42 ? 'usable' : 'practise that one'}`], ['Touchdown', `${v < .5 ? 'Like a feather' : v < 1 ? 'Beautifully soft' : v < 1.8 ? 'Smooth' : v < 3 ? 'Firm' : 'Hard'}, ${Math.round(v * 197)} feet a minute`], ...(b ? [['Centre line', Math.abs(b.x) < .8 ? 'Exactly on it' : `${Math.abs(b.x).toFixed(1)} m ${b.x < 0 ? 'left' : 'right'}`], ['Touched at', b.y < 0 ? `${Math.round(-b.y)} m before the runway` : `${Math.round(b.y)} m from the start`]] : []), ['Comfort', K > 12 ? 'Nobody spilled their tea' : K > 8 ? 'A few bumps' : K > 4 ? 'Some green faces' : 'The cabin was thrown about']] };
  }
  /** enter one flight. hand: flown by the player */
  enter({ from, to, td, sec, score, em, hand }) { const D = this.d, r0 = this.rank(); D.s += sec; D.n++; D.e += em; const p = (hand ? score : Math.round(score * .2)) + em * 60; D.p += p; D.L.unshift([Date.now(), X.id, from, to, Math.round(sec / 60), Math.round(td * 197), hand ? score : -1, em]); D.L.length = Math.min(D.L.length, 40); this.save(); const r = this.rank(); return { p, up: r > r0 ? RANKS[r][0] : null }; }
  html(esc, solved, total) {
    const D = this.d, r = this.rank(), n = RANKS[r + 1], h = D.s / 3600, nm = { atr: 'ATR 42', a300: 'A300', b737: '737', b747: '747', tristar: 'TriStar' }, k = n ? clamp((D.p - RANKS[r][1]) / (n[1] - RANKS[r][1]), 0, 1) : 1;
    return `<p class="rk">${RANKS[r][0]}</p><p>${n ? `${(n[1] - D.p).toLocaleString('en-IN')} points to ${n[0].toLowerCase()}` : 'The highest rank there is'}</p><div class="pg" role="img" aria-label="${Math.round(k * 100)} percent of the way"><i style="width:${k * 100}%"></i></div><dl><dt>Hours flown</dt><dd>${h < 10 ? h.toFixed(1) : Math.round(h)}</dd><dt>Flights</dt><dd>${D.n}</dd><dt>Points</dt><dd>${D.p.toLocaleString('en-IN')}</dd><dt>Emergencies handled</dt><dd>${solved} of ${total} on this aircraft</dd></dl>${D.L.length ? `<div class="tb"><table><thead><tr><th>Date</th><th>Aircraft</th><th>From, to</th><th>Min</th><th>Touchdown</th><th>Score</th></tr></thead><tbody>${D.L.map(q => `<tr><td>${new Date(q[0]).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</td><td>${nm[q[1]] || esc(q[1])}</td><td>${esc(q[2])}, ${esc(q[3])}</td><td>${q[4]}</td><td>${q[5]} ft/min</td><td>${q[6] < 0 ? 'First officer' : q[6]}${q[7] ? ` + ${q[7]} emerg.` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p>No flights yet. The first landing goes on line one.</p>'}`;
  }
}
