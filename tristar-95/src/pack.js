// Binary data served as text: gzip, then base64, inside JSON strings. Some hosts hand .bin files only to signed-in people; JSON always arrives. Made by tools/pack.py.
/** one part, asked for again when it does not come */
async function part(url) { for (let i = 0; ; i++) try { const c = new AbortController(), t = setTimeout(() => c.abort(), 40000); try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error(`${url} ${r.status}`); const s = await r.json(); if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s); const d = atob(s), n = d.length, b = new Uint8Array(n); for (let k = 0; k < n; k++) b[k] = d.charCodeAt(k); return b; } finally { clearTimeout(t); } } catch (e) { if (i > 2) throw e; await new Promise(q => setTimeout(q, 700)); } }
/** parts: how many files the data was cut into (people0.pack.json, people1.pack.json ...); large single files do not reach everybody */
export async function unpack(url, parts = 0) {
  const L = parts ? await Promise.all(Array.from({ length: parts }, (_, i) => part(url.replace('.pack.json', i + '.pack.json')))) : [await part(url)];
  return new Response(new Blob(L).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
