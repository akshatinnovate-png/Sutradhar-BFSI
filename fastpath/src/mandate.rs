//! Rust port of `sutradhar.monitor.CompiledMandate` (F8, the mandate runtime monitor).
//!
//! A verified mandate compiles once into a checker; each check is a pure function of the
//! mandate, the request and the mandate's spend history, and returns the failed clauses with
//! the same analyst-facing messages as the Python reference. Times are integer microseconds
//! since the Unix epoch, so window boundaries compare exactly as Python's datetimes do.
//! Parity is enforced by `tests/test_fastpath.py`.
//!
//! Compilation is strict: anything the Rust compiler does not accept is reported as an error,
//! and the Python wrapper then lets the reference compiler raise its own message, so malformed
//! mandates produce the same M0 reason text on either path.

use std::collections::{BTreeSet, HashSet};

use chrono::{DateTime, FixedOffset};
use pyo3::exceptions::PyValueError;
use pyo3::prelude::*;
use serde_json::Value;

const REQUIRED_FIELDS: [&str; 11] = [
    "typ", "principal", "agent_kid", "max_per_txn_inr", "max_rolling_inr",
    "payees", "mcc", "max_txn_per_day", "nbf", "exp", "nonce",
];
const THUMBPRINT_PREFIX: &str = "jwk-thumbprint:";
const DAY_US: i64 = 86_400_000_000;

type Res<T> = Result<T, String>;

/// Python's `str(value)` for the JSON scalars a mandate can carry.
fn py_str(v: Option<&Value>) -> Res<String> {
    Ok(match v {
        None | Some(Value::Null) => "None".into(),
        Some(Value::String(s)) => s.clone(),
        Some(Value::Bool(b)) => if *b { "True" } else { "False" }.into(),
        Some(Value::Number(n)) if n.is_i64() || n.is_u64() => n.to_string(),
        Some(Value::Number(n)) => {
            let f = n.as_f64().ok_or("number")?;
            if f.fract() == 0.0 && f.abs() < 1e16 { format!("{f:.1}") } else { return Err("float repr".into()) }
        }
        _ => return Err("not a scalar".into()),
    })
}

/// Python's `float(value)`.
fn py_float(v: &Value) -> Res<f64> {
    match v {
        Value::Number(n) => n.as_f64().ok_or_else(|| "number".into()),
        Value::Bool(b) => Ok(if *b { 1.0 } else { 0.0 }),
        Value::String(s) => s.trim().parse::<f64>().map_err(|e| e.to_string()),
        _ => Err("not a number".into()),
    }
}

/// Python's `int(value)` (floats truncate toward zero; strings must be integers).
fn py_int(v: &Value) -> Res<i64> {
    match v {
        Value::Number(n) => n.as_i64().or_else(|| n.as_f64().filter(|f| f.is_finite()).map(|f| f.trunc() as i64))
            .ok_or_else(|| "number".into()),
        Value::Bool(b) => Ok(*b as i64),
        Value::String(s) => s.trim().parse::<i64>().map_err(|e| e.to_string()),
        _ => Err("not an integer".into()),
    }
}

/// Python's truthiness for the `p.get("vpa") or ...` fallback.
fn truthy(v: Option<&Value>) -> bool {
    match v {
        None | Some(Value::Null) => false,
        Some(Value::Bool(b)) => *b,
        Some(Value::String(s)) => !s.is_empty(),
        Some(Value::Number(n)) => n.as_f64() != Some(0.0),
        Some(Value::Array(a)) => !a.is_empty(),
        Some(Value::Object(o)) => !o.is_empty(),
    }
}

/// `datetime.fromisoformat` for the aware ISO-8601 times mandates carry.
fn parse_time(v: &Value) -> Res<DateTime<FixedOffset>> {
    let s = v.as_str().ok_or("time is not a string")?;
    DateTime::parse_from_rfc3339(s)
        .or_else(|_| DateTime::parse_from_str(s, "%Y-%m-%dT%H:%M%:z"))
        .map_err(|e| e.to_string())
}

fn to_us(dt: &DateTime<FixedOffset>) -> i64 {
    dt.timestamp_micros()
}

/// `f"₹{x:,.0f}"`.
pub fn inr(x: f64) -> String {
    if x.is_nan() {
        return "₹nan".into();
    }
    if x.is_infinite() {
        return if x > 0.0 { "₹inf" } else { "₹-inf" }.into();
    }
    let s = format!("{x:.0}");
    let (sign, digits) = match s.strip_prefix('-') {
        Some(d) => ("-", d),
        None => ("", s.as_str()),
    };
    let mut out = String::with_capacity(digits.len() + digits.len() / 3);
    for (i, c) in digits.chars().enumerate() {
        if i > 0 && (digits.len() - i) % 3 == 0 {
            out.push(',');
        }
        out.push(c);
    }
    format!("₹{sign}{out}")
}

/// `sutradhar.payee.reveal`: make every non-ASCII character visible to an analyst.
pub fn reveal(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    for ch in text.chars() {
        if (ch as u32) < 128 {
            out.push(ch);
        } else {
            let name = unicode_names2::name(ch).map(|n| n.to_string()).unwrap_or_else(|| "UNKNOWN".into());
            out.push_str(&format!("[{ch} U+{:04X} {name}]", ch as u32));
        }
    }
    out
}

/// Python's `str.strip().lower()`.
fn norm(s: &str) -> String {
    s.trim().to_lowercase()
}

#[pyclass(frozen, module = "sutradhar_fast")]
pub struct Mandate {
    #[pyo3(get)]
    agent_thumbprint: String,
    payees: HashSet<String>,
    mcc: BTreeSet<String>,
    #[pyo3(get)]
    max_per_txn: f64,
    #[pyo3(get)]
    rolling_amount: f64,
    #[pyo3(get)]
    rolling_days: i64,
    #[pyo3(get)]
    max_per_day: i64,
    nbf: DateTime<FixedOffset>,
    exp: DateTime<FixedOffset>,
}

impl Mandate {
    pub fn compile(payload: &Value) -> Res<Self> {
        let p = payload.as_object().ok_or("payload is not an object")?;
        let missing: Vec<&str> = REQUIRED_FIELDS.iter().copied().filter(|f| !p.contains_key(*f)).collect();
        if !missing.is_empty() {
            return Err(format!("mandate is missing {}", missing.join(", ")));
        }
        if p["typ"].as_str() != Some("kya-intent-mandate") {
            return Err("mandate typ must be kya-intent-mandate".into());
        }
        let rolling = p["max_rolling_inr"].as_object().ok_or("max_rolling_inr is not an object")?;
        let mut payees = HashSet::new();
        for e in p["payees"].as_array().ok_or("payees is not a list")? {
            let e = e.as_object().ok_or("payee is not an object")?;
            let vpa = e.get("vpa");
            let raw = if truthy(vpa) {
                vpa.and_then(Value::as_str).ok_or("vpa is not a string")?.to_string()
            } else {
                format!("{}@{}", py_str(e.get("account"))?, py_str(e.get("ifsc"))?)
            };
            payees.insert(norm(&raw));
        }
        let mut mcc = BTreeSet::new();
        for m in p["mcc"].as_array().ok_or("mcc is not a list")? {
            mcc.insert(py_str(Some(m))?);
        }
        let kid = py_str(Some(&p["agent_kid"]))?;
        Ok(Mandate {
            agent_thumbprint: kid.strip_prefix(THUMBPRINT_PREFIX).unwrap_or(&kid).to_string(),
            payees,
            mcc,
            max_per_txn: py_float(&p["max_per_txn_inr"])?,
            rolling_amount: py_float(rolling.get("amount").ok_or("rolling amount")?)?,
            rolling_days: py_int(rolling.get("window_days").ok_or("rolling window")?)?,
            max_per_day: py_int(&p["max_txn_per_day"])?,
            nbf: parse_time(&p["nbf"])?,
            exp: parse_time(&p["exp"])?,
        })
    }

    /// Every clause in the reference order. Returns (violations as (code, message), passed codes).
    pub fn check_all(&self, agent_thumbprint: &str, vpa: &str, amount: f64, mcc: Option<&str>,
                     now_us: i64, history: &[(i64, f64)]) -> (Vec<(String, String)>, Vec<String>) {
        let mut failed: Vec<(String, String)> = Vec::new();
        let mut passed: Vec<String> = Vec::new();
        let mut clause = |code: &str, ok: bool, msg: &dyn Fn() -> String| {
            if ok { passed.push(code.into()) } else { failed.push((code.into(), msg())) }
        };
        clause("M8", agent_thumbprint == self.agent_thumbprint,
               &|| "the agent presenting this mandate is not the agent it was issued to".into());
        clause("M6", to_us(&self.nbf) <= now_us && now_us < to_us(&self.exp),
               &|| format!("mandate is valid {} to {}, not now", self.nbf.format("%d %b %Y"), self.exp.format("%d %b %Y")));
        let vpa_n = norm(vpa);
        clause("M2", self.payees.contains(&vpa_n),
               &|| format!("payee {} is not in the mandate's payee list", reveal(&vpa_n)));
        clause("M1", amount <= self.max_per_txn,
               &|| format!("{} exceeds the mandate's {} per-transaction cap", inr(amount), inr(self.max_per_txn)));
        let window_start = now_us - self.rolling_days * DAY_US;
        let rolling: f64 = history.iter().filter(|r| r.0 >= window_start).map(|r| r.1).sum();
        clause("M3", rolling + amount <= self.rolling_amount,
               &|| format!("{} in {} days would exceed the {} rolling cap",
                           inr(rolling + amount), self.rolling_days, inr(self.rolling_amount)));
        clause("M4", mcc.is_some_and(|m| self.mcc.contains(m)),
               &|| format!("merchant category {} is outside the mandate's {}",
                           mcc.filter(|m| !m.is_empty()).unwrap_or("unknown"),
                           self.mcc.iter().cloned().collect::<Vec<_>>().join(", ")));
        let day_start = now_us - DAY_US;
        let today = history.iter().filter(|r| r.0 >= day_start).count() as i64;
        clause("M5", today + 1 <= self.max_per_day,
               &|| format!("payment {} in 24 h exceeds the mandate's {} per day", today + 1, self.max_per_day));
        (failed, passed)
    }
}

#[pymethods]
impl Mandate {
    /// Mandate(payload_json): compile a verified mandate payload. Raises ValueError if the
    /// payload is not one the Rust compiler accepts.
    #[new]
    fn py_new(payload_json: &str) -> PyResult<Self> {
        let v: Value = serde_json::from_str(payload_json).map_err(|e| PyValueError::new_err(e.to_string()))?;
        Mandate::compile(&v).map_err(PyValueError::new_err)
    }

    #[getter]
    fn payees(&self) -> Vec<String> {
        let mut v: Vec<String> = self.payees.iter().cloned().collect();
        v.sort();
        v
    }

    #[getter]
    fn mcc(&self) -> Vec<String> {
        self.mcc.iter().cloned().collect()
    }

    #[getter]
    fn nbf_us(&self) -> i64 {
        to_us(&self.nbf)
    }

    #[getter]
    fn exp_us(&self) -> i64 {
        to_us(&self.exp)
    }

    /// check(agent_thumbprint, vpa, amount, mcc, now_us, history) -> (violations, passed)
    /// where history is a list of (time_us, amount) and violations a list of (code, message).
    #[pyo3(signature = (agent_thumbprint, vpa, amount, mcc, now_us, history))]
    fn check(&self, py: Python<'_>, agent_thumbprint: &str, vpa: &str, amount: f64, mcc: Option<&str>,
             now_us: i64, history: Vec<(i64, f64)>) -> (Vec<(String, String)>, Vec<String>) {
        py.detach(|| self.check_all(agent_thumbprint, vpa, amount, mcc, now_us, &history))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn inr_groups_thousands() {
        assert_eq!(inr(0.0), "₹0");
        assert_eq!(inr(999.4), "₹999");
        assert_eq!(inr(1000.0), "₹1,000");
        assert_eq!(inr(1234567.0), "₹1,234,567");
        assert_eq!(inr(-45000.0), "₹-45,000");
    }

    #[test]
    fn reveal_names_homoglyphs() {
        assert_eq!(reveal("fr\u{0435}sh"), "fr[\u{0435} U+0435 CYRILLIC SMALL LETTER IE]sh");
    }
}
