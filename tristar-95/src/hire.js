// Starts a background worker and keeps at it: one that does not load, fails, or goes silent before it is ready is replaced. A dropped download never strands the loading screen.
/** make: () => Worker; first: message to post; ok(m, w): true once it is ready. on(m, w): every message. Resolves with the worker. */
export function hire(make, first, ok, on, name, quiet = 60000) {
  return new Promise((res, rej) => { let n = 0; const go = () => {
    let over = false, t; const w = make(), fail = why => { if (over) return; over = true; clearTimeout(t); w.terminate(); console.warn(name, why); if (++n > 6) rej(new Error(`${name}: ${why}`)); else setTimeout(go, 500 * n); };
    const alive = () => { clearTimeout(t); t = setTimeout(() => fail('no answer'), quiet * (1 + n)); }; alive();
    w.onerror = e => { if (over) { console.error(name, e.message); return; } fail(e.message || 'did not load'); };
    w.onmessage = e => { const m = e.data; if (!over) { if (m && m.t === 'err') return fail(String(m.e).split('\n')[0]); alive(); } on(m, w); if (!over && ok(m)) { over = true; clearTimeout(t); res(w); } };
    w.postMessage(first);
  }; go(); });
}
