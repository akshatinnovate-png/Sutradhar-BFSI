"""Trained-model runtime (F11 actor classifier, F13 fusion, F14 reasons, F15 uncertainty).

Artifacts in models/ are plain files, no pickles: LightGBM text models, JSON for calibration,
conformal and prior settings, and a NumPy array for the out-of-distribution reference set.

  actor.txt         3-class LightGBM over actor.FEATURES (human / scripted_bot / llm_agent)
  fusion.txt        LightGBM over scorer.FUSION_NAMES with monotone constraints
  meta.json         isotonic knots, conformal q-hat, OOD settings, priors, provenance
  ood_ref.npy       quantile-ranked training sessions for the kNN density guard

The fusion model is trained on a balanced, SYNTHETIC dataset; Saerens prior correction moves
its calibrated probability to the deployment fraud rate before the cost-sensitive decision.
"""
from __future__ import annotations

import json
import math
import os
from pathlib import Path

import numpy as np

from . import actor as actor_mod
from . import config

MODEL_DIR = config.ROOT / "models"
CLASSES = ["human", "scripted_bot", "llm_agent"]


def actor_matrix(feats: list[dict]) -> np.ndarray:
    return np.array([[np.nan if f.get(k) is None else float(f[k]) for k in actor_mod.FEATURES] for f in feats], dtype=float)



def _model_text(path: Path) -> str:
    """LightGBM model text with LF line endings: LightGBM cannot parse a CRLF copy
    (e.g. one Git for Windows rewrote on checkout)."""
    return path.read_bytes().replace(b"\r\n", b"\n").decode("utf-8")

class QuantileRanker:
    """Per-feature empirical CDF; missing values map to -0.5 so absence is its own region."""

    def __init__(self, knots: list[list[float]]):
        self.knots = [np.asarray(k, float) for k in knots]

    @classmethod
    def fit(cls, X: np.ndarray, n: int = 101) -> "QuantileRanker":
        knots = []
        for j in range(X.shape[1]):
            col = X[:, j][~np.isnan(X[:, j])]
            knots.append(np.quantile(col, np.linspace(0, 1, n)).tolist() if len(col) else [0.0] * n)
        return cls(knots)

    def transform(self, X: np.ndarray) -> np.ndarray:
        out = np.empty_like(X)
        for j, k in enumerate(self.knots):
            col = X[:, j]
            r = np.interp(col, k, np.linspace(0, 1, len(k)))
            out[:, j] = np.where(np.isnan(col), -0.5, r)
        return out


def knn_score(Z: np.ndarray, ref: np.ndarray, k: int = 5) -> np.ndarray:
    d = np.sqrt(((Z[:, None, :] - ref[None, :, :]) ** 2).sum(-1))
    d.sort(axis=1)
    return d[:, :k].mean(axis=1)


def conformal_set(probs, qhat: float) -> list[str]:
    """LAC prediction set, never empty: the top class is always included, so 'ambiguous' means
    two or more classes remain plausible, not that the calibration split was too easy."""
    top = int(np.argmax(probs))
    return [c for i, (c, p) in enumerate(zip(CLASSES, probs)) if p >= 1 - qhat or i == top]


def prior_shift(p: np.ndarray | float, pi_train: float, pi_deploy: float):
    """Saerens et al. (2002): re-weight the posterior odds by the ratio of prior odds."""
    p = np.clip(p, 1e-6, 1 - 1e-6)
    odds = p / (1 - p) * (pi_deploy / (1 - pi_deploy)) / (pi_train / (1 - pi_train))
    return odds / (1 + odds)


class Models:
    def __init__(self, path: Path = MODEL_DIR):
        self.ready = False
        self.version = "interim-rules"
        self.path = path
        try:
            self._load()
        except FileNotFoundError:
            pass

    def _load(self) -> None:
        import lightgbm as lgb
        meta = json.loads((self.path / "meta.json").read_text(encoding="utf-8"))
        self.meta = meta
        self.actor = lgb.Booster(model_str=_model_text(self.path / "actor.txt"))
        self.fusion = lgb.Booster(model_str=_model_text(self.path / "fusion.txt"))
        self.iso_x = np.asarray(meta["isotonic"]["x"], float)
        self.iso_y = np.asarray(meta["isotonic"]["y"], float)
        self.qhat = float(meta["conformal"]["qhat"])
        self.ranker = QuantileRanker(meta["ood"]["knots"])
        self.ood_ref = np.load(self.path / "ood_ref.npy")
        self.ood_k = int(meta["ood"]["k"])
        self.ood_thr = float(meta["ood"]["threshold"])
        self.pi_train = float(meta["priors"]["train"])
        self.pi_deploy = float(meta["priors"]["deploy"])
        self.fusion_names = meta["fusion_features"]
        self.version = meta["version"]
        self.onnx = None
        if (self.path / "actor.onnx").exists() and os.environ.get("SUTRADHAR_ONNX", "1") != "0":
            try:
                from .export_onnx import OnnxModels
                self.onnx = OnnxModels()
            except Exception:  # onnxruntime missing or model stale: LightGBM serves
                self.onnx = None
        self.ready = True

    # ---- actor ----------------------------------------------------------------------------
    def classify_actor(self, feats: dict) -> actor_mod.ActorResult:
        interim = actor_mod.classify_interim(feats)  # A1-A4 are observed facts and are kept
        X = actor_matrix([feats])
        probs = (self.onnx.actor_probs(X) if self.onnx else self.actor.predict(X))[0]
        pset = conformal_set(probs, self.qhat)
        z = self.ranker.transform(X)
        score = float(knn_score(z, self.ood_ref, self.ood_k)[0])
        cls = CLASSES[int(np.argmax(probs))]
        codes = list(interim.codes)
        if cls != "human":
            have = {c.split(":")[0] for c in codes}
            for text in self._shap_reasons(X, cls, feats):
                if text.split(":")[0] not in have or len(codes) < 2:
                    codes.append(text)
        return actor_mod.ActorResult(
            agent_class=cls, features=feats, codes=codes[:4], evidence="browser", interim=False,
            probs={c: round(float(p), 4) for c, p in zip(CLASSES, probs)}, prediction_set=pset,
            ood={"score": round(score, 3), "threshold": round(self.ood_thr, 3), "flag": score > self.ood_thr})

    def _shap_reasons(self, X: np.ndarray, cls: str, feats: dict, top: int = 3) -> list[str]:
        """TreeSHAP: features pushing the predicted class above 'human', as analyst text."""
        n = len(actor_mod.FEATURES) + 1
        c = self.actor.predict(X, pred_contrib=True)[0]
        k = CLASSES.index(cls)
        diff = c[k * n:(k + 1) * n - 1] - c[0:n - 1]
        out = []
        for j in np.argsort(-diff):
            if diff[j] <= 0.05 or len(out) >= top:
                break
            name = actor_mod.FEATURES[j]
            text = actor_mod.explain(name, feats) if actor_mod.suspicious(name, feats) else None
            if text:
                out.append(f"{text} [SHAP +{diff[j]:.2f}]")
        if not out:
            out.append("A7: the overall behaviour pattern matches automated sessions, with no single dominant signal")
        return out

    def actor_reasons(self, act: actor_mod.ActorResult) -> list[str]:
        return list(act.codes)

    # ---- fusion -----------------------------------------------------------------------------
    def raw_fraud(self, X: np.ndarray) -> np.ndarray:
        return self.onnx.fusion_raw(X) if self.onnx else self.fusion.predict(X)

    def calibrate(self, p: np.ndarray) -> np.ndarray:
        return np.clip(np.interp(p, self.iso_x, self.iso_y), 1e-4, 1 - 1e-4)

    def fraud_probability(self, ev) -> tuple[float, dict]:
        x = np.array([[float(ev.x[n]) if ev.x.get(n) is not None else np.nan for n in self.fusion_names]])
        p = float(prior_shift(self.calibrate(self.raw_fraud(x))[0], self.pi_train, self.pi_deploy))
        contrib = self.fusion.predict(x, pred_contrib=True)[0][:-1]
        return p, {n: float(v) for n, v in zip(self.fusion_names, contrib)}


_cached: Models | None = None


def load() -> Models:
    global _cached
    if _cached is None:
        _cached = Models()
    return _cached


def logit(p: float) -> float:
    p = min(max(p, 1e-9), 1 - 1e-9)
    return math.log(p / (1 - p))
