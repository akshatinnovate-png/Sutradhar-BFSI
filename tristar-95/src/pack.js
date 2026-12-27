// Binary data served as text: gzip, then base64, inside a JSON string. Some hosts hand .bin files only to signed-in people; JSON always arrives. Made by tools/pack.py.
export async function unpack(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`); const s = await r.json(); let b;
  if (Uint8Array.fromBase64) b = Uint8Array.fromBase64(s); else { const t = atob(s), n = t.length; b = new Uint8Array(n); for (let i = 0; i < n; i++) b[i] = t.charCodeAt(i); }
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
