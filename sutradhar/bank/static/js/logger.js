/* Sutradhar event logger (F2). Records how the page is used, never what is typed.
 * - Keys: only a class (letter, digit, space, backspace, modifier, ...) and, for consecutive
 *   letter/digit keys, the QWERTY distance between them. The key itself never leaves the page.
 * - Nothing at all is recorded inside password or account-number fields ([data-sensitive]).
 * - Field values are never read. */
(function () {
  const SID = document.body.dataset.sid;
  if (!SID) return;
  const ENDPOINT = "/sutradhar/events";
  const buf = [];
  const now = () => Math.round(performance.timeOrigin + performance.now());
  const isSensitive = (el) => !!(el && el.closest && el.closest("[data-sensitive], input[type=password]"));

  const ROWS = ["1234567890", "qwertyuiop", "asdfghjkl", "zxcvbnm"];
  const OFFS = [0, 0.5, 0.75, 1.25];
  const POS = {};
  ROWS.forEach((r, y) => [...r].forEach((c, x) => (POS[c] = [x + OFFS[y], y])));
  let lastKeyPos = null;

  function keyClass(k) {
    if (k.length === 1) {
      if (/[a-z]/i.test(k)) return "letter";
      if (/[0-9]/.test(k)) return "digit";
      if (k === " ") return "space";
      return "symbol";
    }
    if (k === "Backspace" || k === "Delete") return "backspace";
    if (["Shift", "Control", "Alt", "Meta", "CapsLock"].includes(k)) return "modifier";
    if (k === "Enter") return "enter";
    if (k === "Tab") return "tab";
    if (k.startsWith("Arrow")) return "arrow";
    return "other";
  }

  let pageStats = null;
  function computeStats() {
    const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight; };
    const choices = [...document.querySelectorAll("a[href], button, input, select, textarea, [role=button]")].filter(vis).length;
    const html = document.documentElement.outerHTML;
    const domTokens = Math.round(html.length / 4);              // machine-readable token estimate
    const words = (document.body.innerText || "").split(/\s+/).filter(Boolean).length;  // what a human sees
    pageStats = { choices_on_screen: choices, dom_tokens: domTokens, visible_words: words };
  }
  let statsTimer = null;
  const refreshStats = () => { clearTimeout(statsTimer); statsTimer = setTimeout(computeStats, 120); };
  new MutationObserver(refreshStats).observe(document.documentElement, { subtree: true, childList: true, characterData: true });
  addEventListener("resize", refreshStats);

  function target(el) {
    if (!el || !el.getBoundingClientRect) return {};
    const r = el.getBoundingClientRect();
    return {
      target: { id: el.id || null, tag: el.tagName.toLowerCase(), role: el.getAttribute("role"), name: el.getAttribute("name") },
      target_box: { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) },
    };
  }

  function push(e, extra) {
    buf.push(Object.assign({ t: now(), type: e.type, is_trusted: e.isTrusted, page: location.pathname }, pageStats || {}, extra || {}));
    if (buf.length > 400) flush();
  }

  let lastMove = 0;
  addEventListener("pointermove", (e) => {
    const t = performance.now();
    if (t - lastMove < 16) return;  // ~60 Hz cap
    lastMove = t;
    push(e, { pointer: { x: Math.round(e.clientX), y: Math.round(e.clientY), type: e.pointerType } });
  }, { passive: true, capture: true });

  for (const type of ["pointerdown", "pointerup", "click"]) {
    addEventListener(type, (e) => {
      const ptype = e.pointerType || (e.detail === 0 ? "keyboard" : null);
      push(e, Object.assign({ pointer: { x: Math.round(e.clientX), y: Math.round(e.clientY), type: ptype } }, target(e.target)));
    }, { capture: true });
  }

  const keyedAt = new WeakMap();
  addEventListener("keydown", (e) => {
    if (isSensitive(e.target)) { lastKeyPos = null; return; }
    const cls = keyClass(e.key);
    let dist = null;
    const p = POS[(e.key || "").toLowerCase()];
    if (p && lastKeyPos) dist = Math.round(Math.hypot(p[0] - lastKeyPos[0], p[1] - lastKeyPos[1]) * 2) / 2;
    lastKeyPos = p || null;
    if (e.target) keyedAt.set(e.target, performance.now());
    push(e, { key_class: cls, key_dist: dist, repeat: e.repeat || undefined });
  }, { capture: true });
  addEventListener("keyup", (e) => { if (!isSensitive(e.target)) push(e, { key_class: keyClass(e.key) }); }, { capture: true });

  addEventListener("input", (e) => {
    if (isSensitive(e.target)) return;
    let method = "typed";
    if (e.inputType === "insertFromPaste" || e.inputType === "insertFromDrop") method = "pasted";
    else if (!e.isTrusted) method = "programmatic";
    else if (performance.now() - (keyedAt.get(e.target) || -1e9) > 1000 && !/delete/i.test(e.inputType || "")) method = "programmatic";
    push(e, Object.assign({ input_method: method, input_type: e.inputType || null }, target(e.target)));
  }, { capture: true });

  // A value that changed with no input event at all was set by script.
  const inputsSeen = new WeakSet();
  addEventListener("input", (e) => inputsSeen.add(e.target), { capture: true });
  addEventListener("change", (e) => {
    const el = e.target;
    if (isSensitive(el) || !el.matches || !el.matches("input, textarea")) return;
    if (!inputsSeen.has(el)) push(e, Object.assign({ input_method: "programmatic", input_type: "no-input-event" }, target(el)));
  }, { capture: true });

  let lastScroll = 0;
  addEventListener("scroll", (e) => {
    const t = performance.now();
    if (t - lastScroll < 100) return;
    lastScroll = t;
    push(e, { scroll_y: Math.round(scrollY) });
  }, { passive: true, capture: true });
  addEventListener("focusin", (e) => push(e, target(e.target)), { capture: true });
  document.addEventListener("visibilitychange", () => push({ type: "visibility", isTrusted: true }, { state: document.visibilityState }));

  function meta() {
    return {
      user_agent: navigator.userAgent, webdriver: !!navigator.webdriver, max_touch_points: navigator.maxTouchPoints || 0,
      screen: [screen.width, screen.height], dpr: devicePixelRatio, languages: (navigator.languages || []).length,
      viewport: [innerWidth, innerHeight],
    };
  }

  let sentMeta = false;
  function payload() {
    const events = buf.splice(0, buf.length);
    const body = { session_id: SID, events };
    if (!sentMeta) { body.meta = meta(); sentMeta = true; }
    return body;
  }
  function flush() {
    if (!buf.length && sentMeta) return Promise.resolve();
    return fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload()), keepalive: true, credentials: "same-origin" }).catch(() => {});
  }
  setInterval(flush, 2000);
  addEventListener("pagehide", () => {
    if (buf.length) navigator.sendBeacon(ENDPOINT, new Blob([JSON.stringify(payload())], { type: "application/json" }));
  });

  computeStats();
  push({ type: "pageview", isTrusted: true }, { title: document.title });
  window.SutradharLogger = { flush };
})();
