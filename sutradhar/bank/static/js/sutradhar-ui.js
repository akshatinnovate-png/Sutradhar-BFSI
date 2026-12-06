/* Renders a Sutradhar decision in the interstitial that sits between the requester and the bank. */
(function () {
  const ACT = { allow: "Allowed", step_up: "Confirmation needed", hold: "Held for review", block: "Blocked" };
  const CLS = { human: "Human", scripted_bot: "Scripted bot", llm_agent: "AI agent", unknown_agent: "Unsigned agent" };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const gaugeColour = (v) => (v >= 80 ? "var(--ok)" : v >= 50 ? "var(--warn)" : "var(--bad)");

  function channelState(ch, d) {
    if (ch === "authority" && d.channels.authority.status === "not_applicable") return ["na", "Logged-in customer; no delegation involved"];
    const lo = d.channels[ch].log_odds;
    const txt = {
      actor: () => (CLS[d.agent_class] || d.agent_class) + (d.channels.actor.interim ? " (interim rules)" : " (signed)"),
      authority: () => ({ within_mandate: "Inside the signed mandate", mandate_breach: "Mandate breached", no_mandate: "No mandate presented", rejected: "Signature or mandate rejected" }[d.channels.authority.status] || d.channels.authority.status),
      intent: () => (d.channels.intent.lookalike_of ? "Lookalike payee" : d.channels.intent.previous_payments ? `Known payee (${d.channels.intent.previous_payments} payments)` : "New payee"),
    }[ch]();
    if (ch === "authority" && d.channels.authority.status === "rejected") return ["risk", txt];
    return [lo > 0.01 ? "risk" : "good", txt];
  }

  function reasonsHTML(list) {
    return '<ul class="reasons">' + list.map((r) => `<li data-k="${esc(r[0])}">${esc(r)}</li>`).join("") + "</ul>";
  }

  function render(root, d) {
    for (const ch of ["actor", "authority", "intent"]) {
      const el = root.querySelector(`[data-ch=${ch}]`);
      const [state, text] = channelState(ch, d);
      el.className = "sd-check " + state;
      el.querySelector(".q").textContent = text;
    }
    const v = d.trust_score;
    root.querySelector(".sd-result").innerHTML = `
      <div class="sd-verdict ${d.action}">
        <div class="gauge" style="--v:${v};--gc:${gaugeColour(v)}"><span>${v}</span></div>
        <div><div class="act">${ACT[d.action]}</div>
          <div class="small muted">Trust score ${v}/100 · fraud probability ${(d.p_fraud * 100).toFixed(3)}% · decided in ${d.latency_ms} ms</div></div>
      </div>
      <h3>Why</h3>${reasonsHTML(d.reason_codes)}
      <p class="small muted" style="margin-top:.6rem">Decision ${esc(d.decision_id)} · model ${esc(d.model)}</p>`;
  }

  function pending(root) {
    root.querySelectorAll(".sd-check").forEach((el) => { el.className = "sd-check pending"; el.querySelector(".q").textContent = "Checking…"; });
    root.querySelector(".sd-result").innerHTML = "";
  }
  // Non-ASCII characters in a payee handle are shown highlighted with their code point (homoglyphs).
  function reveal(text) {
    return Array.from(String(text || "")).map((ch) => ch.charCodeAt(0) < 128 ? esc(ch)
      : `<mark title="U+${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}" style="background:#fde68a;border-radius:3px;padding:0 2px">${esc(ch)}<sub>U+${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}</sub></mark>`).join("");
  }
  window.SutradharUI = { render, pending, reasonsHTML, ACT, CLS, esc, gaugeColour, reveal };
})();
