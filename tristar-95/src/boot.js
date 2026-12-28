// First question of the page: which flight. Only the chosen half of the game is fetched.
const $ = i => document.getElementById(i), lost = e => { $('msg').textContent = 'A part of the game did not arrive. Check the connection and open the page again.'; console.error(e); };
async function go(k) {
  $('pick').hidden = true; $('load').hidden = false; $('who').textContent = k === 'kashmir' ? 'Srinagar, October 1995. The Alliance Air ATR 42 is being readied.' : 'Who are you today? Everyone can walk anywhere, fly the free camera, and change role later.';
  try { if (k === 'kashmir') { document.title = 'Over Kashmir, 1995'; for (const e of document.querySelectorAll('body>[id]')) if (!['view', 'hello', 'say', 'err'].includes(e.id) && e.tagName !== 'SCRIPT') e.hidden = true; await (await import('./india/main.js')).start(); } else await import('./gate.js'); } catch (e) { lost(e); }
}
for (const b of document.querySelectorAll('#pick button')) b.onclick = () => go(b.dataset.go);
const h = location.hash.slice(1); if (h === 'kashmir' || h === 'bombay') go(h);
