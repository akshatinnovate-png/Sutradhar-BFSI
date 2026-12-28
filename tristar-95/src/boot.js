// The first two questions of the page: which aircraft, then which airport. Only the chosen half of the game is fetched.
import { missing, fill } from './keep.js';
const $ = i => document.getElementById(i), lost = e => { console.error(e); $('msg').textContent = `Loading stopped: ${String(e?.message || e).slice(0, 160)}`; if (!$('again')) { const a = document.createElement('button'); a.id = 'again'; a.type = 'button'; a.className = 'go'; a.textContent = 'Try again'; a.onclick = () => location.reload(); $('load').append(a); } };
const AT = {
  tristar: [['VABB', 'Bombay', 'Walk the airport, board and fly, or run the tower']],
  a310: [['VIDP', 'Delhi', 'On the runway, bound for Srinagar', 'VISR'], ['VISR', 'Srinagar', 'On the runway, bound for Delhi', 'VIDP'], ['', 'Another airport', 'Choose the route, time and weather, or start outside the terminal']],
  atr: [['VISR', 'Srinagar', 'On the runway, bound for Delhi', 'VIDP'], ['VIDP', 'Delhi', 'On the runway, bound for Srinagar', 'VISR'], ['', 'Another airport', 'Choose the route, time and weather, or start outside the terminal']]
};
const NAME = { tristar: 'TriStar', atr: 'ATR 42', a310: 'Airbus A310' }, OURS = { atr: 'Alliance Air ATR 42', a310: 'Indian Airlines A310' };
async function go(k, o = null, ac = 'atr') {
  $('pick').hidden = $('apt').hidden = true; $('load').hidden = false; $('who').textContent = k === 'kashmir' ? `${o ? o.name + ', ' : ''}January 1995. Your ${OURS[ac]} is being readied.` : 'Who are you today? Everyone can walk anywhere, fly the free camera, and change role later.';
  try { if (k === 'kashmir') { document.title = 'Over Kashmir, 1995'; for (const e of document.querySelectorAll('body>[id]')) if (!['view', 'hello', 'say', 'err'].includes(e.id) && e.tagName !== 'SCRIPT') e.hidden = true; await (await import('./india/main.js')).start(o, ac); } else await import('./gate.js'); } catch (e) { lost(e); }
}
function first() { $('who').textContent = 'Choose an aircraft'; $('apt').hidden = true; $('pick').hidden = false; $('pick').querySelector('button').focus(); }
function airports(ac) {
  $('who').textContent = `${NAME[ac]}. Now choose an airport`; $('pick').hidden = true; const L = $('apt'); L.replaceChildren(); L.hidden = false;
  const add = (n, t, f) => { const b = document.createElement('button'), h = document.createElement('b'); b.type = 'button'; h.textContent = n; b.append(h, t); b.onclick = f; L.append(b); };
  for (const [i, n, t, to] of AT[ac]) add(n, t, () => ac !== 'tristar' ? go('kashmir', i ? { from: i, to, how: 'rwy', role: 'pilot', name: n } : null, ac) : go('bombay')); add('Back', 'Choose another aircraft', first); L.querySelector('button').focus();
}
for (const b of document.querySelectorAll('#pick button')) b.onclick = () => airports(b.dataset.ac);
// the whole game, fetched once: a button until it is on the device, a line saying so afterwards
const mb = n => Math.max(1, Math.round(n / 1e6)), keep = $('keep'), kt = $('kt'), kb = $('kb'), kp = $('kp'), here = () => { kt.textContent = 'The whole game is on this device. It opens without downloading.'; kb.hidden = kp.hidden = true; };
let m0 = null; async function look() { try { m0 = await missing(); } catch { m0 = null; } if (!m0) return; keep.hidden = false; if (!m0.L.length) return here(); const upd = m0.left < m0.all * .6; kt.textContent = upd ? `${mb(m0.left)} MB is new or not here yet.` : 'Download once, then the game opens from this device every time.'; kb.textContent = upd ? `Download the rest, ${mb(m0.left)} MB` : `Download the game, ${mb(m0.all)} MB`; kb.hidden = false; }
kb.onclick = async () => { kb.hidden = true; kp.hidden = false; let n = 0, all = 1, n0 = -1, at = performance.now(), moved = at; const show = () => { const now = performance.now(), sp = n0 < 0 ? 0 : (n - n0) / Math.max(1, (now - at) / 1000), left = sp > 2e4 ? (all - n) / sp : 0; kp.value = n / all; kt.textContent = `${(n / 1e6).toFixed(1)} of ${mb(all)} MB` + (now - moved > 8000 ? '. Nothing is arriving right now; trying again. You can also choose an aircraft and play.' : left ? `, ${left < 90 ? Math.ceil(left) + ' seconds' : Math.ceil(left / 60) + ' minutes'} left. You can stop any time; what has arrived is kept.` : '. Starting.'); }, tick = setInterval(show, 500); try { await fill((a, b) => { if (n0 < 0) { n0 = a; at = performance.now(); } if (a > n) moved = performance.now(); n = a; all = b; }).finally(() => clearInterval(tick)); here(); } catch (e) { kt.textContent = `The download stopped: ${String(e?.message || e).slice(0, 120)}. What has arrived is kept.`; kp.hidden = true; kb.textContent = 'Go on'; kb.hidden = false; } };
look();
// as an app of its own: only where the page is not inside somebody else's frame
if (self === top && 'serviceWorker' in navigator && isSecureContext) { const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'app.webmanifest'; document.head.append(l); navigator.serviceWorker.register('sw.js').catch(() => { }); addEventListener('beforeinstallprompt', e => { e.preventDefault(); const b = $('inst'); b.hidden = false; keep.hidden = false; b.onclick = async () => { b.hidden = true; await e.prompt(); }; }); }
const h = location.hash.slice(1); if (h === 'kashmir' || h === 'bombay') go(h); else if (h === 'a310') go('kashmir', null, h);
