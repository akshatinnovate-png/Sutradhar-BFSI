"""Offline evaluation (make eval) on the held-out test split. Writes results/results.{json,md}.

Every policy is scored with the same cost matrix (config.COST_MATRIX). Sutradhar's own policy
is scorer.policy, the exact function the live service runs, fed by the trained models.

SYNTHETIC: humans are simulated; bots and agents are scripted browser runs or simulated. These
numbers validate the pipeline and compare policies on equal terms. They are not field results.
"""
from __future__ import annotations

import json
import math
import time
from collections import Counter, defaultdict

import lightgbm as lgb
import numpy as np
from sklearn.metrics import average_precision_score, f1_score, roc_auc_score

from . import actor as actor_mod
from . import config, decision, scorer
from .models import CLASSES, Models, actor_matrix, conformal_set, knn_score, prior_shift
from .train import ACTOR_PARAMS, FUSION_PARAMS, DATA, load_rows

OUT = config.ROOT / "results"
ONBOARDING_EXPOSURE_INR = 25_000  # notional loss if a synthetic identity becomes a mule account
B = 1000
RNG = np.random.default_rng(7)
BANNER = ("SYNTHETIC DATA. Humans are simulated; bots and agents are scripted real-browser runs and simulations. "
          "These results validate the pipeline and compare policies on equal terms; they are not field results.")


def exposure(r):
    return r["amount"] if r["kind"] == "payment" else ONBOARDING_EXPOSURE_INR


def realised_cost(action: str, fraud: int, amt: float) -> float:
    L, f = config.COST_MATRIX[action]
    return f * amt if fraud else L


# ------------------------------------------------------------------------------ scoring rows
def actor_outputs(m: Models, rows):
    """Actor probabilities, conformal sets and OOD flags for rows with behaviour."""
    out = {}
    ar = [r for r in rows if r.get("actor")]
    if not ar:
        return out
    X = actor_matrix([r["actor"] for r in ar])
    P = m.actor.predict(X)
    sc = knn_score(m.ranker.transform(X), m.ood_ref, m.ood_k)
    for r, p, s in zip(ar, P, sc):
        out[r["id"]] = {"probs": p, "cls": CLASSES[int(np.argmax(p))],
                        "set": conformal_set(p, m.qhat),
                        "ood": {"score": float(s), "threshold": m.ood_thr, "flag": bool(s > m.ood_thr)}}
    return out


def fusion_x(rows, act):
    X = []
    for r in rows:
        x = dict(r["x"])
        a = act.get(r["id"])
        if a and r["channel"] == "browser":
            x["p_human"], x["p_bot"], x["p_agent"] = (float(v) for v in a["probs"])
            x["actor_ood"] = float(a["ood"]["flag"])
        X.append([np.nan if x.get(n) is None else float(x[n]) for n in scorer.FUSION_NAMES])
    return np.array(X, float)


def model_p(m: Models, X):
    return prior_shift(m.calibrate(m.raw_fraud(X)), m.pi_train, m.pi_deploy)


def run_policy(rows, p, act, *, floors=True, rule_floor=True):
    acts = []
    for r, pi in zip(rows, p):
        det = [k for c, k in r["items"] if c[0] in "MPK" and scorer.WEIGHTS.get(k, 0) > 0]
        if rule_floor and det:
            pi = max(pi, scorer.rules_probability(det))
        if r["hard"]:
            pi = max(pi, 0.999)
        a = act.get(r["id"]) if r["channel"] == "browser" else None
        if not floors:
            acts.append(decision.choose(pi, exposure(r))[0] if not r["hard"] else "block")
            continue
        codes = [c for c, k in r["items"] if scorer.WEIGHTS.get(k, 0) > 0 or c[0] == "A"]
        action = scorer.policy(pi, exposure(r), hard=bool(r["hard"]), codes=codes, channel=r["channel"], kind=r["kind"],
                               actor_class=a["cls"] if a else ("llm_agent" if r["channel"] == "agent" else None),
                               ood=a["ood"] if a else None, prediction_set=a["set"] if a else None,
                               mandate_ok=r["mandate_ok"], quarantined=bool(r["x"].get("agent_quarantined")),
                               paid_before=r["paid_before"])[0]
        acts.append(action)
    return acts


def rules_p(rows):
    return np.array([scorer.rules_probability([k for _, k in r["items"]]) for r in rows])


# ------------------------------------------------------------------------------ metrics + CIs
def boot(fn, n, *arrays):
    """Mean and 95% percentile bootstrap interval of fn over row resamples."""
    est = fn(*arrays)
    vals = []
    for _ in range(B):
        idx = RNG.integers(0, n, n)
        try:
            vals.append(fn(*[a[idx] for a in arrays]))
        except ValueError:
            continue
    lo, hi = np.percentile(vals, [2.5, 97.5])
    return {"mean": round(float(est), 4), "lo": round(float(lo), 4), "hi": round(float(hi), 4)}


def costs_of(rows, actions):
    return np.array([realised_cost(a, r["label_fraud"], exposure(r)) for r, a in zip(rows, actions)])


def per_1000(c):
    return 1000 * c.mean()


def evaluate() -> dict:
    t0 = time.time()
    rows = load_rows()
    manifest = json.loads((DATA / "MANIFEST.json").read_text(encoding="utf-8"))
    m = Models()
    if not m.ready:
        raise SystemExit("No trained models: run `make train` first.")
    split = defaultdict(list)
    for r in rows:
        split[r["split"]].append(r)
    test, val = split["test"], split["val"]
    act = actor_outputs(m, rows)
    y = np.array([r["label_fraud"] for r in test])
    p_test = model_p(m, fusion_x(test, act))
    p_val = model_p(m, fusion_x(val, act))

    # ---- policies
    policies = {
        "sutradhar": run_policy(test, p_test, act),
        "allow_all": ["allow"] * len(test),
        "rules_only": run_policy(test, rules_p(test), act, rule_floor=False),
    }
    # Best single threshold on the model's probability (allow below, block above), tuned on val.
    yv = np.array([r["label_fraud"] for r in val])
    grid = np.unique(np.concatenate([[0, 1], np.quantile(p_val, np.linspace(0, 1, 201))]))
    best_t = min(grid, key=lambda t: sum(realised_cost("block" if pv > t else "allow", f, exposure(r))
                                          for r, pv, f in zip(val, p_val, yv)))
    policies["best_threshold"] = ["block" if pv > best_t else "allow" for pv in p_test]
    # Block anything automated: the 'just stop the bots' policy.
    policies["block_undeclared_bots"] = ["block" if (r["channel"] == "agent" or (act.get(r["id"], {}).get("cls", "human") != "human"))
                                         else a for r, a in zip(test, policies["sutradhar"])]
    cost = {k: costs_of(test, v) for k, v in policies.items()}
    n = len(test)
    cost_per_1000 = {k: boot(per_1000, n, c) for k, c in cost.items()}
    diff = boot(lambda a, b: per_1000(a) - per_1000(b), n, cost["rules_only"], cost["sutradhar"])
    # Paired: the same resampled sessions for both policies, so the interval is for the gap itself.
    vs_threshold = boot(lambda a, b: per_1000(a) - per_1000(b), n, cost["sutradhar"], cost["best_threshold"])

    # ---- discrimination (model probability before floors)
    p_full = np.array([max(pi, scorer.rules_probability([k for c, k in r["items"] if c[0] in "MPK" and scorer.WEIGHTS.get(k, 0) > 0]))
                       if any(c[0] in "MPK" for c in r["codes"]) else pi for r, pi in zip(test, p_test)])
    p_full = np.where([bool(r["hard"]) for r in test], np.maximum(p_full, 0.999), p_full)
    roc = boot(roc_auc_score, n, y, p_full)
    pr = boot(average_precision_score, n, y, p_full)
    roc_model_only = round(float(roc_auc_score(y, p_test)), 4)

    acts = np.array(policies["sutradhar"])
    fraud = y == 1
    unseen = np.array([r["unseen"] for r in test])
    stopped = acts != "allow"
    unseen_recall = boot(lambda s, f: s[f].mean(), int(unseen.sum()), stopped[unseen], fraud[unseen]) if (unseen & fraud).any() else None
    recall_all = boot(lambda s, f: s[f].mean(), n, stopped, fraud)
    legit_friction = boot(lambda s, f: s[~f].mean(), n, stopped, fraud)

    by_typology = {}
    for typ in sorted({r["typology"] for r in test}):
        idx = [i for i, r in enumerate(test) if r["typology"] == typ]
        a = Counter(acts[idx])
        by_typology[typ] = {"n": len(idx), "fraud": int(test[idx[0]]["label_fraud"]), **{k: a.get(k, 0) for k in config.ACTIONS},
                            "cost_per_1000": round(per_1000(cost["sutradhar"][idx]), 1)}

    # ---- actor classifier
    at = [r for r in test if r.get("actor") and r["label_class"] in CLASSES and r["channel"] == "browser"]
    ya = np.array([CLASSES.index(r["label_class"]) for r in at])
    pa = np.array([CLASSES.index(act[r["id"]]["cls"]) for r in at])
    macro = boot(lambda a, b: f1_score(a, b, average="macro"), len(at), ya, pa)
    per_class = {c: round(float((pa[ya == i] == i).mean()), 4) if (ya == i).any() else None for i, c in enumerate(CLASSES)}
    hard = np.array([r["hard_mode"] for r in at])
    nonhuman = ya != 0
    hard_recall = boot(lambda a, b: (b != 0).mean(), int((hard & nonhuman).sum()), ya[hard & nonhuman], pa[hard & nonhuman]) \
        if (hard & nonhuman).any() else None
    cover = float(np.mean([r["label_class"] in act[r["id"]]["set"] for r in at]))
    set_size = float(np.mean([len(act[r["id"]]["set"]) for r in at]))
    ood_unseen = float(np.mean([act[r["id"]]["ood"]["flag"] for r in at if r["unseen"]])) if any(r["unseen"] for r in at) else None
    ood_seen = float(np.mean([act[r["id"]]["ood"]["flag"] for r in at if not r["unseen"]]))
    by_framework = {}
    for fw in sorted({r["framework"] for r in at}):
        idx = [i for i, r in enumerate(at) if r["framework"] == fw]
        prov = Counter(at[i]["provenance"] for i in idx).most_common(1)[0][0]
        by_framework[fw] = {"n": len(idx), "provenance": prov, "true": at[idx[0]]["label_class"],
                            "accuracy": round(float((pa[idx] == ya[idx]).mean()), 3),
                            "flagged_automation": round(float((pa[idx] != 0).mean()), 3)}

    # ---- fairness: friction on genuine humans by input mode
    fair = {}
    for i, r in enumerate(test):
        if r["label_class"] == "human" and not r["label_fraud"]:
            fair.setdefault(r["input_mode"] or "unknown", []).append(acts[i] != "allow")
    fairness = {k: {"n": len(v), "friction": round(float(np.mean(v)), 3)} for k, v in fair.items()}
    gap = round(max(v["friction"] for v in fairness.values()) - min(v["friction"] for v in fairness.values()), 3) if fairness else None

    # ---- ablations (retrain fusion without a channel; same policy and floors)
    ablations = {}
    trX = fusion_x(split["train"], _oof_actor(split["train"]))
    ytr = np.array([r["label_fraud"] for r in split["train"]])
    vaX = fusion_x(val, act)
    teX = fusion_x(test, act)
    for chan in ("actor", "authority", "intent"):
        drop = [i for i, (_, c, _) in enumerate(scorer.FUSION_FEATURES) if c == chan]
        Xa, Va, Ta = trX.copy(), vaX.copy(), teX.copy()
        for M_ in (Xa, Va, Ta):
            M_[:, drop] = np.nan
        mdl = lgb.train(FUSION_PARAMS, lgb.Dataset(Xa, ytr), 600, valid_sets=[lgb.Dataset(Va, yv)],
                        callbacks=[lgb.early_stopping(40, verbose=False)])
        pv = mdl.predict(Ta)
        pv = prior_shift(np.interp(pv, m.iso_x, m.iso_y).clip(1e-4, 1 - 1e-4), m.pi_train, m.pi_deploy)
        a_abl = run_policy(test, pv, act)
        ablations[f"without_{chan}"] = {"roc_auc": round(float(roc_auc_score(y, pv)), 4),
                                        "cost_per_1000": round(per_1000(costs_of(test, a_abl)), 1)}
    ablations["without_safety_floors"] = {"cost_per_1000": round(per_1000(costs_of(test, run_policy(test, p_test, act, floors=False))), 1)}
    ablations["without_rule_floor"] = {"cost_per_1000": round(per_1000(costs_of(test, run_policy(test, p_test, act, rule_floor=False))), 1)}

    # ---- leave-one-framework-out (actor): can it flag automation it never saw?
    lofo = {}
    allb = [r for r in rows if r.get("actor") and r["label_class"] in CLASSES and r["split"] in ("train", "val")]
    for fw in sorted({r["framework"] for r in allb if r["label_class"] != "human"}):
        tr = [r for r in allb if r["framework"] != fw]
        held = [r for r in rows if r.get("actor") and r["framework"] == fw]
        mdl = lgb.train(ACTOR_PARAMS, lgb.Dataset(actor_matrix([r["actor"] for r in tr]),
                                                  [CLASSES.index(r["label_class"]) for r in tr]), m.meta["rounds"]["actor"] or 200)
        ph = mdl.predict(actor_matrix([r["actor"] for r in held]))
        lofo[fw] = {"n": len(held), "flagged_automation": round(float((ph.argmax(1) != 0).mean()), 3)}

    # ---- latency: features + actor model + fusion + policy, per session
    lat = _latency(m, [r for r in rows if r["split"] == "test"])

    res = {
        "provenance_banner": BANNER,
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "model": m.version,
        "dataset": {"sessions": len(rows), "test_sessions": n, "by_segment_and_provenance": manifest["by_segment_and_provenance"]},
        "cost_matrix": config.COST_MATRIX, "onboarding_exposure_inr": ONBOARDING_EXPOSURE_INR,
        "headline": {
            "cost_per_1000": cost_per_1000, "rules_minus_sutradhar_per_1000": diff,
            "sutradhar_minus_best_threshold_per_1000": vs_threshold,
            "roc_auc": roc, "pr_auc": pr, "roc_auc_model_only": roc_model_only,
            "fraud_stopped": recall_all, "legit_friction": legit_friction,
            "unseen_recall": unseen_recall, "actor_macro_f1": macro, "hard_mode_recall": hard_recall,
            "latency_p50_ms": lat["p50"], "latency_p95_ms": lat["p95"],
        },
        "best_threshold": round(float(best_t), 6),
        "by_typology": by_typology,
        "actor": {"per_class_recall": per_class, "conformal_coverage": round(cover, 3), "conformal_target": 1 - m.meta["conformal"]["alpha"],
                  "mean_set_size": round(set_size, 3), "ood_flag_rate_unseen": ood_unseen, "ood_flag_rate_seen": round(ood_seen, 3),
                  "by_framework": by_framework},
        "fairness": {"friction_on_genuine_humans_by_input_mode": fairness, "max_gap": gap},
        "ablations": ablations,
        "leave_one_framework_out": lofo,
        "latency": lat,
        "seconds": round(time.time() - t0, 1),
    }
    OUT.mkdir(exist_ok=True)
    (OUT / "results.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    (OUT / "results.md").write_text(markdown(res), encoding="utf-8")
    print(markdown(res))
    return res


def _oof_actor(train_rows):
    """Out-of-fold actor outputs for the train split (as used to train the fusion model)."""
    from sklearn.model_selection import GroupKFold
    ar = [r for r in train_rows if r.get("actor") and r["label_class"] in CLASSES]
    X = actor_matrix([r["actor"] for r in ar])
    yy = np.array([CLASSES.index(r["label_class"]) for r in ar])
    P = np.zeros((len(ar), 3))
    for tr, te in GroupKFold(5).split(X, yy, [r["principal"] for r in ar]):
        P[te] = lgb.train(ACTOR_PARAMS, lgb.Dataset(X[tr], yy[tr]), 200).predict(X[te])
    return {r["id"]: {"probs": p, "ood": {"flag": False}} for r, p in zip(ar, P)}


def _latency(m: Models, rows, n: int = 10_000):
    """Wall-clock per decision for the model path (no network, no database), two ways:
    reference (Python features + LightGBM) and fast (Rust features + ONNX Runtime)."""
    import random
    from .gen import sim
    streams = [r for r in rows if r.get("x")]
    sess = [sim.make(k, random.Random(i), "payment") for i, k in enumerate(["human", "scripted", "llm", "hard"] * 13)]
    raw = [(json.dumps(s["events"]), json.dumps(s["meta"])) for s in sess]
    onnx = m.onnx
    out = {"n": n}
    paths = [("reference", False)] + ([("fast", True)] if onnx is not None and actor_mod._fast is not None else [])
    for label, fast in paths:
        times = []
        for i in range(n):
            j = i % len(sess)
            r = streams[i % len(streams)]
            t = time.perf_counter()
            if fast:
                f = actor_mod._fast.actor_features(*raw[j])
            else:
                f = actor_mod.features(sess[j]["events"], sess[j]["meta"])
            X = actor_matrix([f])
            pa = onnx.actor_probs(X) if fast else m.actor.predict(X)
            knn_score(m.ranker.transform(X), m.ood_ref, m.ood_k)
            x = dict(r["x"])
            x["p_human"], x["p_bot"], x["p_agent"] = (float(v) for v in pa[0])
            xv = np.array([[np.nan if x.get(k) is None else float(x[k]) for k in scorer.FUSION_NAMES]])
            raw_p = onnx.fusion_raw(xv) if fast else m.fusion.predict(xv)
            p = float(prior_shift(m.calibrate(raw_p), m.pi_train, m.pi_deploy)[0])
            scorer.policy(p, r["amount"] or 1.0, hard=False, codes=[], channel="browser", kind="payment", actor_class="human",
                          ood=None, prediction_set=None, mandate_ok=False, quarantined=False, paid_before=True)
            times.append((time.perf_counter() - t) * 1000)
        times.sort()
        out[label] = {"p50": round(times[n // 2], 3), "p95": round(times[int(n * 0.95)], 3), "p99": round(times[int(n * 0.99)], 3)}
    best = out.get("fast", out["reference"])
    out.update(p50=best["p50"], p95=best["p95"],
               path=("Rust features + ONNX Runtime" if "fast" in out else "Python features + LightGBM")
               + " (actor model, kNN density guard, fusion, calibration, prior shift, policy)")
    return out


def _ci(v):
    return "–" if v is None else f"{v['mean']:.3f} [{v['lo']:.3f}, {v['hi']:.3f}]"


def markdown(r: dict) -> str:
    H = r["headline"]
    names = {"sutradhar": "**Sutradhar**", "allow_all": "Allow everything", "rules_only": "Rules only (interim scorer)",
             "best_threshold": "Best single threshold (tuned on val)", "block_undeclared_bots": "Block all automation"}
    L = [f"# Sutradhar evaluation results\n\n> **{r['provenance_banner']}**\n",
         f"Model `{r['model']}` · {r['dataset']['test_sessions']} test sessions of {r['dataset']['sessions']} · generated {r['generated_at']}\n",
         "## Expected cost per 1,000 sessions (lower is better, 95% bootstrap CI)\n", "| Policy | ₹ per 1,000 sessions |", "|---|---|"]
    for k, v in sorted(H["cost_per_1000"].items(), key=lambda kv: kv[1]["mean"]):
        L.append(f"| {names.get(k, k)} | {v['mean']:,.0f} [{v['lo']:,.0f}, {v['hi']:,.0f}] |")
    d = H["rules_minus_sutradhar_per_1000"]
    t = H["sutradhar_minus_best_threshold_per_1000"]
    L += [f"\nRules-only minus Sutradhar: ₹{d['mean']:,.0f} per 1,000 sessions [{d['lo']:,.0f}, {d['hi']:,.0f}].",
          f"Sutradhar minus best single threshold (paired): ₹{t['mean']:,.0f} [{t['lo']:,.0f}, {t['hi']:,.0f}]"
          + (" — the interval includes zero: on this test set the two cannot be told apart.\n" if t["lo"] <= 0 <= t["hi"] else ".\n"),
          "## Headline metrics\n", "| Metric | Value [95% CI] |", "|---|---|",
          f"| Fraud ROC-AUC (with rule floor) | {_ci(H['roc_auc'])} |", f"| Fraud ROC-AUC (model only) | {H['roc_auc_model_only']:.3f} |",
          f"| Fraud PR-AUC | {_ci(H['pr_auc'])} |", f"| Fraud stopped (not allowed) | {_ci(H['fraud_stopped'])} |",
          f"| Genuine sessions given friction | {_ci(H['legit_friction'])} |", f"| Unseen-segment fraud stopped | {_ci(H['unseen_recall'])} |",
          f"| Actor macro-F1 (browser sessions) | {_ci(H['actor_macro_f1'])} |", f"| Hard-mode automation flagged | {_ci(H['hard_mode_recall'])} |",
          f"| Latency p50 / p95 (model path) | {H['latency_p50_ms']} / {H['latency_p95_ms']} ms |",
          *([f"| Reference path (Python + LightGBM) p50 / p95 | {r['latency']['reference']['p50']} / {r['latency']['reference']['p95']} ms |"]
            if "reference" in r["latency"] else []),
          "\n## Outcomes by typology (test split)\n", "| Typology | Fraud | n | Allow | Step-up | Hold | Block | ₹/1,000 |", "|---|---|---|---|---|---|---|---|"]
    for k, v in r["by_typology"].items():
        L.append(f"| {k} | {'yes' if v['fraud'] else 'no'} | {v['n']} | {v['allow']} | {v['step_up']} | {v['hold']} | {v['block']} | {v['cost_per_1000']:,.0f} |")
    A = r["actor"]
    L += ["\n## Actor classifier\n", f"Per-class recall: " + ", ".join(f"{k} {v}" for k, v in A["per_class_recall"].items()),
          f"\nConformal coverage {A['conformal_coverage']} (target {A['conformal_target']}), mean set size {A['mean_set_size']}. "
          f"OOD flag rate: unseen {A['ood_flag_rate_unseen']}, seen {A['ood_flag_rate_seen']}.\n",
          "| Framework | Provenance | True class | n | Accuracy | Flagged as automation |", "|---|---|---|---|---|---|"]
    for k, v in A["by_framework"].items():
        L.append(f"| {k} | {v['provenance']} | {v['true']} | {v['n']} | {v['accuracy']} | {v['flagged_automation']} |")
    L += ["\n## Leave one framework out (actor retrained without it)\n", "| Held-out framework | n | Flagged as automation |", "|---|---|---|"]
    for k, v in r["leave_one_framework_out"].items():
        L.append(f"| {k} | {v['n']} | {v['flagged_automation']} |")
    L += ["\n## Ablations\n", "| Variant | ROC-AUC | ₹ per 1,000 |", "|---|---|---|"]
    for k, v in r["ablations"].items():
        L.append(f"| {k.replace('_', ' ')} | {v.get('roc_auc', '–')} | {v['cost_per_1000']:,.0f} |")
    F = r["fairness"]
    L += ["\n## Fairness: friction on genuine (simulated) humans by input mode\n", "| Input mode | n | Friction |", "|---|---|---|"]
    for k, v in F["friction_on_genuine_humans_by_input_mode"].items():
        L.append(f"| {k} | {v['n']} | {v['friction']} |")
    L.append(f"\nMax gap {F['max_gap']}. Small n: treat as a smoke test, not a fairness claim.\n")
    L.append(f"\nCost matrix: {r['cost_matrix']}; onboarding exposure ₹{r['onboarding_exposure_inr']:,}. Latency: {r['latency']['path']}, n={r['latency']['n']}.\n")
    return "\n".join(L)


if __name__ == "__main__":
    evaluate()
