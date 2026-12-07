# Sutradhar evaluation results

> **SYNTHETIC DATA. Humans are simulated; bots and agents are scripted real-browser runs and simulations. These results validate the pipeline and compare policies on equal terms; they are not field results.**

Model `lgbm-20261206-bc1120fde9` · 330 test sessions of 1600 · generated 2026-12-06T14:19:07

## Expected cost per 1,000 sessions (lower is better, 95% bootstrap CI)

| Policy | ₹ per 1,000 sessions |
|---|---|
| Best single threshold (tuned on val) | 21,791 [0, 55,624] |
| **Sutradhar** | 37,885 [11,126, 75,412] |
| Block all automation | 182,394 [156,053, 206,063] |
| Rules only (interim scorer) | 321,690 [200,680, 473,911] |
| Allow everything | 7,766,988 [5,833,722, 9,945,406] |

Rules-only minus Sutradhar: ₹283,805 per 1,000 sessions [166,637, 417,998].
Sutradhar minus best single threshold (paired): ₹16,094 [3,145, 30,758].

## Headline metrics

| Metric | Value [95% CI] |
|---|---|
| Fraud ROC-AUC (with rule floor) | 0.992 [0.979, 1.000] |
| Fraud ROC-AUC (model only) | 0.992 |
| Fraud PR-AUC | 0.995 [0.987, 1.000] |
| Fraud stopped (not allowed) | 0.990 [0.973, 1.000] |
| Genuine sessions given friction | 0.223 [0.155, 0.288] |
| Unseen-segment fraud stopped | 0.991 [0.971, 1.000] |
| Actor macro-F1 (browser sessions) | 0.977 [0.924, 1.000] |
| Hard-mode automation flagged | 1.000 [1.000, 1.000] |
| Latency p50 / p95 (model path) | 0.917 / 1.384 ms |
| Reference path (Python + LightGBM) p50 / p95 | 1.423 / 1.951 ms |

## Outcomes by typology (test split)

| Typology | Fraud | n | Allow | Step-up | Hold | Block | ₹/1,000 |
|---|---|---|---|---|---|---|---|
| account_takeover | yes | 24 | 0 | 0 | 0 | 24 | 0 |
| coerced_app | yes | 7 | 0 | 0 | 0 | 7 | 0 |
| homoglyph_redirect | yes | 60 | 0 | 0 | 0 | 60 | 0 |
| injected_redirect | yes | 15 | 0 | 0 | 0 | 15 | 0 |
| legit_agent | no | 28 | 24 | 4 | 0 | 0 | 2,857 |
| legit_onboarding | no | 3 | 3 | 0 | 0 | 0 | 0 |
| legit_payment | no | 16 | 13 | 2 | 1 | 0 | 11,875 |
| mule_farming | yes | 8 | 0 | 0 | 0 | 8 | 0 |
| mule_farming_bot | yes | 10 | 0 | 3 | 0 | 7 | 343,650 |
| out_of_scope | yes | 9 | 1 | 0 | 0 | 8 | 467,111 |
| scheduled_bill_pay | no | 22 | 0 | 22 | 0 | 0 | 20,000 |
| stagehand_legit | no | 70 | 68 | 2 | 0 | 0 | 571 |
| stagehand_malicious | yes | 50 | 1 | 2 | 0 | 47 | 82,230 |
| synthetic_onboarding | yes | 8 | 0 | 0 | 0 | 8 | 0 |

## Actor classifier

Per-class recall: human 1.0, scripted_bot 0.9821, llm_agent 1.0

Conformal coverage 0.988 (target 0.9), mean set size 1.0. OOD flag rate: unseen None, seen 0.012.

| Framework | Provenance | True class | n | Accuracy | Flagged as automation |
|---|---|---|---|---|---|
| browser-use | simulated | llm_agent | 1 | 1.0 | 1.0 |
| ghost-cursor | real-browser | scripted_bot | 9 | 0.889 | 1.0 |
| httpx | simulated | scripted_bot | 6 | 1.0 | 1.0 |
| human | simulated | human | 19 | 1.0 | 0.0 |
| os-level | simulated | scripted_bot | 4 | 1.0 | 1.0 |
| os-level-pyautogui | real-browser | scripted_bot | 3 | 1.0 | 1.0 |
| playwright | real-browser | scripted_bot | 16 | 1.0 | 1.0 |
| playwright-mcp | simulated | llm_agent | 7 | 1.0 | 1.0 |
| puppeteer | real-browser | scripted_bot | 8 | 1.0 | 1.0 |
| selenium | simulated | scripted_bot | 8 | 1.0 | 1.0 |
| trace-replay | simulated | scripted_bot | 2 | 1.0 | 1.0 |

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
| trace-replay | 16 | 0.5 |

## Ablations

| Variant | ROC-AUC | ₹ per 1,000 |
|---|---|---|
| without actor | 0.9927 | 49,967 |
| without authority | 0.9375 | 81,986 |
| without intent | 0.9808 | 512,523 |
| without safety floors | – | 36,673 |
| without rule floor | – | 37,006 |

## Fairness: friction on genuine (simulated) humans by input mode

| Input mode | n | Friction |
|---|---|---|
| touchpad | 5 | 0.2 |
| keyboard_only | 2 | 0.5 |
| touch | 2 | 0.5 |
| mouse | 9 | 0.0 |
| screen_reader | 1 | 0.0 |

Max gap 0.5. Small n: treat as a smoke test, not a fairness claim.


Cost matrix: {'allow': (0.0, 1.0), 'step_up': (20.0, 0.3), 'hold': (150.0, 0.1), 'block': (500.0, 0.0)}; onboarding exposure ₹25,000. Latency: Rust features + ONNX Runtime (actor model, kNN density guard, fusion, calibration, prior shift, policy), n=10000.
