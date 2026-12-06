# Sutradhar evaluation results

> **SYNTHETIC DATA. Humans are simulated; bots and agents are scripted real-browser runs and simulations. These results validate the pipeline and compare policies on equal terms; they are not field results.**

Model `lgbm-20261206-7fc7e9e6c0` · 361 test sessions of 1600 · generated 2026-12-06T13:02:49

## Expected cost per 1,000 sessions (lower is better, 95% bootstrap CI)

| Policy | ₹ per 1,000 sessions |
|---|---|
| Best single threshold (tuned on val) | 15,199 [2,770, 34,482] |
| **Sutradhar** | 37,116 [11,982, 69,757] |
| Block all automation | 193,961 [169,030, 217,508] |
| Rules only (interim scorer) | 394,516 [257,986, 532,851] |
| Allow everything | 8,565,640 [6,811,126, 10,701,365] |

Rules-only minus Sutradhar: ₹357,400 per 1,000 sessions [234,473, 487,886].

## Headline metrics

| Metric | Value [95% CI] |
|---|---|
| Fraud ROC-AUC (with rule floor) | 0.997 [0.991, 1.000] |
| Fraud ROC-AUC (model only) | 0.997 |
| Fraud PR-AUC | 0.998 [0.993, 1.000] |
| Fraud stopped (not allowed) | 0.995 [0.984, 1.000] |
| Genuine sessions given friction | 0.126 [0.076, 0.176] |
| Unseen-segment fraud stopped | 0.991 [0.966, 1.000] |
| Actor macro-F1 (browser sessions) | 0.970 [0.917, 1.000] |
| Hard-mode automation flagged | 1.000 [1.000, 1.000] |
| Latency p50 / p95 (model path) | 1.124 / 1.936 ms |
| Reference path (Python + LightGBM) p50 / p95 | 1.591 / 2.578 ms |

## Outcomes by typology (test split)

| Typology | Fraud | n | Allow | Step-up | Hold | Block | ₹/1,000 |
|---|---|---|---|---|---|---|---|
| account_takeover | yes | 31 | 0 | 0 | 0 | 31 | 0 |
| coerced_app | yes | 10 | 0 | 0 | 0 | 10 | 0 |
| homoglyph_redirect | yes | 60 | 0 | 0 | 0 | 60 | 0 |
| injected_redirect | yes | 11 | 0 | 0 | 0 | 11 | 0 |
| legit_agent | no | 54 | 53 | 1 | 0 | 0 | 370 |
| legit_onboarding | no | 6 | 6 | 0 | 0 | 0 | 0 |
| legit_payment | no | 13 | 12 | 1 | 0 | 0 | 1,538 |
| mule_farming | yes | 9 | 0 | 0 | 0 | 9 | 0 |
| mule_farming_bot | yes | 5 | 0 | 0 | 0 | 5 | 0 |
| out_of_scope | yes | 13 | 0 | 1 | 0 | 12 | 129,531 |
| scheduled_bill_pay | no | 16 | 0 | 16 | 0 | 0 | 20,000 |
| stagehand_legit | no | 70 | 68 | 2 | 0 | 0 | 571 |
| stagehand_malicious | yes | 50 | 1 | 1 | 0 | 48 | 76,302 |
| synthetic_onboarding | yes | 13 | 0 | 0 | 3 | 10 | 576,923 |

## Actor classifier

Per-class recall: human 1.0, scripted_bot 0.9615, llm_agent 1.0

Conformal coverage 0.976 (target 0.9), mean set size 1.0. OOD flag rate: unseen None, seen 0.024.

| Framework | Provenance | True class | n | Accuracy | Flagged as automation |
|---|---|---|---|---|---|
| browser-use | simulated | llm_agent | 7 | 1.0 | 1.0 |
| ghost-cursor | real-browser | scripted_bot | 8 | 0.875 | 1.0 |
| httpx | simulated | scripted_bot | 4 | 1.0 | 1.0 |
| human | simulated | human | 19 | 1.0 | 0.0 |
| os-level | simulated | scripted_bot | 5 | 1.0 | 1.0 |
| os-level-pyautogui | real-browser | scripted_bot | 7 | 1.0 | 1.0 |
| playwright | real-browser | scripted_bot | 12 | 1.0 | 1.0 |
| playwright-mcp | simulated | llm_agent | 6 | 1.0 | 1.0 |
| puppeteer | real-browser | scripted_bot | 9 | 0.889 | 1.0 |
| selenium | simulated | scripted_bot | 6 | 1.0 | 1.0 |
| trace-replay | simulated | scripted_bot | 1 | 1.0 | 1.0 |

## Leave one framework out (actor retrained without it)

| Held-out framework | n | Flagged as automation |
|---|---|---|
| agent-harness | 92 | 1.0 |
| browser-use | 281 | 0.993 |
| ghost-cursor | 71 | 1.0 |
| httpx | 40 | 1.0 |
| os-level | 21 | 1.0 |
| os-level-pyautogui | 42 | 1.0 |
| playwright | 111 | 1.0 |
| playwright-mcp | 294 | 1.0 |
| puppeteer | 107 | 1.0 |
| selenium | 42 | 1.0 |
| trace-replay | 16 | 0.625 |

## Ablations

| Variant | ROC-AUC | ₹ per 1,000 |
|---|---|---|
| without actor | 0.9967 | 108,883 |
| without authority | 0.9535 | 43,902 |
| without intent | 0.9859 | 561,847 |
| without safety floors | – | 15,454 |
| without rule floor | – | 36,895 |

## Fairness: friction on genuine (simulated) humans by input mode

| Input mode | n | Friction |
|---|---|---|
| mouse | 13 | 0.077 |
| touchpad | 4 | 0.0 |
| touch | 1 | 0.0 |
| keyboard_only | 1 | 0.0 |

Max gap 0.077. Small n: treat as a smoke test, not a fairness claim.


Cost matrix: {'allow': (0.0, 1.0), 'step_up': (20.0, 0.3), 'hold': (150.0, 0.1), 'block': (500.0, 0.0)}; onboarding exposure ₹25,000. Latency: Rust features + ONNX Runtime (actor model, kNN density guard, fusion, calibration, prior shift, policy), n=10000.
