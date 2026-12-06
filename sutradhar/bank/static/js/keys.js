/* Browser security key (F7). An Ed25519 key generated with WebCrypto, non-extractable,
 * stored in IndexedDB per customer. Only the public JWK is ever sent to the bank. */
(function () {
  const DB = "examplebank-security-keys", STORE = "keys";
  const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const utf8b64u = (s) => b64u(new TextEncoder().encode(s));

  function db() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function tx(mode, fn) {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction(STORE, mode);
      const req = fn(t.objectStore(STORE));
      t.oncomplete = () => res(req && req.result);
      t.onerror = () => rej(t.error);
    });
  }
  function supported() { return !!(window.crypto && crypto.subtle && window.indexedDB); }

  async function get(user) { return (await tx("readonly", (s) => s.get(user))) || null; }
  async function create(user) {
    if (!supported()) throw new Error("This browser cannot create a security key (WebCrypto unavailable).");
    let pair;
    try { pair = await crypto.subtle.generateKey({ name: "Ed25519" }, false, ["sign", "verify"]); }
    catch (e) { throw new Error("This browser does not support Ed25519 security keys. Please use a current Chrome, Edge, Firefox or Safari."); }
    const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
    return { privateKey: pair.privateKey, jwk: { kty: jwk.kty, crv: jwk.crv, x: jwk.x } };
  }
  async function save(user, rec) { await tx("readwrite", (s) => s.put(rec, user)); }
  async function remove(user) { await tx("readwrite", (s) => s.delete(user)); }
  async function sign(user, text) {
    const rec = await get(user);
    if (!rec) throw new Error("No security key is registered in this browser.");
    const sig = await crypto.subtle.sign({ name: "Ed25519" }, rec.privateKey, new TextEncoder().encode(text));
    return { kid: rec.kid, signature: b64u(sig) };
  }
  async function signJWS(user, payload, typ) {
    const rec = await get(user);
    if (!rec) throw new Error("No security key is registered in this browser.");
    const head = utf8b64u(JSON.stringify({ alg: "EdDSA", typ: typ, kid: rec.kid }));
    const body = utf8b64u(JSON.stringify(payload));
    const input = head + "." + body;
    const sig = await crypto.subtle.sign({ name: "Ed25519" }, rec.privateKey, new TextEncoder().encode(input));
    return input + "." + b64u(sig);
  }
  window.SecurityKey = { supported, get, create, save, remove, sign, signJWS };
})();
