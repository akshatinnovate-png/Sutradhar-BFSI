"""Actor channel (F10-F13): who is clicking?

Three feature tiers, all computed from the privacy-safe event stream:
  1. Automation artefacts (F10): untrusted events, WebDriver/headless hints, teleport clicks,
     values set without keystrokes, no interaction at all.
  2. Motor-law conformance (F11): a per-session Fitts's-law fit (movement time against
     log2(D/W + 1)), a Hick-Hyman fit (decision time against log2(choices + 1)), typing
     structure (inter-key interval against QWERTY key distance), path shape, and a
     cross-channel coherence score: one motor speed should explain pointer, typing and
     scrolling together. Mimicry tools fake each channel separately.
  3. Think-act rhythm (F12): pauses before actions regressed on the page's machine-readable
     token count and on its visible word count. Humans track the second; LLM agents track
     the first. Perception probes vary dom_tokens per page view independently of visible
     words, which is what makes the two slopes separately identifiable.
"""
from __future__ import annotations

import bisect
import math
from dataclasses import dataclass, field

import numpy as np

TELEPORT_WINDOW_MS = 300
PATH_GAP_MS = 400
ACTION_TYPES = ("click", "keydown")

# Population norms for humans (used only to standardise channel speeds for coherence).
HUMAN_NORMS = {"fitts_tp": (4.5, 1.6), "type_rate": (5.0, 1.8), "scroll_rate": (1.2, 0.8)}

FEATURES = [
    "n_events", "untrusted_ratio", "webdriver", "headless_ua", "no_interaction",
    "pointer_moves", "pointer_event_rate_hz", "clicks", "mouse_clicks", "touch_clicks", "keyboard_clicks",
    "teleport_ratio", "programmatic_ratio", "pasted_ratio", "keystrokes",
    "keystroke_iki_ms_median", "keystroke_iki_cv", "iki_keydist_slope", "iki_keydist_r",
    "fitts_n", "fitts_slope_ms_per_bit", "fitts_r2", "fitts_tp",
    "path_straightness", "overshoot_rate", "velocity_peak_pos",
    "hick_n", "hick_slope_ms_per_bit", "hick_r2",
    "think_n", "think_dom_slope", "think_dom_r", "think_vis_r", "think_dom_minus_vis",
    "pause_cv", "burst_ratio", "coherence_gap", "scroll_events",
]

READABLE = {
    "untrusted_ratio": "A1", "webdriver": "A1", "headless_ua": "A1", "teleport_ratio": "A2",
    "programmatic_ratio": "A3", "no_interaction": "A4", "fitts_r2": "A5", "fitts_slope_ms_per_bit": "A5",
    "hick_r2": "A5", "iki_keydist_r": "A5", "path_straightness": "A5", "think_dom_minus_vis": "A6",
    "think_dom_r": "A6", "coherence_gap": "A7", "burst_ratio": "A6", "pause_cv": "A6",
}


@dataclass
class ActorResult:
    agent_class: str
    features: dict
    codes: list[str] = field(default_factory=list)
    evidence: str = "browser"
    interim: bool = True
    probs: dict | None = None
    prediction_set: list[str] | None = None
    ood: dict | None = None


def _linfit(x: list[float], y: list[float]) -> tuple[float | None, float | None, float | None]:
    """(slope, intercept, r) or Nones when underdetermined."""
    if len(x) < 3:
        return None, None, None
    xa, ya = np.asarray(x, float), np.asarray(y, float)
    if np.ptp(xa) == 0 or np.ptp(ya) == 0:
        return None, None, 0.0
    b, a = np.polyfit(xa, ya, 1)
    r = float(np.corrcoef(xa, ya)[0, 1])
    return float(b), float(a), r


def _movements(events: list[dict]) -> list[dict]:
    """Pointer movements that end in a click: start, end, duration, path length, samples."""
    out, path = [], []
    for e in events:
        typ, p = e.get("type"), e.get("pointer") or {}
        if typ == "pointermove" and p.get("type") in ("mouse", "pen") and p.get("x") is not None:
            if path and e["t"] - path[-1]["t"] > PATH_GAP_MS:
                path = []
            path.append(e)
        elif typ == "click":
            box = e.get("target_box") or {}
            ep = e.get("pointer") or {}
            if path and ep.get("x") is not None:
                pts = [(q["pointer"]["x"], q["pointer"]["y"], q["t"]) for q in path] + [(ep["x"], ep["y"], e["t"])]
                out.append({"pts": pts, "w": min(box.get("w") or 0, box.get("h") or 0), "box": box})
            path = []
    return out


def _motor(events: list[dict]) -> dict:
    xs, ys, straight, overs, peaks, tps = [], [], [], [], [], []
    for m in _movements(events):
        pts = m["pts"]
        (x0, y0, t0), (x1, y1, t1) = pts[0], pts[-1]
        d = math.hypot(x1 - x0, y1 - y0)
        mt = t1 - t0
        if d < 8 or mt <= 0:
            continue
        length = sum(math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) for i in range(len(pts) - 1))
        straight.append(d / length if length else 1.0)
        if len(pts) >= 4:
            # overshoot: the path passes beyond the end point along the movement axis
            ux, uy = (x1 - x0) / d, (y1 - y0) / d
            proj = [(px - x0) * ux + (py - y0) * uy for px, py, _ in pts]
            overs.append(1.0 if max(proj) > d + 4 else 0.0)
            v = [math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) / max(pts[i + 1][2] - pts[i][2], 1)
                 for i in range(len(pts) - 1)]
            peaks.append(int(np.argmax(v)) / max(len(v) - 1, 1))
        if m["w"] > 0:
            idx = math.log2(d / m["w"] + 1)
            xs.append(idx)
            ys.append(mt)
            tps.append(idx / (mt / 1000))
    slope, _, r = _linfit(xs, ys)
    return {
        "fitts_n": len(xs),
        "fitts_slope_ms_per_bit": slope,
        "fitts_r2": (r * r) if r is not None else None,
        "fitts_tp": float(np.median(tps)) if tps else None,
        "path_straightness": float(np.mean(straight)) if straight else None,
        "overshoot_rate": float(np.mean(overs)) if overs else None,
        "velocity_peak_pos": float(np.mean(peaks)) if peaks else None,
    }


def _actions(events: list[dict]) -> list[dict]:
    """Action onsets: clicks and the first keydown of each typing burst."""
    acts, last_key = [], -1e18
    for e in events:
        if e.get("type") == "click":
            acts.append(e)
        elif e.get("type") == "keydown":
            if e["t"] - last_key > 1200:
                acts.append(e)
            last_key = e["t"]
    return acts


ONSET_TYPES = ("pointermove", "pointerdown", "keydown", "click")


def _hick_and_think(events: list[dict]) -> dict:
    """Decision pauses before each action, regressed on choices, dom tokens and visible words.

    The pause runs from the previous action to the first input of the next one (a pointer
    move, press or key), so page navigation and reading time are included in it."""
    acts = _actions(events)
    onsets = [e for e in events if e.get("type") in ONSET_TYPES]
    on_t = [e["t"] for e in onsets]
    hx, hy, tx_dom, tx_vis, ty = [], [], [], [], []
    pauses = []
    for i in range(1, len(acts)):
        a, prev = acts[i], acts[i - 1]
        j = bisect.bisect_right(on_t, prev["t"])
        start = min(on_t[j], a["t"]) if j < len(on_t) else a["t"]
        pause = start - prev["t"]
        if pause <= 0 or pause > 60_000:
            continue
        pauses.append(pause)
        ch = a.get("choices_on_screen")
        if isinstance(ch, (int, float)) and ch > 0 and pause > 150:
            hx.append(math.log2(ch + 1))
            hy.append(pause)
        dom, vis = a.get("dom_tokens"), a.get("visible_words")
        if isinstance(dom, (int, float)) and isinstance(vis, (int, float)) and pause > 250:
            tx_dom.append(dom)
            tx_vis.append(vis)
            ty.append(pause)
    hs, _, hr = _linfit(hx, hy)
    ds, _, dr = _linfit(tx_dom, ty)
    _, _, vr = _linfit(tx_vis, ty)
    p = np.asarray(pauses, float)
    return {
        "hick_n": len(hx), "hick_slope_ms_per_bit": hs, "hick_r2": (hr * hr) if hr is not None else None,
        "think_n": len(ty), "think_dom_slope": (ds * 1000) if ds is not None else None,  # ms per 1k tokens
        "think_dom_r": dr, "think_vis_r": vr,
        "think_dom_minus_vis": (dr - vr) if dr is not None and vr is not None else None,
        "pause_cv": float(p.std() / p.mean()) if p.size >= 3 else None,
        "burst_ratio": float((p < 150).mean()) if p.size >= 3 else None,
    }


def _typing(keys: list[dict]) -> dict:
    gaps, dists = [], []
    for a, b in zip(keys, keys[1:]):
        g = b["t"] - a["t"]
        if 0 < g < 2000:
            gaps.append(g)
            if isinstance(b.get("key_dist"), (int, float)):
                dists.append((b["key_dist"], g))
    g = np.asarray(gaps, float)
    slope, _, r = _linfit([d for d, _ in dists], [x for _, x in dists]) if len(dists) >= 6 else (None, None, None)
    return {
        "keystroke_iki_ms_median": float(np.median(g)) if g.size else None,
        "keystroke_iki_cv": float(g.std() / g.mean()) if g.size > 3 else None,
        "iki_keydist_slope": slope, "iki_keydist_r": r,
    }


def _coherence(f: dict, scrolls: list[dict]) -> float | None:
    """Spread of standardised speed across channels (0 = one motor speed explains all)."""
    z = []
    if f.get("fitts_tp"):
        m, s = HUMAN_NORMS["fitts_tp"]
        z.append((f["fitts_tp"] - m) / s)
    if f.get("keystroke_iki_ms_median"):
        m, s = HUMAN_NORMS["type_rate"]
        z.append((1000 / f["keystroke_iki_ms_median"] - m) / s)
    if len(scrolls) >= 4:
        span = (scrolls[-1]["t"] - scrolls[0]["t"]) / 1000 or 1e-3
        m, s = HUMAN_NORMS["scroll_rate"]
        z.append((min(len(scrolls) / span, 20) - m) / s)
    return float(np.std(z)) if len(z) >= 2 else None


def features(events: list[dict], meta: dict) -> dict:
    events = sorted((e for e in events if isinstance(e.get("t"), (int, float))), key=lambda e: e["t"])
    n = len(events)
    flags = [e.get("is_trusted") for e in events if "is_trusted" in e]
    untrusted = sum(1 for x in flags if x is False)
    moves = [e for e in events if e.get("type") == "pointermove"]
    clicks = [e for e in events if e.get("type") == "click"]
    keys = [e for e in events if e.get("type") == "keydown"]
    inputs = [e for e in events if e.get("type") in ("input", "change") and e.get("input_method")]
    scrolls = [e for e in events if e.get("type") == "scroll"]

    move_times = [e["t"] for e in moves]
    teleports, mouse_clicks, touch, kbd = 0, 0, 0, 0
    for c in clicks:
        ptype = (c.get("pointer") or {}).get("type")
        if ptype == "touch":
            touch += 1
        elif ptype == "keyboard":
            kbd += 1
        if ptype != "mouse":
            continue
        mouse_clicks += 1
        i = bisect.bisect_left(move_times, c["t"] - TELEPORT_WINDOW_MS)
        if i >= len(move_times) or move_times[i] > c["t"]:
            teleports += 1
    span_s = max((events[-1]["t"] - events[0]["t"]) / 1000, 1e-3) if n > 1 else 0.0
    ua = (meta.get("user_agent") or "").lower()
    interactions = len(clicks) + len(keys) + len(inputs)
    f = {
        "n_events": n,
        "untrusted_events": untrusted,
        "untrusted_ratio": untrusted / len(flags) if flags else 0.0,
        "webdriver": float(bool(meta.get("webdriver"))),
        "headless_ua": float("headless" in ua),
        "no_interaction": float(interactions == 0),
        "pointer_moves": len(moves),
        "pointer_event_rate_hz": len(moves) / span_s if span_s else 0.0,
        "clicks": len(clicks), "mouse_clicks": mouse_clicks, "touch_clicks": touch, "keyboard_clicks": kbd,
        "teleport_clicks": teleports,
        "teleport_ratio": teleports / mouse_clicks if mouse_clicks else 0.0,
        "programmatic_ratio": sum(1 for e in inputs if e["input_method"] == "programmatic") / len(inputs) if inputs else 0.0,
        "pasted_ratio": sum(1 for e in inputs if e["input_method"] == "pasted") / len(inputs) if inputs else 0.0,
        "keystrokes": len(keys),
        "scroll_events": len(scrolls),
        "input_mode_declared": meta.get("input_mode"),
    }
    f.update(_typing(keys))
    f.update(_motor(events))
    f.update(_hick_and_think(events))
    f["coherence_gap"] = _coherence(f, scrolls)
    return {k: (round(v, 4) if isinstance(v, float) else v) for k, v in f.items()}


def vector(f: dict) -> list[float]:
    return [float(f[k]) if isinstance(f.get(k), (int, float)) else float("nan") for k in FEATURES]


def classify_interim(f: dict) -> ActorResult:
    """Transparent rules used until the trained actor model exists."""
    codes: list[str] = []
    if f["webdriver"]:
        codes.append("A1: the browser reports WebDriver automation")
    if f["headless_ua"]:
        codes.append("A1: the browser identifies itself as headless")
    if f["untrusted_events"] and f["untrusted_ratio"] > 0.05:
        codes.append(f"A1: {f['untrusted_events']} of the session's events were synthetic (isTrusted=false)")
    if f["clicks"] >= 2 and f["teleport_ratio"] >= 0.5:
        codes.append(f"A2: {f['teleport_clicks']} of {f['mouse_clicks']} mouse clicks arrived with no pointer movement before them")
    if f["programmatic_ratio"] > 0.5:
        codes.append("A3: most fields were filled without any keystrokes")
    if f["no_interaction"]:
        codes.append("A4: a payment was submitted with no interaction with the page at all")
    return ActorResult(agent_class="scripted_bot" if codes else "human", features=f, codes=codes)


# A feature is only cited as automation evidence when its value points that way (TreeSHAP can
# credit a feature for its *absence*, which would read as nonsense to an analyst).
SUSPICIOUS = {
    "untrusted_ratio": lambda v: v > 0.05, "webdriver": lambda v: v >= 1, "headless_ua": lambda v: v >= 1,
    "teleport_ratio": lambda v: v >= 0.3, "programmatic_ratio": lambda v: v >= 0.3, "no_interaction": lambda v: v >= 1,
    "fitts_r2": lambda v: v < 0.25, "fitts_slope_ms_per_bit": lambda v: v < 40, "hick_r2": lambda v: v < 0.1,
    "iki_keydist_r": lambda v: v < 0.1, "path_straightness": lambda v: v > 0.97, "think_dom_minus_vis": lambda v: v > 0.1,
    "think_dom_r": lambda v: v > 0.5, "burst_ratio": lambda v: v > 0.3, "pause_cv": lambda v: v < 0.25 or v > 2.5,
    "coherence_gap": lambda v: v > 1.5,
}


def suspicious(feature: str, f: dict) -> bool:
    v = f.get(feature)
    test = SUSPICIOUS.get(feature)
    return v is not None and test is not None and bool(test(float(v)))


def explain(feature: str, f: dict) -> str | None:
    """Analyst-readable template for a feature that pushed towards automation."""
    v = f.get(feature)
    fmt = lambda x: "n/a" if x is None else (f"{x:.2f}" if isinstance(x, float) else str(x))  # noqa: E731
    t = {
        "untrusted_ratio": f"A1: {fmt(v)} of events were synthetic (isTrusted=false)",
        "webdriver": "A1: the browser reports WebDriver automation",
        "headless_ua": "A1: the browser identifies itself as headless",
        "teleport_ratio": f"A2: {fmt(v)} of mouse clicks arrived with no pointer path",
        "programmatic_ratio": f"A3: {fmt(v)} of fields were filled without keystrokes",
        "no_interaction": "A4: the payment came with no interaction with the page",
        "fitts_r2": f"A5: movement times do not follow Fitts's law (R² {fmt(v)})",
        "fitts_slope_ms_per_bit": f"A5: movement time barely depends on target difficulty ({fmt(v)} ms/bit)",
        "hick_r2": f"A5: decision times do not grow with the number of choices (Hick–Hyman R² {fmt(v)})",
        "iki_keydist_r": f"A5: typing rhythm ignores key distance (r {fmt(v)})",
        "path_straightness": f"A5: pointer paths are unnaturally straight ({fmt(v)})",
        "think_dom_minus_vis": "A6: pauses track the page's hidden machine-readable size, not its visible text",
        "think_dom_r": f"A6: pauses track the page's machine-readable token count (r {fmt(v)})",
        "burst_ratio": f"A6: actions arrive in machine-speed bursts ({fmt(v)} of gaps under 150 ms)",
        "pause_cv": f"A6: pause rhythm is atypical (CV {fmt(v)})",
        "coherence_gap": f"A7: pointer, typing and scrolling imply different motor speeds (gap {fmt(v)})",
    }
    return t.get(feature)


def declared_agent(agent_type: str, name: str) -> ActorResult:
    """An agent that signed its request names itself; behaviour adds nothing for an API call."""
    return ActorResult(agent_class=agent_type, features={"declared_agent": name}, codes=[], evidence="signature",
                       interim=False)


try:  # Rust hot path (fastpath/), parity-tested against features() above
    import sutradhar_fast as _fast
except ImportError:  # pragma: no cover - optional
    _fast = None


def extract(events: list[dict], meta: dict) -> dict:
    """features() via the Rust extension when it is installed (SUTRADHAR_RUST=0 disables it)."""
    import json
    import os
    if _fast is not None and os.environ.get("SUTRADHAR_RUST", "1") != "0":
        return _fast.actor_features(json.dumps(events), json.dumps(meta, default=str))
    return features(events, meta)
