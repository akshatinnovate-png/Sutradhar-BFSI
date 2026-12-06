"""Export the trained LightGBM models to ONNX (python -m sutradhar.export_onnx) and check parity.

ONNX Runtime serves the probability path; LightGBM's own TreeSHAP still produces the reason
waterfall, which only the case file and the analyst need."""
from __future__ import annotations

import json
import time

import numpy as np

from .models import MODEL_DIR, Models, actor_matrix


def export() -> dict:
    import lightgbm as lgb
    import onnxmltools
    from onnxmltools.convert.common.data_types import FloatTensorType

    m = Models()
    out = {}
    for name, booster in (("actor", m.actor), ("fusion", m.fusion)):
        n = booster.num_feature()
        onx = onnxmltools.convert_lightgbm(booster, initial_types=[("x", FloatTensorType([None, n]))],
                                           zipmap=False, target_opset=15)
        (MODEL_DIR / f"{name}.onnx").write_bytes(onx.SerializeToString())
        out[name] = n
    del lgb
    return out


class OnnxModels:
    def __init__(self):
        import onnxruntime as ort
        opts = ort.SessionOptions()
        opts.intra_op_num_threads = 1
        self.actor = ort.InferenceSession(str(MODEL_DIR / "actor.onnx"), opts, providers=["CPUExecutionProvider"])
        self.fusion = ort.InferenceSession(str(MODEL_DIR / "fusion.onnx"), opts, providers=["CPUExecutionProvider"])

    def actor_probs(self, X):
        return self.actor.run(None, {"x": X.astype(np.float32)})[1]

    def fusion_raw(self, X):
        return self.fusion.run(None, {"x": X.astype(np.float32)})[1][:, 1]


def parity(rows=None) -> dict:
    from .train import load_rows
    from . import scorer
    rows = rows or load_rows()
    m, o = Models(), OnnxModels()
    ar = [r for r in rows if r.get("actor")]
    XA = actor_matrix([r["actor"] for r in ar])
    XF = np.array([[np.nan if r["x"].get(k) is None else float(r["x"][k]) for k in scorer.FUSION_NAMES] for r in rows])
    da = np.abs(m.actor.predict(XA) - o.actor_probs(XA)).max()
    df = np.abs(m.fusion.predict(XF) - o.fusion_raw(XF)).max()
    t = {}
    for label, fn in (("lightgbm actor", lambda x: m.actor.predict(x)), ("onnx actor", o.actor_probs),
                      ("lightgbm fusion", lambda x: m.fusion.predict(x)), ("onnx fusion", o.fusion_raw)):
        X = XA if "actor" in label else XF
        ts = []
        for i in range(2000):
            row = X[i % len(X):i % len(X) + 1]
            s = time.perf_counter()
            fn(row)
            ts.append((time.perf_counter() - s) * 1000)
        ts.sort()
        t[label] = {"p50_ms": round(ts[1000], 4), "p95_ms": round(ts[1900], 4)}
    res = {"max_abs_diff": {"actor": float(da), "fusion": float(df)}, "single_row_latency": t}
    print(json.dumps(res, indent=1))
    return res


if __name__ == "__main__":
    print(export())
    parity()
