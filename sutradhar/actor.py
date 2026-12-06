"""Actor channel (F10-F12): who is clicking?

This slice computes the automation-artefact features (F10) and the first motor-law
features (F11: a per-session Fitts's-law fit and typing rhythm). The trained three-class
LightGBM (F13) replaces `classify_interim` once the dataset exists; until then the class
comes from transparent artefact rules and is marked interim.
"""
from __future__ import annotations

import bisect
import math
from dataclasses import dataclass, field

import numpy as np

TELEPORT_WINDOW_MS = 300
PATH_GAP_MS = 400


@dataclass
class ActorResult:
    agent_class: str
    features: dict
    codes: list[str] = field(default_factory=list)
    evidence: str = "browser"
    interim: bool = True


def _fitts(events: list[dict]) -> dict:
    """Fit MT = a + b * log2(D/W + 1) over the session's pointer movements that end in a click."""
    xs, ys = [], []
    path: list[dict] = []
    for e in events:
        typ = e.get("type")
        p = e.get("pointer") or {}
        if typ == "pointermove" and p.get("type") == "mouse":
            if path and e["t"] - path[-1]["t"] > PATH_GAP_MS:
                path = []
            path.append(e)
        elif typ == "click" and path:
            box = e.get("target_box") or {}
            w = min(box.get("w") or 0, box.get("h") or 0)
            start, end = path[0], e
            sp, ep = start.get("pointer") or {}, e.get("pointer") or {}
            if w > 0 and None not in (sp.get("x"), sp.get("y"), ep.get("x"), ep.get("y")):
                d = math.hypot(ep["x"] - sp["x"], ep["y"] - sp["y"])
                mt = end["t"] - start["t"]
                if d > 5 and mt > 0:
                    xs.append(math.log2(d / w + 1))
                    ys.append(mt)
            path = []
    out = {"fitts_n": len(xs), "fitts_slope_ms_per_bit": None, "fitts_r2": None}
    if len(xs) >= 3 and np.ptp(xs) > 0:
        x, y = np.asarray(xs), np.asarray(ys, dtype=float)
        b, a = np.polyfit(x, y, 1)
        pred = a + b * x
        ss_res = float(((y - pred) ** 2).sum())
        ss_tot = float(((y - y.mean()) ** 2).sum()) or 1.0
        out.update(fitts_slope_ms_per_bit=round(float(b), 1), fitts_r2=round(1 - ss_res / ss_tot, 3))
    return out


def features(events: list[dict], meta: dict) -> dict:
    n = len(events)
    trusted_flags = [e.get("is_trusted") for e in events if "is_trusted" in e]
    untrusted = sum(1 for f in trusted_flags if f is False)
    moves = [e for e in events if e.get("type") == "pointermove"]
    clicks = [e for e in events if e.get("type") == "click"]
    keys = [e for e in events if e.get("type") == "keydown"]
    inputs = [e for e in events if e.get("type") == "input"]

    # Teleport clicks: a mouse click with no pointer movement in the preceding window.
    # Touch taps and keyboard activation have no path by design, so they are excluded
    # (keyboard-only and touch users must not look like bots).
    move_times = [e["t"] for e in moves]
    teleports, mouse_clicks = 0, 0
    for c in clicks:
        if (c.get("pointer") or {}).get("type") != "mouse":
            continue
        mouse_clicks += 1
        i = bisect.bisect_left(move_times, c["t"] - TELEPORT_WINDOW_MS)
        if i >= len(move_times) or move_times[i] > c["t"]:
            teleports += 1

    programmatic = sum(1 for e in inputs if e.get("input_method") == "programmatic")
    pasted = sum(1 for e in inputs if e.get("input_method") == "pasted")
    span_s = max((events[-1]["t"] - events[0]["t"]) / 1000, 1e-3) if n > 1 else 0.0
    gaps = np.diff([e["t"] for e in keys]) if len(keys) > 2 else np.array([])
    gaps = gaps[(gaps > 0) & (gaps < 2000)] if gaps.size else gaps
    dists = [e.get("key_dist") for e in keys if isinstance(e.get("key_dist"), (int, float))]
    ua = (meta.get("user_agent") or "").lower()
    f = {
        "n_events": n,
        "untrusted_events": untrusted,
        "untrusted_ratio": round(untrusted / len(trusted_flags), 3) if trusted_flags else 0.0,
        "pointer_moves": len(moves),
        "pointer_event_rate_hz": round(len(moves) / span_s, 2) if span_s else 0.0,
        "clicks": len(clicks),
        "teleport_clicks": teleports,
        "teleport_ratio": round(teleports / mouse_clicks, 3) if mouse_clicks else 0.0,
        "inputs": len(inputs),
        "programmatic_inputs": programmatic,
        "pasted_inputs": pasted,
        "keystrokes": len(keys),
        "keystroke_iki_ms_median": round(float(np.median(gaps)), 1) if gaps.size else None,
        "keystroke_iki_cv": round(float(gaps.std() / gaps.mean()), 3) if gaps.size > 3 else None,
        "key_dist_mean": round(float(np.mean(dists)), 2) if dists else None,
        "webdriver": bool(meta.get("webdriver")),
        "headless_ua": "headless" in ua,
        "input_mode_declared": meta.get("input_mode"),
    }
    f.update(_fitts(events))
    return f


def classify_interim(f: dict) -> ActorResult:
    codes: list[str] = []
    if f["webdriver"]:
        codes.append("A1: the browser reports WebDriver automation")
    if f["headless_ua"]:
        codes.append("A1: the browser identifies itself as headless")
    if f["untrusted_events"] and f["untrusted_ratio"] > 0.05:
        codes.append(f"A1: {f['untrusted_events']} of the session's events were synthetic (isTrusted=false)")
    if f["clicks"] >= 2 and f["teleport_ratio"] >= 0.5:
        codes.append(f"A2: {f['teleport_clicks']} of {f['clicks']} clicks arrived with no pointer movement before them")
    if f["inputs"] and f["programmatic_inputs"] / max(f["inputs"], 1) > 0.5:
        codes.append(f"A3: {f['programmatic_inputs']} fields were filled without any keystrokes")
    agent_class = "scripted_bot" if codes else "human"
    return ActorResult(agent_class=agent_class, features=f, codes=codes)


def declared_agent(agent_type: str, name: str) -> ActorResult:
    """An agent that signed its request names itself; behaviour adds nothing for an API call."""
    return ActorResult(
        agent_class=agent_type,
        features={"declared_agent": name},
        codes=[],
        evidence="signature",
        interim=False,
    )
