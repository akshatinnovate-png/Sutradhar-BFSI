// Binary data served as text: gzip, then base64, inside JSON strings. Some hosts hand .bin files only to signed-in people; JSON always arrives. Made by tools/pack.py.
import { bytes as part } from './keep.js';
/** parts: how many files the data was cut into (people0.pack.json, people1.pack.json ...); large single files do not reach everybody */
export async function unpack(url, parts = 0) {
  const L = []; if (parts) { let k = 0; const go = async () => { while (k < parts) { const i = k++; L[i] = await part(url.replace('.pack.json', i + '.pack.json')); } }; await Promise.all([go(), go(), go()]); } else L.push(await part(url));
  return new Response(new Blob(L).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
