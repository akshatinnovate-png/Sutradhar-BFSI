# Model card: Sutradhar actor and fusion models

> **SYNTHETIC.** Trained and evaluated on simulated humans and on scripted bot and agent-harness
> runs. Not validated on real customers. Do not deploy on these results.

| | |
|---|---|
| Version | see `models/meta.json` (`version`); the live version appears on every decision and case file |
| Owner | Sutradhar team (hackathon prototype) |
| Code | `sutradhar/train.py`, `sutradhar/models.py`, `sutradhar/evaluate.py` |
| Results | [results/results.md](../results/results.md) (regenerate with `make models`) |

## What the models do

**Actor classifier.** Given a browser session's privacy-safe event stream, it estimates whether a
human, a scripted bot or an LLM agent is driving. Inputs are the 38 features in `actor.FEATURES`:
automation artefacts, Fitts's-law and Hick–Hyman fits, path shape, typing rhythm against key
distance, think-time against hidden DOM tokens and against visible words, burst ratio and
cross-channel coherence. It is used only when a request carries **no agent signature**: a signed
agent is identified by its key.

**Fusion model.** It combines 36 features from the three channels (actor probabilities, mandate
clause results, agent reputation, payee lineage, principal profile, typology counters) into a
probability of fraud.

## Training

- LightGBM. The actor model is multiclass; fusion is binary with **monotone constraints** from
  `scorer.FUSION_FEATURES`: a clause breach, a lookalike or a mule signal can only raise risk.
- Out-of-fold (5 folds, grouped by account holder) actor probabilities are used as fusion inputs,
  so fusion never learns from in-sample actor scores.
- Early stopping on the validation split. Isotonic calibration on the calibration split.
- **Prior shift** (Saerens et al., 2002): the dataset is about half fraud. At runtime the
  calibrated probability is moved to the deployment fraud rate (`config.BASE_FRAUD_RATE`, 0.2%).

## Guard rails around the model

These are deliberate limits on what a model trained on synthetic data may decide:

1. **Hard controls are not learned.** Signature, replay, key-binding and customer-pause failures
   block outright (C0).
2. **Expert-rule floor.** Deterministic red flags (M, P and K codes) set a minimum probability that
   the model cannot lower.
3. **Safety floors** (C2/C3): undeclared automation, agents without a covering mandate,
   quarantined keys and high-value first payments go to the customer. Automation alone never
   blocks; scripted account opening goes to manual KYC review.
4. **Uncertainty** (C4). The split-conformal actor prediction set (LAC, α = 0.10, never empty) and
   a kNN density guard (99th percentile of calibration-split distances) mark sessions where the
   model is out of its depth. If no deterministic evidence exists, the customer confirms instead
   of the model deciding alone.

All of these live in `scorer.policy`, which the evaluation also calls.

## Explanations

- Actor reasons: TreeSHAP contributions towards the predicted class minus "human". A feature is
  cited only if its value points towards automation (`actor.SUSPICIOUS`).
- Fusion waterfall: TreeSHAP log-odds per fusion feature, shown in the case file.
- Counterfactuals: one fact changed, re-run through the model, the rule floor and the safety floors.

## Evaluation summary

See [results/results.md](../results/results.md) for the current numbers with 95% bootstrap
intervals, the per-typology table, leave-one-framework-out results, ablations, fairness by input
mode and latency.

## Known limitations

- **Simulated humans.** The actor model has never seen a real person. Expect far more overlap
  between humans and good mimics in the field, and recalibrate the conformal and density
  thresholds on real data first.
- **No LLM in the loop.** The agent harnesses reproduce the timing of an LLM agent
  (observation size → think time), not its choices.
- **Small fairness samples.** Friction by input mode is reported, but the counts per mode are
  small. Treat it as a smoke test.
- **Label noise.** Some fraud typologies can produce payments that fit the mandate, and the
  dataset keeps them.
- **A single threshold is cheaper on cost alone.** On the synthetic test set, a fraud-probability
  threshold tuned on the validation split has a lower expected cost than Sutradhar (paired
  bootstrap difference in results.md). Sutradhar's case rests on reasons, mandate checks,
  cryptographic controls, containment and robustness to unseen frameworks, not on beating it here.
- **Cost matrix.** These are the brief's default costs. Onboarding uses a notional exposure of
  ₹25,000 per account. Different matrices move the thresholds; the policy code takes them from
  `config.COST_MATRIX`.

## Privacy

The training data has no key values, field contents or identifiers. Account numbers and payees
are salted hashes, and the device fingerprint is a salted hash of coarse browser traits.
