// Binary data served as text: gzip, then base64, inside JSON strings. Some hosts hand .bin files only to signed-in people; JSON always arrives. Made by tools/pack.py.
/** one part; given up and asked for again only when nothing at all arrives for 45 seconds */
export async function text(url, wait = 45000) { for (let i = 0; ; i++) try { const c = new AbortController(), stall = () => { clearTimeout(t); t = setTimeout(() => c.abort(), wait); }; let t; stall(); try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error(`${url} ${r.status}`); const rd = r.body.getReader(), td = new TextDecoder(); let tx = ''; for (;;) { const { done, value } = await rd.read(); if (done) break; stall(); tx += td.decode(value, { stream: true }); } return JSON.parse(tx + td.decode()); } finally { clearTimeout(t); } } catch (e) { if (i > 3) throw e; await new Promise(q => setTimeout(q, 700 << i)); } }
async function part(url) { const s = await text(url); if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s); const d = atob(s), n = d.length, b = new Uint8Array(n); for (let k = 0; k < n; k++) b[k] = d.charCodeAt(k); return b; }
/** parts: how many files the data was cut into (people0.pack.json, people1.pack.json ...); large single files do not reach everybody */
export async function unpack(url, parts = 0) {
  const L = []; if (parts) { let k = 0; const go = async () => { while (k < parts) { const i = k++; L[i] = await part(url.replace('.pack.json', i + '.pack.json')); } }; await Promise.all([go(), go(), go()]); } else L.push(await part(url));
  return new Response(new Blob(L).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
