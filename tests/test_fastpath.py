"""The Rust feature extractor and the ONNX models must agree with the Python/LightGBM reference."""
import glob
import json
import random

import numpy as np
import pytest

from sutradhar import actor
from sutradhar.gen import sim

fast = pytest.importorskip("sutradhar_fast")


def _sessions():
    out = [sim.make(k, random.Random(i), kind) for i, (k, kind) in enumerate(
        [(k, kind) for k in ("human", "scripted", "llm", "hard", "stagehand") for kind in ("payment", "onboarding")] * 12)]
    for f in sorted(glob.glob("data/streams/real/*.jsonl"))[:4]:
        out += [json.loads(line) for line in open(f, encoding="utf-8")][:20]
    out.append({"events": [], "meta": {}})
    out.append({"events": [{"t": 1, "type": "click", "is_trusted": False}], "meta": {"webdriver": True, "user_agent": "HeadlessChrome"}})
    return out


def test_rust_features_match_python():
    for s in _sessions():
        py = actor.features(s["events"], s["meta"])
        rs = fast.actor_features(json.dumps(s["events"]), json.dumps(s["meta"]))
        for k in actor.FEATURES:
            a, b = py.get(k), rs.get(k)
            assert (a is None) == (b is None), (k, a, b)
            if a is not None:
                assert abs(a - b) <= 1.01e-4 * max(1, abs(a)), (k, a, b)


def test_onnx_matches_lightgbm():
    from sutradhar.models import MODEL_DIR, Models, actor_matrix
    if not (MODEL_DIR / "actor.onnx").exists():
        pytest.skip("no ONNX export")
    from sutradhar.export_onnx import OnnxModels
    m, o = Models(), OnnxModels()
    X = actor_matrix([actor.features(s["events"], s["meta"]) for s in _sessions()])
    assert np.abs(m.actor.predict(X) - o.actor_probs(X)).max() < 1e-5


# --------------------------------------------------------------------------- mandate monitor

def _mandate_cases(n=3000):
    from datetime import datetime, timedelta, timezone
    from sutradhar import config
    from sutradhar.monitor import SpendRecord
    rng = random.Random(11)
    payees = ["freshmart@examplebank", "dailybasket@examplebank", "frеshmart@examplebank", "freshrnart@examplebank",
              " FreshMart@ExampleBank ", "power@utility", "рayеe@bank", "1234567890@HDFC0001234"]
    zones = [timezone.utc, config.IST, timezone(timedelta(hours=-7))]
    for i in range(n):
        tz = rng.choice(zones)
        base = datetime(2026, 12, 1, 9, 30, tzinfo=tz) + timedelta(seconds=rng.randrange(0, 40 * 86400), microseconds=rng.choice([0, 1, 499999]))
        nbf, exp = base - timedelta(days=rng.randint(0, 5)), base + timedelta(days=rng.randint(1, 60))
        listed = rng.sample(payees[:3] + payees[5:6], rng.randint(1, 3))
        entries = [{"vpa": v} for v in listed]
        if rng.random() < 0.2:
            entries.append({"account": "1234567890", "ifsc": "HDFC0001234"})
        if rng.random() < 0.05:
            entries.append({"vpa": "", "account": None})
        cap = rng.choice([500, 999.5, 5000, 12500.5, 50000, 1e7])
        payload = {"typ": "kya-intent-mandate", "principal": "p", "agent_kid": rng.choice(["jwk-thumbprint:AGENT", "AGENT"]),
                   "max_per_txn_inr": rng.choice([cap, str(cap), int(cap)]),
                   "max_rolling_inr": {"amount": cap * rng.choice([1, 3, 10]), "window_days": rng.choice([1, 7, 30, 30.9])},
                   "payees": entries, "mcc": rng.sample(["5411", "4900", 6012, "5812"], rng.randint(1, 3)),
                   "max_txn_per_day": rng.choice([1, 2, 5, "3"]), "nbf": nbf.isoformat(), "exp": exp.isoformat(), "nonce": "n"}
        if rng.random() < 0.05:   # malformed: the reference compiler must produce the error
            rng.choice([lambda: payload.pop("nonce"), lambda: payload.update(typ="x"),
                        lambda: payload.update(nbf=nbf.replace(tzinfo=None).isoformat()),
                        lambda: payload.update(mcc="5411"), lambda: payload.update(payees=["freshmart@examplebank"]),
                        lambda: payload.update(max_per_txn_inr="lots")])()
        now = rng.choice([nbf, exp, exp - timedelta(microseconds=1), nbf - timedelta(microseconds=1), base,
                          base + timedelta(days=rng.randint(-10, 70))])
        hist = []
        for _ in range(rng.randint(0, 6)):
            hist.append(SpendRecord(now - rng.choice([timedelta(days=1), timedelta(days=7), timedelta(days=30), timedelta(hours=3),
                                                      timedelta(days=rng.uniform(0, 40))]),
                                    rng.choice([0.5, 2.5, 100, 999.5, 4800, 12000.5])))
        req = dict(agent_thumbprint=rng.choice(["AGENT", "OTHER"]), vpa=rng.choice(payees), now=now, history=hist,
                   amount=rng.choice([0.5, 1.5, 2.5, 499.5, 500, 999.5, 1000, 4999.5, 5000.5, 12500.5, 1234567.5, rng.uniform(0, 60000)]),
                   mcc=rng.choice(["5411", "4900", "6012", "", None, "5812"]))
        yield payload, req


def test_rust_mandate_monitor_matches_python(monkeypatch):
    from sutradhar import monitor
    monkeypatch.setenv("SUTRADHAR_RUST", "1")
    if getattr(fast, "Mandate", None) is None:
        pytest.skip("extension built without the mandate monitor")
    compiled = fell_back = 0
    for payload, req in _mandate_cases():
        try:
            ref = monitor.CompiledMandate.compile(payload)
        except Exception as exc:   # noqa: BLE001 - the error must be identical on the fast path
            with pytest.raises(type(exc)) as got:
                monitor.compile_mandate(payload)
            assert str(got.value) == str(exc)
            continue
        m = monitor.compile_mandate(payload)
        if isinstance(m, monitor.FastMandate):
            compiled += 1
            assert (m.agent_thumbprint, m.payees, m.mcc, m.max_per_txn, m.rolling_amount, m.rolling_days, m.max_per_day) == \
                   (ref.agent_thumbprint, ref.payees, ref.mcc, ref.max_per_txn, ref.rolling_amount, ref.rolling_days, ref.max_per_day)
        else:
            fell_back += 1
        want = [(v.code, v.message) for v in ref.check(**req)]
        got = [(v.code, v.message) for v in m.check(**req)]
        assert got == want, (payload, req)
        assert m.passed == ref.passed
    assert compiled > 2000 and fell_back < compiled / 20, (compiled, fell_back)


def test_mandate_cache_is_keyed_by_signed_token(monkeypatch):
    from sutradhar import monitor
    monkeypatch.setenv("SUTRADHAR_RUST", "1")
    if not monitor.rust_enabled():
        pytest.skip("no Rust mandate monitor")
    payload, req = next(p for p in _mandate_cases(50) if p[0].get("typ") == "kya-intent-mandate" and "nonce" in p[0])
    a = monitor.compile_mandate(payload, cache_key="token-A")
    edited = dict(payload, max_per_txn_inr=1)
    assert monitor.compile_mandate(edited, cache_key="token-B").max_per_txn == 1.0   # new token, new compile
    b = monitor.compile_mandate(payload, cache_key="token-A")
    assert b._rs is a._rs and b is not a                                             # shared Rust object, own wrapper
    a.check(**dict(req, agent_thumbprint=a.agent_thumbprint))
    b.check(**dict(req, agent_thumbprint="nobody"))
    assert "M8" in a.passed and "M8" not in b.passed                                 # .passed is per wrapper
