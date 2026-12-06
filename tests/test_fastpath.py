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
        out += [json.loads(line) for line in open(f)][:20]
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
