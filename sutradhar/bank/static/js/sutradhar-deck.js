/* Sutradhar payment deck: every payment check is a card. At rest the cards sit stacked at the middle of the
   right edge; opened, one card comes forward, the others wait behind it, and the page blurs. */
(function () {
  const U = window.SutradharUI, esc = U.esc, $ = (id) => document.getElementById(id);
  const deck = $("sd-deck"), stack = $("sd-deck-cards"), stage = $("sd-stage"), ring = $("sd-ring"), toast = $("sd-toast");
  if (!deck) return;
  const NAMES = window.PAYEE_NAMES || {};
  const COL = { allow: ["#2f8a63", "#e7f5ee"], step_up: ["#c27a0e", "#fdf2df"], hold: ["#7c4fe8", "#f1ebfe"], block: ["#c0434b", "#fdecec"], pending: ["#8b8b96", "#f1f1f5"] };
  const ICON = { allow: "✓", step_up: "?", hold: "‖", block: "✕", pending: "…" };
  const EASE = "cubic-bezier(.2,.85,.25,1)";
  let cards = [], els = [], focus = 0, isOpen = false, onClose = null, busy = false;
  const local = new Set();

  const money = (x) => "₹" + Number(x || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const kind = (c) => (c.pending ? "pending" : c.decision.action);
  const key = (c) => (c.txn && c.txn.id) || c.tmp;
  const payeeName = (c) => NAMES[c.txn.vpa] || c.txn.vpa.split("@")[0];

  // ------------------------------------------------------------------ the deck at rest
  const R = [-3, 6, -8, 10, -13], X = [0, 7, 13, 19, 26], Y = [0, -6, 7, -10, 12];
  function renderStack() {
    const top = cards.slice(0, 5);
    stack.innerHTML = top.length ? top.map((c, i) => {
      const k = kind(c), [col, bg] = COL[k];
      return `<span class="mcard ${k}" style="--x:${X[i]}px;--y:${Y[i]}px;--r:${R[i]}deg;--c:${col};--cbg:${bg};z-index:${10 - i}">
        <span class="m-ico">${ICON[k]}</span><span class="m-amt">${money(c.txn.amount)}</span><span class="m-act">${esc(tag(c))}</span></span>`;
    }).join("") : `<span class="mcard empty" style="--c:#8b5cf6"><span class="m-ico">◆</span><span class="m-amt">Your payment checks will appear here</span></span>`;
    $("sd-deck-n").textContent = cards.filter((c) => !c.pending).length;
    deck.classList.toggle("attn", cards.some((c) => c.approval));
  }

  // ------------------------------------------------------------------ one card
  function outcome(c) {
    if (c.pending) return `<div class="note shimmer" style="height:44px"></div>`;
    if (c.error) return `<div class="note" style="background:var(--bad-bg);color:var(--bad)">${esc(c.error)}</div>`;
    if (c.approval) return `<div class="note">Please confirm it's you. Approve with this browser's security key to complete the payment.</div>
      <div class="acts"><button class="btn purple" type="button" data-act="approve">Approve with key</button><button class="btn danger" type="button" data-act="decline">Cancel</button></div><div class="msg"></div>`;
    const s = c.txn.status, a = c.decision.action;
    const text = {
      completed: a === "step_up" ? "Confirmed by you and paid." : `Paid. ExampleBank executed it after Sutradhar allowed it.`,
      pending_step_up: "Waiting for the account holder's confirmation.",
      held: "Held for review by ExampleBank's fraud team. Your money hasn't moved.",
      blocked: "Declined. No money has left your account.",
      declined: "Cancelled by you. No money moved.",
      rejected: "Rejected after review. No money moved.",
    }[s] || esc(U.label(U.STATUS, s));
    return `<div class="note ${s === "completed" ? "ok" : ""}">${text}</div>`;
  }
  // The short label on a card in the deck: what happened, once it has happened.
  function tag(c) {
    if (c.pending) return "Checking";
    const s = c.txn.status;
    if (c.decision.action === "step_up" && s === "completed") return "Confirmed";
    if (s === "declined") return "Cancelled";
    if (s === "rejected") return "Rejected";
    return U.ACT[kind(c)];
  }

  function checks(c) {
    return ["actor", "authority", "intent"].map((ch) => {
      const t = { actor: "Who is acting?", authority: "Who authorised it?", intent: "Does it fit you?" }[ch];
      if (c.pending) return `<div class="sc-check wait" data-ch="${ch}"><span class="ic"></span><div><div class="t">${t}</div><div class="q">Checking…</div></div></div>`;
      const [st, q] = U.channelState(ch, c.decision);
      return `<div class="sc-check ${st === "na" ? "" : st}" data-ch="${ch}"><span class="ic">${st === "good" ? "✓" : st === "risk" ? "!" : "–"}</span><div><div class="t">${t}</div><div class="q">${esc(q)}</div></div></div>`;
    }).join("");
  }

  function cardHTML(c) {
    const k = kind(c), d = c.decision, t = c.txn;
    const by = t.channel === "agent" ? `<span class="pill agent">${esc(c.agent || "Unsigned agent")} · AI agent</span>` : `<span class="pill">You · internet banking</span>`;
    const verdict = c.pending
      ? `<div class="sd-verdict"><div class="gauge shimmer" style="background:none"></div><div style="flex:1"><div class="act">Checking…</div><div class="sub">Actor · Authority · Intent</div></div></div>`
      : `<div class="sd-verdict ${k}"><div class="gauge" style="--v:${d.trust_score};--gc:${COL[k][0]}"><span>${d.trust_score}</span></div>
          <div><div class="act">${esc(U.ACT[k])}</div><div class="sub">Trust ${d.trust_score}/100 · risk ${U.pct(d.p_fraud)} · ${Number(d.latency_ms).toFixed(0)} ms</div></div></div>`;
    const reasons = c.pending ? "" : (d.reason_codes || []).filter((r) => r[0] !== "C").slice(0, c.approval ? 2 : 3)
      .map((r) => `<li>${esc(U.splitReason(r)[1])}</li>`).join("");
    const front = `<div class="sc-face sc-front"><div class="sc-band"></div>
      <div class="sc-top"><span class="brand"><img src="/static/img/sutradhar.svg" alt=""> Sutradhar</span><span class="when">${U.when(t.created_at)}</span></div>
      <div class="sc-amt">${money(t.amount)}</div>
      <div class="sc-payee">to <b>${esc(payeeName(c))}</b> <span class="mono">${U.reveal(t.vpa)}</span></div>
      <div class="sc-by">${by}</div>
      ${verdict}
      <div class="sc-checks">${checks(c)}</div>
      <ul class="sc-reasons">${reasons}</ul>
      <div class="sc-out">${outcome(c)}</div>
      <div class="sc-foot"><span>${d ? "Ref " + esc(d.decision_id) : "Screening before any money moves"}</span>${d ? `<button class="sc-flip" type="button" data-flip>Details ↻</button>` : ""}</div></div>`;
    const back = d ? `<div class="sc-face sc-back"><div class="sc-top"><span class="brand" style="color:#fff"><img src="/static/img/sutradhar.svg" alt=""> Decision record</span><span class="when">${U.when(d.ts)}</span></div>
      <h3>${money(t.amount)} to ${esc(payeeName(c))} · ${esc(U.ACT[k])}</h3>
      ${U.reasonsHTML(d.reason_codes)}
      <dl><dt>Reference</dt><dd class="mono">${esc(d.decision_id)}</dd><dt>Payment</dt><dd class="mono">${esc(t.id)}</dd>
        <dt>Status</dt><dd>${esc(U.label(U.STATUS, t.status))}</dd><dt>Requested by</dt><dd>${t.channel === "agent" ? esc(c.agent || "Unsigned agent") + " (AI agent)" : "You, internet banking"}</dd>
        <dt>Decided in</dt><dd>${Number(d.latency_ms).toFixed(1)} ms · ${esc(U.modelLabel(d.model))}</dd></dl>
      <div class="sc-foot"><span>Kept by ExampleBank. The requester sees only the outcome.</span><button class="sc-flip" type="button" data-flip>Front ↻</button></div></div>` : "";
    return `<div class="sc-inner">${front}${back}</div>`;
  }

  function makeEl(c, i) {
    const el = document.createElement("article");
    el.className = "scard " + kind(c);
    el.dataset.i = i; el.dataset.state = c.pending ? "pending" : "done";
    el.innerHTML = cardHTML(c);
    return el;
  }

  // ------------------------------------------------------------------ carousel
  function place(el, k) {
    const a = Math.abs(k), s = Math.sign(k), narrow = innerWidth < 760;
    const x = a === 0 ? 0 : s * ((narrow ? 120 : 270) + (a - 1) * (narrow ? 40 : 105));
    const sc = 1 - Math.min(a, 4) * 0.11, ry = -s * Math.min(a, 3) * 12, z = -a * 140;
    return { transform: `translate3d(${x}px,0,${z}px) rotateY(${ry}deg) scale(${sc})`, opacity: a > 4 ? 0 : 1 - a * 0.16, blur: a ? Math.min(a, 3) * 1.4 : 0, z: 100 - a };
  }
  function layout() {
    els.forEach((el, i) => {
      const p = place(el, i - focus);
      el.style.transform = p.transform; el.style.opacity = p.opacity; el.style.filter = p.blur ? `blur(${p.blur}px) brightness(.97)` : "none";
      el.style.zIndex = p.z; el.style.pointerEvents = p.opacity > 0 ? "auto" : "none";
      el.classList.toggle("front", i === focus);
      if (i !== focus) el.classList.remove("flipped");
    });
    $("sd-count").textContent = cards.length ? `${focus + 1} of ${cards.length}` : "";
    $("sd-prev").disabled = focus <= 0; $("sd-next").disabled = focus >= cards.length - 1;
  }
  function build() {
    ring.innerHTML = ""; els = cards.map((c, i) => makeEl(c, i));
    els.forEach((el) => { el.classList.add("no-anim"); ring.appendChild(el); });
    layout();
    els.forEach((el) => el.getBoundingClientRect());
    requestAnimationFrame(() => els.forEach((el) => el.classList.remove("no-anim")));
  }
  function go(i) { if (i < 0 || i >= cards.length) return; focus = i; layout(); }

  function deckRect() {
    const m = stack.firstElementChild; return (m || deck).getBoundingClientRect();
  }
  function flyFrom(el) {
    const from = deckRect(), to = el.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (to.left + to.width / 2), dy = from.top + from.height / 2 - (to.top + to.height / 2);
    const s = from.width / to.width;
    return `translate3d(${dx}px,${dy}px,0) rotate(-6deg) scale(${s})`;
  }

  function open(i = 0) {
    if (isOpen) { go(i); return; }
    isOpen = true; focus = Math.max(0, Math.min(i, cards.length - 1));
    stage.classList.add("open"); stage.setAttribute("aria-hidden", "false"); document.body.classList.add("stage-open");
    document.body.style.overflow = "hidden";
    build();
    const front = els[focus];
    if (front) {
      const fin = place(front, 0).transform;
      front.animate([{ transform: flyFrom(front), opacity: 0.7, borderRadius: "16px" }, { transform: fin, opacity: 1 }], { duration: 700, easing: EASE });
      els.forEach((el, j) => {
        if (j === focus) return;
        const p = place(el, j - focus);
        el.animate([{ transform: p.transform + " translateX(" + (j > focus ? 260 : -260) + "px)", opacity: 0 }, { transform: p.transform, opacity: p.opacity }],
          { duration: 650, delay: 120 + Math.abs(j - focus) * 60, easing: EASE, fill: "backwards" });
      });
    }
    requestAnimationFrame(() => stage.classList.add("shown"));
  }

  function close() {
    if (!isOpen || busy) return;
    busy = true;
    const front = els[focus];
    stage.classList.remove("shown");
    if (front) front.animate([{ transform: front.style.transform, opacity: 1 }, { transform: flyFrom(front), opacity: 0.2 }], { duration: 480, easing: "cubic-bezier(.5,0,.75,0)", fill: "forwards" });
    els.forEach((el, j) => { if (j !== focus) el.animate([{ opacity: el.style.opacity }, { opacity: 0 }], { duration: 260, fill: "forwards" }); });
    setTimeout(() => {
      stage.classList.remove("open"); stage.setAttribute("aria-hidden", "true"); document.body.classList.remove("stage-open");
      document.body.style.overflow = ""; ring.innerHTML = ""; els = []; isOpen = false; busy = false;
      cards = cards.filter((c) => !c.pending || c.keep);
      renderStack(); deck.classList.remove("dealing"); void deck.offsetWidth; deck.classList.add("dealing");
      const f = onClose; onClose = null; if (f) f();
    }, 470);
  }

  // ------------------------------------------------------------------ data in and out
  function replace(c) {
    const i = cards.findIndex((x) => key(x) === key(c));
    if (i >= 0) cards[i] = c; else cards.unshift(c);
    if (isOpen) {
      const id = els[focus] && cards[focus] ? key(cards[focus]) : null;
      if (i >= 0 && els[i]) { const el = makeEl(c, i); el.style.cssText = els[i].style.cssText; el.className = els[i].className.replace(/\b(allow|step_up|hold|block|pending)\b/, kind(c)); ring.replaceChild(el, els[i]); els[i] = el; }
      else { if (i < 0 && id) focus += 1; build(); }
    }
    renderStack();
  }
  async function refresh(tid) {
    try { const c = await (await fetch(`/api/checks/${tid}`, { credentials: "same-origin" })).json(); if (c && c.txn) replace(c); } catch (e) {}
  }

  function showToast(c) {
    const k = kind(c);
    toast.innerHTML = `<b>${esc(c.agent ? c.agent + " asked to pay" : "New payment")} ${money(c.txn.amount)}</b>to ${esc(payeeName(c))} · <span style="color:${COL[k][1]}">${esc(U.ACT[k])}</span>`;
    toast.classList.add("on"); toast.onclick = () => { toast.classList.remove("on"); open(0); };
    clearTimeout(showToast.t); showToast.t = setTimeout(() => toast.classList.remove("on"), 5200);
  }

  // Money another customer sent: a toast, and the balance on screen goes up.
  function received(c) {
    toast.innerHTML = `<b>${esc(c.from)} sent you ${money(c.amount)}</b>Credited to your savings account`;
    toast.classList.add("on", "in"); toast.onclick = () => { location.href = "/statement"; };
    clearTimeout(showToast.t); showToast.t = setTimeout(() => toast.classList.remove("on", "in"), 6500);
    const inr = (v) => "₹" + Number(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const bal = document.getElementById("balance"), from = document.getElementById("from-bal");
    if (bal) { bal.textContent = bal.hasAttribute("data-compact") && window.EB_FMT ? EB_FMT.compact(c.balance) : inr(c.balance); bal.classList.remove("bump"); void bal.offsetWidth; bal.classList.add("bump"); }
    if (from) from.textContent = inr(c.balance);
  }

  // A payment the customer just submitted: the card comes forward and fills in as Sutradhar decides.
  function begin(info) {
    const c = { pending: true, tmp: "tmp-" + Date.now(), keep: false, decision: null, approval: null, agent: null,
      txn: { id: "", amount: info.amount, vpa: info.vpa, channel: "browser", created_at: Date.now() / 1000, status: "scoring" } };
    cards.unshift(c);
    if (isOpen) { build(); go(0); } else open(0);
    return c;
  }
  function resolve(c, r) {
    Object.assign(c, { pending: false, keep: true, decision: r.decision, txn: r.txn, approval: r.approval && r.approval.status === "pending" ? r.approval : null });
    local.add(r.txn.id);
    const dup = cards.findIndex((x) => x !== c && x.txn && x.txn.id === r.txn.id);
    if (dup >= 0) { cards.splice(dup, 1); if (isOpen) { els[dup].remove(); els.splice(dup, 1); if (focus > dup) focus -= 1; els.forEach((e, j) => e.dataset.i = j); layout(); } }
    const i = cards.indexOf(c), old = els[i];
    if (!old) { renderStack(); return; }
    const el = makeEl(c, i); el.style.cssText = old.style.cssText; el.className = old.className.replace("pending", kind(c)); el.dataset.state = "revealing";
    const checksEls = [...el.querySelectorAll(".sc-check")], finals = checksEls.map((x) => [x.className, x.innerHTML]);
    checksEls.forEach((x) => { x.className = "sc-check wait"; x.querySelector(".q").textContent = "Checking…"; x.querySelector(".ic").textContent = ""; });
    const v = el.querySelector(".sd-verdict"), rest = [el.querySelector(".sc-reasons"), el.querySelector(".sc-out")];
    v.style.visibility = "hidden"; rest.forEach((x) => x.style.opacity = 0);
    ring.replaceChild(el, old); els[i] = el;
    checksEls.forEach((x, j) => setTimeout(() => { x.className = finals[j][0] + " reveal"; x.innerHTML = finals[j][1]; }, 220 + j * 260));
    setTimeout(() => { v.style.visibility = "visible"; v.classList.add("stamp"); el.dataset.state = "done"; }, 220 + 3 * 260);
    setTimeout(() => rest.forEach((x) => { x.style.transition = "opacity .5s"; x.style.opacity = 1; }), 220 + 3 * 260 + 250);
    renderStack();
  }
  function fail(c, msg) {
    c.error = msg; c.pending = false; c.decision = c.decision || null;
    const i = cards.indexOf(c);
    if (els[i]) els[i].querySelector(".sc-out").innerHTML = outcome(c);
    if (els[i]) { const v = els[i].querySelector(".sd-verdict .act"); if (v) v.textContent = "Not sent"; }
  }

  async function confirm(c, decision, el) {
    const msg = el.querySelector(".sc-out .msg");
    try {
      const body = { decision };
      if (decision === "approve") {
        const rec = await localKey();
        if (!rec) { msg.innerHTML = 'No security key in this browser. <a href="/device?next=/approvals">Register one</a>.'; return; }
        const ch = await api(`/api/approvals/${c.approval.id}/challenge`);
        const s = await SecurityKey.sign(ME, ch.message);
        body.kid = s.kid; body.signature = s.signature;
      }
      await api(`/api/approvals/${c.approval.id}`, body);
      await refresh(c.txn.id);
    } catch (e) { msg.textContent = e.message; }
  }

  // ------------------------------------------------------------------ input
  deck.addEventListener("click", () => open(0));
  stage.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) { close(); return; }
    const el = e.target.closest(".scard"); if (!el) return;
    const i = els.indexOf(el);
    if (i !== focus) { go(i); return; }
    const act = e.target.closest("[data-act]");
    if (act) { confirm(cards[i], act.dataset.act, el); return; }
    if (e.target.closest("a, button:not([data-flip]), input")) return;
    if (cards[i].decision) el.classList.toggle("flipped");
  });
  $("sd-prev").onclick = (e) => { e.stopPropagation(); go(focus - 1); };
  $("sd-next").onclick = (e) => { e.stopPropagation(); go(focus + 1); };
  document.addEventListener("keydown", (e) => {
    if (!isOpen) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowRight") go(focus + 1);
    else if (e.key === "ArrowLeft") go(focus - 1);
    else if ((e.key === "Enter" || e.key === " ") && els[focus] && cards[focus].decision && !e.target.closest("button, a, input")) { e.preventDefault(); els[focus].classList.toggle("flipped"); }
  });
  let px = null;
  ring.addEventListener("pointerdown", (e) => { px = e.clientX; });
  ring.addEventListener("pointerup", (e) => { if (px == null) return; const dx = e.clientX - px; px = null; if (Math.abs(dx) > 60) go(focus + (dx < 0 ? 1 : -1)); });
  ring.addEventListener("wheel", (e) => { if (Math.abs(e.deltaX) > 30 && !ring.dataset.w) { ring.dataset.w = 1; go(focus + (e.deltaX > 0 ? 1 : -1)); setTimeout(() => delete ring.dataset.w, 350); } }, { passive: true });

  // ------------------------------------------------------------------ live: agents paying for this customer
  (function connect() {
    const ws = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/sutradhar/ws");
    ws.onmessage = (m) => {
      const { kind: k, data } = JSON.parse(m.data);
      if (k === "credit" && data.principal_id === (typeof MY_ID !== "undefined" ? MY_ID : "")) { received(data); return; }
      const t = data && data.txn;
      if (!t || t.principal_id !== (typeof MY_ID !== "undefined" ? MY_ID : "")) return;
      if (k === "decision" && !local.has(t.id) && !(t.channel !== "agent" && cards.some((c) => c.pending))) {
        fetch(`/api/checks/${t.id}`, { credentials: "same-origin" }).then((r) => r.json()).then((c) => { if (c && c.txn) { replace(c); showToast(c); deck.classList.remove("dealing"); void deck.offsetWidth; deck.classList.add("dealing"); } });
      } else if (k === "txn") refresh(t.id);
    };
    ws.onclose = () => setTimeout(connect, 2000);
  })();

  fetch("/api/checks", { credentials: "same-origin" }).then((r) => r.json()).then((r) => {
    const pend = cards.filter((c) => c.pending);
    cards = pend.concat(r.cards || []); renderStack();
  }).catch(renderStack);
  renderStack();

  window.SutradharDeck = { open, close, begin, resolve, fail, refresh, set onClose(f) { onClose = f; } };
})();
