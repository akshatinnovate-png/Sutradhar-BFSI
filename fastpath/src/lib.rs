//! Rust hot path for Sutradhar. Two ports, both parity-tested against the Python reference:
//!
//! * `mandate`: the mandate runtime monitor (`sutradhar.monitor.CompiledMandate`, clauses M1–M8).
//! * this file: actor feature extraction, a line-for-line port of
//! `sutradhar.actor.features` (motor laws, Hick-Hyman and think-time regressions, typing rhythm,
//! cross-channel coherence). Parity with the Python reference is enforced by
//! `tests/test_fastpath.py` on every session of the dataset.
//!
//! Input is the event stream as JSON, exactly as the browser logger posts it, so the service
//! can hand the request body straight to Rust without building Python objects first.

use pyo3::exceptions::PyValueError;
use pyo3::prelude::*;
use pyo3::types::PyDict;
use serde_json::Value;

mod mandate;

const TELEPORT_WINDOW_MS: f64 = 300.0;
const PATH_GAP_MS: f64 = 400.0;
const NORM_FITTS_TP: (f64, f64) = (4.5, 1.6);
const NORM_TYPE_RATE: (f64, f64) = (5.0, 1.8);
const NORM_SCROLL_RATE: (f64, f64) = (1.2, 0.8);

#[derive(Debug, Clone, Default)]
struct Ev {
    t: f64,
    typ: String,
    has_trusted: bool,
    untrusted: bool,
    ptype: Option<String>,
    px: Option<f64>,
    py: Option<f64>,
    box_w: f64,
    box_h: f64,
    input_method: Option<String>,
    choices: Option<f64>,
    dom: Option<f64>,
    vis: Option<f64>,
    key_dist: Option<f64>,
}

fn num(v: Option<&Value>) -> Option<f64> {
    match v {
        Some(Value::Number(n)) => n.as_f64(),
        _ => None,
    }
}

fn parse(events: &Value) -> Vec<Ev> {
    let mut out = Vec::new();
    let Some(arr) = events.as_array() else { return out };
    for e in arr {
        let Some(o) = e.as_object() else { continue };
        let Some(t) = num(o.get("t")) else { continue };
        let pointer = o.get("pointer").and_then(|p| p.as_object());
        let tb = o.get("target_box").and_then(|b| b.as_object());
        let im = o.get("input_method").and_then(|v| v.as_str()).filter(|s| !s.is_empty());
        out.push(Ev {
            t,
            typ: o.get("type").and_then(|v| v.as_str()).unwrap_or("").to_string(),
            has_trusted: o.contains_key("is_trusted"),
            untrusted: matches!(o.get("is_trusted"), Some(Value::Bool(false))),
            ptype: pointer.and_then(|p| p.get("type")).and_then(|v| v.as_str()).map(str::to_string),
            px: pointer.and_then(|p| num(p.get("x"))),
            py: pointer.and_then(|p| num(p.get("y"))),
            box_w: tb.and_then(|b| num(b.get("w"))).unwrap_or(0.0),
            box_h: tb.and_then(|b| num(b.get("h"))).unwrap_or(0.0),
            input_method: im.map(str::to_string),
            choices: num(o.get("choices_on_screen")),
            dom: num(o.get("dom_tokens")),
            vis: num(o.get("visible_words")),
            key_dist: num(o.get("key_dist")),
        });
    }
    out.sort_by(|a, b| a.t.partial_cmp(&b.t).unwrap_or(std::cmp::Ordering::Equal)); // stable, like sorted()
    out
}

/// (slope, r) of a least-squares line; None when underdetermined, r = 0 when degenerate.
fn linfit(x: &[f64], y: &[f64]) -> (Option<f64>, Option<f64>) {
    if x.len() < 3 {
        return (None, None);
    }
    let ptp = |v: &[f64]| v.iter().cloned().fold(f64::MIN, f64::max) - v.iter().cloned().fold(f64::MAX, f64::min);
    if ptp(x) == 0.0 || ptp(y) == 0.0 {
        return (None, Some(0.0));
    }
    let n = x.len() as f64;
    let mx = x.iter().sum::<f64>() / n;
    let my = y.iter().sum::<f64>() / n;
    let (mut sxy, mut sxx, mut syy) = (0.0, 0.0, 0.0);
    for (a, b) in x.iter().zip(y) {
        sxy += (a - mx) * (b - my);
        sxx += (a - mx) * (a - mx);
        syy += (b - my) * (b - my);
    }
    (Some(sxy / sxx), Some(sxy / (sxx.sqrt() * syy.sqrt())))
}

fn mean(v: &[f64]) -> Option<f64> {
    if v.is_empty() { None } else { Some(v.iter().sum::<f64>() / v.len() as f64) }
}

fn std(v: &[f64]) -> f64 {
    let m = v.iter().sum::<f64>() / v.len() as f64;
    (v.iter().map(|x| (x - m) * (x - m)).sum::<f64>() / v.len() as f64).sqrt()
}

fn median(v: &[f64]) -> Option<f64> {
    if v.is_empty() {
        return None;
    }
    let mut s = v.to_vec();
    s.sort_by(|a, b| a.partial_cmp(b).unwrap());
    let n = s.len();
    Some(if n % 2 == 1 { s[n / 2] } else { (s[n / 2 - 1] + s[n / 2]) / 2.0 })
}

fn bisect_left(v: &[f64], x: f64) -> usize {
    v.partition_point(|&a| a < x)
}

fn bisect_right(v: &[f64], x: f64) -> usize {
    v.partition_point(|&a| a <= x)
}

struct Movement {
    pts: Vec<(f64, f64, f64)>,
    w: f64,
}

fn movements(evs: &[Ev]) -> Vec<Movement> {
    let mut out = Vec::new();
    let mut path: Vec<&Ev> = Vec::new();
    for e in evs {
        let is_mouse = matches!(e.ptype.as_deref(), Some("mouse") | Some("pen"));
        if e.typ == "pointermove" && is_mouse && e.px.is_some() {
            if let Some(last) = path.last() {
                if e.t - last.t > PATH_GAP_MS {
                    path.clear();
                }
            }
            path.push(e);
        } else if e.typ == "click" {
            if !path.is_empty() && e.px.is_some() {
                let mut pts: Vec<(f64, f64, f64)> =
                    path.iter().map(|q| (q.px.unwrap(), q.py.unwrap_or(0.0), q.t)).collect();
                pts.push((e.px.unwrap(), e.py.unwrap_or(0.0), e.t));
                out.push(Movement { pts, w: e.box_w.min(e.box_h) });
            }
            path.clear();
        }
    }
    out
}

#[derive(Default)]
struct Feat {
    vals: Vec<(&'static str, Option<f64>, bool)>, // name, value, is_int
}

impl Feat {
    fn f(&mut self, k: &'static str, v: Option<f64>) {
        self.vals.push((k, v, false));
    }
    fn i(&mut self, k: &'static str, v: usize) {
        self.vals.push((k, Some(v as f64), true));
    }
    fn get(&self, k: &str) -> Option<f64> {
        self.vals.iter().find(|(n, _, _)| *n == k).and_then(|(_, v, _)| *v)
    }
}

fn motor(evs: &[Ev], f: &mut Feat) {
    let (mut xs, mut ys, mut straight, mut overs, mut peaks, mut tps) = (vec![], vec![], vec![], vec![], vec![], vec![]);
    for m in movements(evs) {
        let pts = &m.pts;
        let (x0, y0, t0) = pts[0];
        let (x1, y1, t1) = pts[pts.len() - 1];
        let d = (x1 - x0).hypot(y1 - y0);
        let mt = t1 - t0;
        if d < 8.0 || mt <= 0.0 {
            continue;
        }
        let length: f64 = pts.windows(2).map(|w| (w[1].0 - w[0].0).hypot(w[1].1 - w[0].1)).sum();
        straight.push(if length != 0.0 { d / length } else { 1.0 });
        if pts.len() >= 4 {
            let (ux, uy) = ((x1 - x0) / d, (y1 - y0) / d);
            let maxp = pts.iter().map(|p| (p.0 - x0) * ux + (p.1 - y0) * uy).fold(f64::MIN, f64::max);
            overs.push(if maxp > d + 4.0 { 1.0 } else { 0.0 });
            let v: Vec<f64> = pts
                .windows(2)
                .map(|w| (w[1].0 - w[0].0).hypot(w[1].1 - w[0].1) / (w[1].2 - w[0].2).max(1.0))
                .collect();
            let mut arg = 0;
            for (i, x) in v.iter().enumerate() {
                if *x > v[arg] {
                    arg = i;
                }
            }
            peaks.push(arg as f64 / ((v.len() as f64 - 1.0).max(1.0)));
        }
        if m.w > 0.0 {
            let idx = (d / m.w + 1.0).log2();
            xs.push(idx);
            ys.push(mt);
            tps.push(idx / (mt / 1000.0));
        }
    }
    let (slope, r) = linfit(&xs, &ys);
    f.i("fitts_n", xs.len());
    f.f("fitts_slope_ms_per_bit", slope);
    f.f("fitts_r2", r.map(|r| r * r));
    f.f("fitts_tp", median(&tps));
    f.f("path_straightness", mean(&straight));
    f.f("overshoot_rate", mean(&overs));
    f.f("velocity_peak_pos", mean(&peaks));
}

fn hick_and_think(evs: &[Ev], f: &mut Feat) {
    let mut acts: Vec<&Ev> = Vec::new();
    let mut last_key = -1e18;
    for e in evs {
        if e.typ == "click" {
            acts.push(e);
        } else if e.typ == "keydown" {
            if e.t - last_key > 1200.0 {
                acts.push(e);
            }
            last_key = e.t;
        }
    }
    let on_t: Vec<f64> = evs
        .iter()
        .filter(|e| matches!(e.typ.as_str(), "pointermove" | "pointerdown" | "keydown" | "click"))
        .map(|e| e.t)
        .collect();
    let (mut hx, mut hy, mut tdom, mut tvis, mut ty, mut pauses) = (vec![], vec![], vec![], vec![], vec![], vec![]);
    for i in 1..acts.len() {
        let (a, prev) = (acts[i], acts[i - 1]);
        let j = bisect_right(&on_t, prev.t);
        let start = if j < on_t.len() { on_t[j].min(a.t) } else { a.t };
        let pause = start - prev.t;
        if pause <= 0.0 || pause > 60_000.0 {
            continue;
        }
        pauses.push(pause);
        if let Some(ch) = a.choices {
            if ch > 0.0 && pause > 150.0 {
                hx.push((ch + 1.0).log2());
                hy.push(pause);
            }
        }
        if let (Some(dm), Some(vs)) = (a.dom, a.vis) {
            if pause > 250.0 {
                tdom.push(dm);
                tvis.push(vs);
                ty.push(pause);
            }
        }
    }
    let (hs, hr) = linfit(&hx, &hy);
    let (ds, dr) = linfit(&tdom, &ty);
    let (_, vr) = linfit(&tvis, &ty);
    f.i("hick_n", hx.len());
    f.f("hick_slope_ms_per_bit", hs);
    f.f("hick_r2", hr.map(|r| r * r));
    f.i("think_n", ty.len());
    f.f("think_dom_slope", ds.map(|s| s * 1000.0));
    f.f("think_dom_r", dr);
    f.f("think_vis_r", vr);
    f.f("think_dom_minus_vis", match (dr, vr) { (Some(a), Some(b)) => Some(a - b), _ => None });
    let big = pauses.len() >= 3;
    f.f("pause_cv", if big { Some(std(&pauses) / mean(&pauses).unwrap()) } else { None });
    f.f("burst_ratio", if big { Some(pauses.iter().filter(|p| **p < 150.0).count() as f64 / pauses.len() as f64) } else { None });
}

fn typing(keys: &[&Ev], f: &mut Feat) {
    let (mut gaps, mut dx, mut dy) = (vec![], vec![], vec![]);
    for w in keys.windows(2) {
        let g = w[1].t - w[0].t;
        if g > 0.0 && g < 2000.0 {
            gaps.push(g);
            if let Some(kd) = w[1].key_dist {
                dx.push(kd);
                dy.push(g);
            }
        }
    }
    let (slope, r) = if dx.len() >= 6 { linfit(&dx, &dy) } else { (None, None) };
    f.f("keystroke_iki_ms_median", median(&gaps));
    f.f("keystroke_iki_cv", if gaps.len() > 3 { Some(std(&gaps) / mean(&gaps).unwrap()) } else { None });
    f.f("iki_keydist_slope", slope);
    f.f("iki_keydist_r", r);
}

fn coherence(f: &Feat, scrolls: &[&Ev]) -> Option<f64> {
    let mut z = vec![];
    if let Some(tp) = f.get("fitts_tp").filter(|v| *v != 0.0) {
        z.push((tp - NORM_FITTS_TP.0) / NORM_FITTS_TP.1);
    }
    if let Some(m) = f.get("keystroke_iki_ms_median").filter(|v| *v != 0.0) {
        z.push((1000.0 / m - NORM_TYPE_RATE.0) / NORM_TYPE_RATE.1);
    }
    if scrolls.len() >= 4 {
        let mut span = (scrolls[scrolls.len() - 1].t - scrolls[0].t) / 1000.0;
        if span == 0.0 {
            span = 1e-3;
        }
        z.push(((scrolls.len() as f64 / span).min(20.0) - NORM_SCROLL_RATE.0) / NORM_SCROLL_RATE.1);
    }
    if z.len() >= 2 { Some(std(&z)) } else { None }
}

fn truthy(v: Option<&Value>) -> bool {
    match v {
        None | Some(Value::Null) => false,
        Some(Value::Bool(b)) => *b,
        Some(Value::Number(n)) => n.as_f64().map_or(false, |x| x != 0.0),
        Some(Value::String(s)) => !s.is_empty(),
        Some(Value::Array(a)) => !a.is_empty(),
        Some(Value::Object(o)) => !o.is_empty(),
    }
}

fn compute(events: &Value, meta: &Value) -> Feat {
    let evs = parse(events);
    let n = evs.len();
    let flags = evs.iter().filter(|e| e.has_trusted).count();
    let untrusted = evs.iter().filter(|e| e.untrusted).count();
    let moves: Vec<&Ev> = evs.iter().filter(|e| e.typ == "pointermove").collect();
    let clicks: Vec<&Ev> = evs.iter().filter(|e| e.typ == "click").collect();
    let keys: Vec<&Ev> = evs.iter().filter(|e| e.typ == "keydown").collect();
    let inputs: Vec<&Ev> = evs
        .iter()
        .filter(|e| (e.typ == "input" || e.typ == "change") && e.input_method.is_some())
        .collect();
    let scrolls: Vec<&Ev> = evs.iter().filter(|e| e.typ == "scroll").collect();
    let move_times: Vec<f64> = moves.iter().map(|e| e.t).collect();
    let (mut teleports, mut mouse_clicks, mut touch, mut kbd) = (0usize, 0usize, 0usize, 0usize);
    for c in &clicks {
        match c.ptype.as_deref() {
            Some("touch") => touch += 1,
            Some("keyboard") => kbd += 1,
            _ => {}
        }
        if c.ptype.as_deref() != Some("mouse") {
            continue;
        }
        mouse_clicks += 1;
        let i = bisect_left(&move_times, c.t - TELEPORT_WINDOW_MS);
        if i >= move_times.len() || move_times[i] > c.t {
            teleports += 1;
        }
    }
    let span_s = if n > 1 { ((evs[n - 1].t - evs[0].t) / 1000.0).max(1e-3) } else { 0.0 };
    let ua = meta.get("user_agent").and_then(|v| v.as_str()).unwrap_or("").to_lowercase();
    let interactions = clicks.len() + keys.len() + inputs.len();
    let ratio = |k: &str| {
        if inputs.is_empty() { 0.0 } else {
            inputs.iter().filter(|e| e.input_method.as_deref() == Some(k)).count() as f64 / inputs.len() as f64
        }
    };
    let mut f = Feat::default();
    f.i("n_events", n);
    f.i("untrusted_events", untrusted);
    f.f("untrusted_ratio", Some(if flags > 0 { untrusted as f64 / flags as f64 } else { 0.0 }));
    f.f("webdriver", Some(if truthy(meta.get("webdriver")) { 1.0 } else { 0.0 }));
    f.f("headless_ua", Some(if ua.contains("headless") { 1.0 } else { 0.0 }));
    f.f("no_interaction", Some(if interactions == 0 { 1.0 } else { 0.0 }));
    f.i("pointer_moves", moves.len());
    f.f("pointer_event_rate_hz", Some(if span_s != 0.0 { moves.len() as f64 / span_s } else { 0.0 }));
    f.i("clicks", clicks.len());
    f.i("mouse_clicks", mouse_clicks);
    f.i("touch_clicks", touch);
    f.i("keyboard_clicks", kbd);
    f.i("teleport_clicks", teleports);
    f.f("teleport_ratio", Some(if mouse_clicks > 0 { teleports as f64 / mouse_clicks as f64 } else { 0.0 }));
    f.f("programmatic_ratio", Some(ratio("programmatic")));
    f.f("pasted_ratio", Some(ratio("pasted")));
    f.i("keystrokes", keys.len());
    f.i("scroll_events", scrolls.len());
    typing(&keys, &mut f);
    motor(&evs, &mut f);
    hick_and_think(&evs, &mut f);
    let c = coherence(&f, &scrolls);
    f.f("coherence_gap", c);
    f
}

fn round4(v: f64) -> f64 {
    (v * 1e4).round() / 1e4
}

/// actor_features(events_json, meta_json) -> dict, matching sutradhar.actor.features.
#[pyfunction]
fn actor_features<'py>(py: Python<'py>, events_json: &str, meta_json: &str) -> PyResult<Bound<'py, PyDict>> {
    let events: Value = serde_json::from_str(events_json).map_err(|e| PyValueError::new_err(e.to_string()))?;
    let meta: Value = serde_json::from_str(meta_json).map_err(|e| PyValueError::new_err(e.to_string()))?;
    let f = py.detach(|| compute(&events, &meta));
    let d = PyDict::new(py);
    for (k, v, is_int) in f.vals {
        match v {
            None => d.set_item(k, py.None())?,
            Some(x) if is_int => d.set_item(k, x as i64)?,
            Some(x) => d.set_item(k, round4(x))?,
        }
    }
    let im = meta.get("input_mode").and_then(|v| v.as_str());
    d.set_item("input_mode_declared", im)?;
    Ok(d)
}

/// Batch variant for offline scoring: one JSON array of {"events": [...], "meta": {...}} objects.
#[pyfunction]
fn actor_features_batch<'py>(py: Python<'py>, sessions_json: &str) -> PyResult<Vec<Bound<'py, PyDict>>> {
    let all: Value = serde_json::from_str(sessions_json).map_err(|e| PyValueError::new_err(e.to_string()))?;
    let empty = Value::Object(Default::default());
    let mut out = Vec::new();
    for s in all.as_array().cloned().unwrap_or_default() {
        let f = compute(s.get("events").unwrap_or(&Value::Null), s.get("meta").unwrap_or(&empty));
        let d = PyDict::new(py);
        for (k, v, is_int) in f.vals {
            match v {
                None => d.set_item(k, py.None())?,
                Some(x) if is_int => d.set_item(k, x as i64)?,
                Some(x) => d.set_item(k, round4(x))?,
            }
        }
        out.push(d);
    }
    Ok(out)
}

#[pymodule]
fn sutradhar_fast(m: &Bound<'_, PyModule>) -> PyResult<()> {
    m.add_function(wrap_pyfunction!(actor_features, m)?)?;
    m.add_function(wrap_pyfunction!(actor_features_batch, m)?)?;
    m.add_class::<mandate::Mandate>()?;
    m.add("__doc__", "Rust hot path for Sutradhar: actor features and the mandate monitor")?;
    Ok(())
}
