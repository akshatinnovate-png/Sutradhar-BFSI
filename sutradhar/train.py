"""Train the actor classifier and the fusion model from data/dataset (python -m sutradhar.train).

1. Actor: 3-class LightGBM on the train split, early-stopped on val. Out-of-fold probabilities
   (5 folds grouped by account holder) feed the fusion model, so it never sees in-sample scores.
2. Uncertainty: split-conformal LAC on the cal split (alpha 0.10) and a kNN density guard in
   quantile-rank space whose threshold is the 99th percentile of cal-split scores.
3. Fusion: binary LightGBM over scorer.FUSION_NAMES with monotone constraints from the feature
   table (a mandate breach or a lookalike payee can only raise risk), early-stopped on val.
4. Calibration: isotonic regression on the cal split; the deployment prior is applied at runtime.

Every number this produces is from SYNTHETIC or scripted sessions: see data/dataset/MANIFEST.json.
"""
from __future__ import annotations

import gzip
import hashlib
import json
import time
from pathlib import Path

import lightgbm as lgb
import numpy as np
from sklearn.isotonic import IsotonicRegression
from sklearn.model_selection import GroupKFold

from . import actor as actor_mod
from . import config
from .models import CLASSES, MODEL_DIR, QuantileRanker, actor_matrix, knn_score
from .scorer import FUSION_FEATURES, FUSION_NAMES

DATA = config.ROOT / "data" / "dataset"
ALPHA = 0.10
OOD_K = 5
ACTOR_PARAMS = dict(objective="multiclass", num_class=3, learning_rate=0.05, num_leaves=15, min_data_in_leaf=8,
                    feature_fraction=0.8, bagging_fraction=0.8, bagging_freq=1, lambda_l2=1.0, verbose=-1, seed=7,
                    deterministic=True, num_threads=4)
FUSION_PARAMS = dict(objective="binary", learning_rate=0.05, num_leaves=15, min_data_in_leaf=10, feature_fraction=0.9,
                     bagging_fraction=0.8, bagging_freq=1, lambda_l2=1.0, verbose=-1, seed=7, deterministic=True,
                     num_threads=4, monotone_constraints=[s for _, _, s in FUSION_FEATURES],
                     monotone_constraints_method="advanced")


def load_rows(path: Path = DATA) -> list[dict]:
    with gzip.open(path / "rows.jsonl.gz", "rt", encoding="utf-8") as fh:
        return [json.loads(line) for line in fh]


def _fit(params, X, y, Xv, yv, rounds=600):
    d = lgb.Dataset(X, y, free_raw_data=False)
    dv = lgb.Dataset(Xv, yv, reference=d)
    return lgb.train(params, d, rounds, valid_sets=[dv], callbacks=[lgb.early_stopping(40, verbose=False)])


def actor_rows(rows):
    return [r for r in rows if r.get("actor") and r.get("label_class") in CLASSES]


def train_actor(rows):
    ar = actor_rows(rows)
    by = {sp: [r for r in ar if r["split"] == sp] for sp in ("train", "val", "cal", "test")}
    X = {sp: actor_matrix([r["actor"] for r in v]) for sp, v in by.items()}
    y = {sp: np.array([CLASSES.index(r["label_class"]) for r in v]) for sp, v in by.items()}
    model = _fit(ACTOR_PARAMS, X["train"], y["train"], X["val"], y["val"])
    rounds = model.best_iteration or model.current_iteration()

    # Out-of-fold probabilities for the fusion model's training rows.
    oof = np.zeros((len(by["train"]), 3))
    groups = [r["principal"] for r in by["train"]]
    for tr, te in GroupKFold(n_splits=5).split(X["train"], y["train"], groups):
        m = lgb.train(ACTOR_PARAMS, lgb.Dataset(X["train"][tr], y["train"][tr]), rounds)
        oof[te] = m.predict(X["train"][te])

    # Conformal (LAC): nonconformity 1 - p(true class) on cal.
    pc = model.predict(X["cal"])
    s = 1 - pc[np.arange(len(pc)), y["cal"]]
    n = len(s)
    qhat = float(np.quantile(s, min(1.0, np.ceil((n + 1) * (1 - ALPHA)) / n), method="higher"))

    # Density guard.
    ranker = QuantileRanker.fit(X["train"])
    ref = ranker.transform(X["train"])
    d_cal = knn_score(ranker.transform(X["cal"]), ref, OOD_K)
    thr = float(np.quantile(d_cal, 0.99))

    probs = {}
    ood = {}
    for sp in ("train", "val", "cal", "test"):
        if not by[sp]:
            continue
        P = oof if sp == "train" else model.predict(X[sp])
        Z = ranker.transform(X[sp])
        if sp == "train":  # leave-self-out
            d = np.sqrt(((Z[:, None, :] - ref[None, :, :]) ** 2).sum(-1))
            d.sort(axis=1)
            sc = d[:, 1:OOD_K + 1].mean(axis=1)
        else:
            sc = knn_score(Z, ref, OOD_K)
        for r, p, o in zip(by[sp], P, sc):
            probs[r["id"]] = p
            ood[r["id"]] = float(o)
    return model, qhat, ranker, ref, thr, probs, ood


def fusion_matrix(rows, probs, ood, thr):
    X = []
    for r in rows:
        x = dict(r["x"])
        if r["id"] in probs and r["channel"] == "browser":
            x["p_human"], x["p_bot"], x["p_agent"] = (float(v) for v in probs[r["id"]])
            x["actor_ood"] = float(ood[r["id"]] > thr)
        X.append([np.nan if x.get(n) is None else float(x[n]) for n in FUSION_NAMES])
    return np.array(X, float)


def train(rows=None, out: Path = MODEL_DIR) -> dict:
    t = time.time()
    rows = rows or load_rows()
    manifest = json.loads((DATA / "MANIFEST.json").read_text(encoding="utf-8"))
    actor, qhat, ranker, ref, thr, probs, ood = train_actor(rows)

    split = {sp: [r for r in rows if r["split"] == sp] for sp in ("train", "val", "cal", "test")}
    X = {sp: fusion_matrix(v, probs, ood, thr) for sp, v in split.items()}
    y = {sp: np.array([r["label_fraud"] for r in v]) for sp, v in split.items()}
    fusion = _fit(FUSION_PARAMS, X["train"], y["train"], X["val"], y["val"])
    raw_cal = fusion.predict(X["cal"])
    iso = IsotonicRegression(out_of_bounds="clip", y_min=0.0, y_max=1.0).fit(raw_cal, y["cal"])

    digest = hashlib.sha256((DATA / "rows.jsonl.gz").read_bytes()).hexdigest()[:10]
    meta = {
        "version": f"lgbm-{time.strftime('%Y%m%d')}-{digest}",
        "trained_at": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "dataset": {"sha256_10": digest, "sessions": len(rows), "provenance": manifest.get("by_segment_and_provenance")},
        "provenance_warning": "SYNTHETIC: trained on simulated humans and on scripted bot and agent-harness runs. "
                              "Not validated on real customers.",
        "actor_features": actor_mod.FEATURES,
        "fusion_features": FUSION_NAMES,
        "monotone": {n: s for n, _, s in FUSION_FEATURES if s},
        "isotonic": {"x": iso.X_thresholds_.tolist(), "y": iso.y_thresholds_.tolist()},
        "conformal": {"alpha": ALPHA, "qhat": qhat, "method": "split conformal, LAC score"},
        "ood": {"k": OOD_K, "threshold": thr, "knots": [k.tolist() for k in ranker.knots], "quantile": 0.99},
        "priors": {"train": float(y["train"].mean()), "deploy": config.BASE_FRAUD_RATE},
        "rounds": {"actor": actor.best_iteration, "fusion": fusion.best_iteration},
    }
    out.mkdir(parents=True, exist_ok=True)
    actor.save_model(str(out / "actor.txt"), num_iteration=actor.best_iteration)
    fusion.save_model(str(out / "fusion.txt"), num_iteration=fusion.best_iteration)
    np.save(out / "ood_ref.npy", ref.astype(np.float32))
    (out / "meta.json").write_text(json.dumps(meta, indent=1), encoding="utf-8")
    print(f"trained {meta['version']} in {time.time() - t:.1f} s: actor {actor.best_iteration} rounds, "
          f"fusion {fusion.best_iteration} rounds, conformal q-hat {qhat:.3f}, OOD threshold {thr:.3f}")
    return meta


if __name__ == "__main__":
    train()
