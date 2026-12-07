/* Overview: spending-vs-budget chart, counters, goals. */
(function () {
  const D = window.DASH, chart = document.getElementById("chart");
  const compact = (v) => {
    const a = Math.abs(v), s = v < 0 ? "−" : "";
    if (a >= 1e7) return s + "₹" + (a / 1e7).toFixed(a >= 1e8 ? 0 : 2) + " Cr";
    if (a >= 1e5) return s + "₹" + (a / 1e5).toFixed(2) + " L";
    if (a >= 1e3) return s + "₹" + (a / 1e3).toFixed(1) + "K";
    return s + "₹" + Math.round(a);
  };
  const full = (v) => (v < 0 ? "−" : "") + "₹" + Math.round(Math.abs(v)).toLocaleString("en-IN");
  window.EB_FMT = { compact, full };
  const NS = "http://www.w3.org/2000/svg";
  const el = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };

  function smooth(pts) {
    if (pts.length < 2) return "";
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2, t = 0.18;
      d += ` C${p1[0] + (p2[0] - p0[0]) * t},${p1[1] + (p2[1] - p0[1]) * t} ${p2[0] - (p3[0] - p1[0]) * t},${p2[1] - (p3[1] - p1[1]) * t} ${p2[0]},${p2[1]}`;
    }
    return d;
  }

  function draw(range) {
    const n = { "1W": 7, "1M": 30, "3M": 90 }[range], days = D.days.slice(-n);
    const W = chart.clientWidth, H = chart.clientHeight, L = 58, R = 6, T = 14, B = 34;
    const maxUp = Math.max(D.budget, ...days.map((d) => d.net)), maxDn = Math.min(maxUp * 0.75, Math.max(1, ...days.map((d) => -d.net)));
    const zero = T + (H - T - B) * (maxUp / (maxUp + maxDn)), sc = (zero - T) / maxUp;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Daily spending against budget" });
    [0, 0.25, 0.5, 0.75, 1].forEach((f) => {
      const y = zero - f * maxUp * sc, t = el("text", { x: 0, y: y + 4, class: "ylab" });
      t.textContent = f === 0 ? "₹0" : compact(f * maxUp); svg.appendChild(t);
    });
    const slot = (W - L - R) / days.length, bw = Math.max(2, Math.min(14, slot * 0.62));
    const tip = document.createElement("div"); tip.className = "tip";
    days.forEach((d, i) => {
      const x = L + i * slot + (slot - bw) / 2, h = Math.min(Math.abs(d.net) * sc, d.net >= 0 ? zero - T : H - B - zero);
      const r = el("rect", { x, width: bw, rx: Math.min(2, bw / 3), y: d.net >= 0 ? zero - h : zero, height: Math.max(1, h),
        fill: d.net >= 0 ? "#4c9a7a" : "#b8585d", class: "bar " + (d.net >= 0 ? "up" : "dn") });
      r.style.transitionDelay = (i * (600 / days.length)) + "ms";
      r.addEventListener("mouseenter", () => {
        tip.innerHTML = `<b>${d.label}</b> · spent ${full(d.spent)} · ${d.net >= 0 ? full(d.net) + " under" : full(-d.net) + " over"} budget`;
        tip.style.left = (x + bw / 2) + "px"; tip.style.top = (d.net >= 0 ? zero - h : zero) + "px"; tip.classList.add("on");
      });
      r.addEventListener("mouseleave", () => tip.classList.remove("on"));
      svg.appendChild(r);
    });
    const step = Math.ceil(days.length / 7);
    days.forEach((d, i) => { if (i % step === 0 || (n === 7)) { const t = el("text", { x: L + i * slot + slot / 2, y: H - 8, class: "xlab" }); t.textContent = d.label; svg.appendChild(t); } });
    // Cumulative position against budget, on its own scale.
    let c = 0; const cum = days.map((d) => (c += d.net));
    const lo = Math.min(...cum, 0), hi = Math.max(...cum, 1);
    const pts = cum.map((v, i) => [L + i * slot + slot / 2, T + 10 + (H - T - B - 20) * (1 - (v - lo) / (hi - lo || 1))]);
    const path = el("path", { d: smooth(pts), class: "line" }); svg.appendChild(path);
    chart.innerHTML = ""; chart.appendChild(svg); chart.appendChild(tip);
    const len = path.getTotalLength(); path.style.strokeDasharray = len; path.style.strokeDashoffset = len;
    chart.classList.add("pre");
    requestAnimationFrame(() => requestAnimationFrame(() => { chart.classList.remove("pre"); path.style.strokeDashoffset = 0; }));
    const total = days.reduce((a, d) => a + d.net, 0);
    countTo(document.getElementById("hero-big"), Math.abs(total), (v) => (total >= 0 ? "+" : "−") + compact(v));
    document.getElementById("hero-sub").textContent = `${total >= 0 ? "under" : "over"} budget over the last ${n === 7 ? "week" : n === 30 ? "month" : "3 months"} · daily budget ${full(D.budget)}`;
  }

  function countTo(node, target, fmt, ms = 1100) {
    const t0 = performance.now();
    (function tick(t) {
      const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      node.textContent = fmt(target * e);
      if (k < 1) requestAnimationFrame(tick);
    })(t0);
  }

  document.querySelectorAll("[data-count]").forEach((n) => {
    const v = parseFloat(n.dataset.count); countTo(n, v, n.hasAttribute("data-compact") ? compact : full);
  });
  document.querySelectorAll("#range button").forEach((b) => b.onclick = () => {
    document.querySelectorAll("#range button").forEach((x) => x.classList.toggle("on", x === b)); draw(b.dataset.r);
  });
  let rt; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => draw(document.querySelector("#range .on").dataset.r), 150); });
  draw("1M");
  requestAnimationFrame(() => document.body.classList.add("ready"));

  // Goals added here are kept in this browser only.
  const KEY = "eb-goals-" + (typeof ME !== "undefined" ? ME : ""), list = document.getElementById("goals"), form = document.getElementById("goal-form"), btn = document.getElementById("goal-btn");
  const addGoal = (g, animate) => {
    list.insertAdjacentHTML("beforeend", `<div class="goal${animate ? " rise" : ""}"><span class="gico g${list.children.length % 4}"><svg><use href="#i-shield"/></svg></span>
      <div class="gbody"><div class="gname">${SutradharUI.esc(g.name)}</div><div class="meter"><i style="--w:0%"></i></div>
      <div class="gnums"><span>₹0 / ${full(g.target)}</span><span>0%</span></div></div></div>`);
  };
  try { JSON.parse(localStorage.getItem(KEY) || "[]").forEach((g) => addGoal(g)); } catch (e) {}
  btn.onclick = () => {
    if (form.classList.contains("hidden")) { form.classList.remove("hidden"); btn.textContent = "Save goal"; document.getElementById("goal-name").focus(); return; }
    const name = document.getElementById("goal-name").value.trim(), target = parseFloat(document.getElementById("goal-target").value.replace(/[^\d.]/g, ""));
    if (!name || !(target > 0)) { document.getElementById("goal-name").focus(); return; }
    const goals = JSON.parse(localStorage.getItem(KEY) || "[]"); goals.push({ name, target }); localStorage.setItem(KEY, JSON.stringify(goals));
    addGoal({ name, target }, true); form.reset(); form.classList.add("hidden"); btn.textContent = "Add new goal";
  };
  form.onsubmit = (e) => { e.preventDefault(); btn.click(); };
})();
