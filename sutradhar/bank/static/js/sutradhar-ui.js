/* Renders a Sutradhar decision in the interstitial that sits between the requester and the bank,
   and holds the shared display vocabulary (labels, percentages, times) for every Sutradhar page. */
(function () {
  const F = window.SD_FMT || {};
  const ACT = { allow: "Allowed", step_up: "Confirmation needed", hold: "Held for review", block: "Blocked" };
  const CLS = Object.assign({ human: "Human", scripted_bot: "Scripted bot", llm_agent: "AI agent", unknown_agent: "Unsigned agent" }, F.actor || {});
  const STATUS = F.status || {};
  const FAMILIES = F.families || {};
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const gaugeColour = (v) => (v >= 80 ? "var(--ok)" : v >= 50 ? "var(--warn)" : "var(--bad)");

  /* 0.92325 -> "92.3%"; never "100.000%" or "0.000%". */
  function pct(p, digits = 1) {
    const v = Number(p) * 100, floor = Math.pow(10, -digits);
    if (!isFinite(v)) return "–";
    if (v < floor) return "<" + floor.toFixed(digits) + "%";
    if (v > 100 - floor) return ">" + (100 - floor).toFixed(digits) + "%";
    return v.toFixed(digits) + "%";
  }
  /* Percentage-point change, signed. */
  const pp = (d) => { const v = Number(d) * 100; return Math.abs(v) < 0.05 ? "no change" : (v > 0 ? "+" : "−") + Math.abs(v).toFixed(1) + " pts"; };
  /* Unix seconds -> "14:19:35" (24 h, as on the bank's statements). */
  const clock = (ts) => new Date((ts || Date.now() / 1000) * 1000).toLocaleTimeString("en-GB", { hour12: false });
  const when = (ts) => new Date(ts * 1000).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
  const label = (map, k) => (k == null ? "–" : map[k] || String(k).replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()));
  const plural = (n, one, many) => `${Number(n || 0).toLocaleString("en-IN")} ${n === 1 ? one : many || one + "s"}`;
  const modelLabel = (v) => {
    v = String(v || "");
    if (v.startsWith("interim")) return "Interim expert rules";
    const m = v.match(/^lgbm-(\d{4})(\d{2})(\d{2})/);
    if (m) return `LightGBM fusion · trained ${+m[3]} ${"Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[+m[2] - 1]} ${m[1]}`;
    return v || "–";
  };

  function splitReason(r) {
    const s = String(r), i = s.indexOf(":"), code = i > 0 ? s.slice(0, i) : "";
    if (!code || code.length > 4 || !/^[A-Z]/.test(code)) return ["", s];
    const rest = s.slice(i + 1).replace(/\s*\[SHAP [^\]]*\]\s*$/, "").trim();
    return [code, rest.charAt(0).toUpperCase() + rest.slice(1)];
  }

  function channelState(ch, d) {
    if (ch === "authority" && d.channels.authority.status === "not_applicable") return ["na", "Logged-in customer; no delegation involved"];
    const lo = d.channels[ch].log_odds;
    const txt = {
      actor: () => (CLS[d.agent_class] || d.agent_class) + (d.channels.actor.interim ? " (interim rules)" : d.channel === "agent" ? " (signed request)" : " (behaviour)"),
      authority: () => ({ within_mandate: "Inside the signed mandate", mandate_breach: "Mandate breached", no_mandate: "No mandate presented", rejected: "Signature or mandate rejected" }[d.channels.authority.status] || label({}, d.channels.authority.status)),
      intent: () => (d.channels.intent.lookalike_of ? "Lookalike payee" : d.channels.intent.previous_payments ? `Known payee (${plural(d.channels.intent.previous_payments, "payment")})` : "New payee"),
    }[ch]();
    if (ch === "authority" && d.channels.authority.status === "rejected") return ["risk", txt];
    return [lo > 0.01 ? "risk" : "good", txt];
  }

  function reasonsHTML(list) {
    return '<ul class="reasons">' + (list || []).map((r) => {
      const [code, text] = splitReason(r);
      return `<li data-k="${esc(code[0] || "")}">${code ? `<span class="rc" title="${esc(FAMILIES[code[0]] || "")}">${esc(code)}</span>` : ""}<span>${esc(text)}</span></li>`;
    }).join("") + "</ul>";
  }

  function render(root, d) {
    for (const ch of ["actor", "authority", "intent"]) {
      const el = root.querySelector(`[data-ch=${ch}]`);
      const [state, text] = channelState(ch, d);
      el.className = "sd-check " + state;
      el.querySelector(".q").textContent = text;
    }
    const v = d.trust_score, title = root.querySelector("#sd-title");
    if (title) title.textContent = "Sutradhar has checked this payment";
    root.querySelector(".sd-result").innerHTML = `
      <div class="sd-verdict ${d.action}">
        <div class="gauge" style="--v:${v};--gc:${gaugeColour(v)}"><span>${v}</span></div>
        <div><div class="act">${ACT[d.action]}</div>
          <div class="small muted">Trust score ${v} / 100 · estimated fraud risk ${pct(d.p_fraud)} · decided in ${Number(d.latency_ms).toFixed(0)} ms</div></div>
      </div>
      <h3>Why</h3>${reasonsHTML(d.reason_codes)}
      <p class="small muted sd-ref">Reference <span class="mono">${esc(d.decision_id)}</span> · ${esc(modelLabel(d.model))}</p>`;
  }

  function pending(root) {
    const title = root.querySelector("#sd-title"); if (title) title.textContent = "Sutradhar is checking this payment";
    root.querySelectorAll(".sd-check").forEach((el) => { el.className = "sd-check pending"; el.querySelector(".q").textContent = "Checking…"; });
    root.querySelector(".sd-result").innerHTML = "";
  }
  // Non-ASCII characters in a payee handle are shown highlighted with their code point (homoglyphs).
  function reveal(text) {
    return Array.from(String(text || "")).map((ch) => ch.charCodeAt(0) < 128 ? esc(ch)
      : `<mark class="glyph" title="U+${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}">${esc(ch)}<sub>U+${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}</sub></mark>`).join("");
  }
  window.SutradharUI = { render, pending, reasonsHTML, splitReason, channelState, ACT, CLS, STATUS, FAMILIES, esc, gaugeColour, reveal,
    pct, pp, clock, when, label, plural, modelLabel };
})();
