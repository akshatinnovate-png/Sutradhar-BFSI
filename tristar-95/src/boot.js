// The first two questions of the page: which aircraft, then which airport. Only the chosen half of the game is fetched.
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
const h = location.hash.slice(1); if (h === 'kashmir' || h === 'bombay') go(h); else if (h === 'a310') go('kashmir', null, h);
