# Sutradhar build plan: MVP plus all five stretch goals

Status as of 6 Dec 2026. Finals 15–18 Dec; report and video due 14 Dec.
Legend: ✅ built · 🟡 partly built (interim) · ⬜ not started.

## Open inputs (defaults in force until answered)

| # | Input | Default in force |
|---|---|---|
| Q1 | Perfios brief: exact event schema, cost matrix, metric definitions | Schema from the proposal (brief fields + Appendix B); cost matrix from Appendix A |
| Q2 | Human sessions (120 planned, ≥ 50 required) | Collection site built (`/study`); the team hosts it and recruits |
| Q3 | Where LLM agents run | GPU machine with Ollama (Qwen, Llama) + one hosted model |
| Q4 | Hosted model + API key (data generation and mandate drafting only) | Claude via a credential, declared in the report |
| Q5 | PaySim / IEEE-CIS (Kaggle credentials) | Own principal-history generator; derived statistics only, never redistributed |

## Features

### A. Mock bank and data capture
- ✅ **F1** Fictional bank (ExampleBank): login, accounts, payees with name look-up, pay & transfer, statement, delegated agents, approvals.
- ✅ **F2** Event logger. Records:
  - `is_trusted`, pointer position and type, target box, key *class*, inter-key QWERTY distance (computed in the browser; the key itself never leaves the page), input method, `choices_on_screen`, `dom_tokens`, `visible_words`.

  Privacy safeguards:
  - Nothing is recorded inside `[data-sensitive]` or password fields.
  - The server keeps only whitelisted fields.
  - Identifiers are stored as salted hashes.

  ⬜ InScript key distance.
- ✅ **F3** Human study: consent page, a participant account with history for each volunteer, declared input mode and device, task bar.
- ✅ **F4 [S2]** Onboarding/KYC flow (PAN and mobile hashed). ⬜ Onboarding fingerprint clustering (part of F16).
- ✅ **F5 [S4]** Perception probes, randomised per session:
  - `aria-hidden` padding: raises `dom_tokens`, not `visible_words`
  - labels split across empty inline elements
  - inert `data-*` noise

  Safeguards:
  - Probe text comes only from a neutral noun list (enforced by a test).
  - **Probes never reorder interactive elements.** A DOM order that differs from visual order breaks keyboard and screen-reader users (WCAG 1.3.2 / 2.4.3).

### B. Authority channel
- ✅ **F6** Agent identity: RFC 9421 signatures in the Web Bot Auth profile, Ed25519.
  - Signed components: `@method`, `@authority`, `@path`, `content-digest`, `sutradhar-mandate`.
  - Parameters: `created`, `expires`, `keyid`, `nonce`, `tag="web-bot-auth"`.
  - Key directory checked against `Signature-Agent`. Nonce store rejects replays.
- ✅ **F7** Intent Mandate as a compact JWS (EdDSA), bound to the agent key's thumbprint. **Signing flow (added 6 Dec):**
  1. The principal logs in and registers the browser as a **security key**: an Ed25519 key made with WebCrypto, non-extractable, stored in IndexedDB. Registration needs a one-time code sent to the principal's phone (simulated here). The bank stores only the public JWK and its RFC 7638 thumbprint.
  2. The principal writes a plain-language instruction. A drafter turns it into fields. ✅ A rule-based drafter today; 🟡 the LLM drafter plugs into the same interface (Q4). No LLM is on the scoring path.
  3. The principal reviews and edits every field. Payees must be saved, name-verified payees, identified by VPA (never by name). The bank then fixes the payload (`jti`, `nonce`, hashed principal, agent thumbprint) and the **browser signs it**.
  4. The bank verifies the signature with the registered device key, and checks the payload is exactly the one reviewed, before storing it. Revocation is supported.

  Step-up confirmations reuse the same key. The signed message binds the approval ID, the challenge, the payee and the amount (what you see is what you sign).
- ✅ **F8** Runtime monitor: each mandate compiles into a checker with counters. M1–M8 are clause-level codes; M0 means no mandate, or an invalid one.
- 🟡 **F9** Agent reputation ledger. Decisions are stored per agent key; ⬜ the aggregate reputation feature isn't built yet.

### C. Actor channel
- ✅ **F10** Automation artefacts: untrusted events, WebDriver and headless flags, teleport clicks (mouse only, so touch and keyboard users are excluded), programmatic input.
- 🟡 **F11** Motor-law features. ✅ Per-session Fitts's-law fit and keystroke rhythm. ⬜ Hick–Hyman law, cross-channel coherence.
- ⬜ **F12** Think–act rhythm regression (the logger already captures `dom_tokens` and `visible_words`).
- 🟡 **F13** Actor model. Interim transparent artefact rules → ⬜ three-class LightGBM once the data exists.

### D. Intent channel
- ✅ **F14** Principal profile: payee history, amount quantiles, hour of day (IST).
- ✅ **F15** Payee lineage:
  - P1 lookalike: TR39-style confusable skeleton, then Jaro–Winkler
  - P2 name mismatch
  - P3 fan-in over 24 h
  - P4 new payee
  - P5 fresh mandate with a first high-value payment
- ⬜ **F16 [S2]** Typology detectors: mule-farming key clusters, APP-scam composite, synthetic-identity onboarding clusters.

### E. Fusion and decision
- 🟡 **F17** Fusion. Interim additive log-odds with hand-set weights (`scorer.WEIGHTS`). It is monotone by construction: violations only add risk, and V-codes are granted only when a check passes cleanly. ⬜ Monotone LightGBM, isotonic calibration, Saerens prior shift.
- ✅ **F18** Cost layer: expected-cost argmin under the default matrix. Appendix A thresholds and the Appendix C worked example are pinned by tests.
- ✅ **F19** Safety floors:
  - Automation evidence alone is capped at step-up.
  - Undeclared automation is raised to step-up (the "₹20 friction" in the proposal).
  - An agent without a covering mandate is raised to step-up.
  - A transfer of ₹10,000 or more to a payee with no history steps up unless a mandate covers it.
  - Cryptographic failures (S1–S3, M7, M8, or a mandate signature that doesn't verify) block outright, because they are proof of tampering, not uncertainty.
- ⬜ **F20** Conformal / out-of-distribution guard (needs the trained model).
- ✅ **F21** Reason codes, in order: hard failures → clause and payee codes → actor codes → verified-good codes → cost (C0/C1) → floors (C2/C3). Coverage is 100% (tested). **Agents get the outcome, never the reasons**, so an attacker can't learn what to change.
- ✅ **F22** `POST /sutradhar/score` (OpenAPI at `/sutradhar/docs`).

### F. Demo surface
- ✅ **F23** Live Sutradhar console: WebSocket feed, per-channel log-odds bars, evidence, p50/p95 latency, analyst queue for holds.
- ✅ **F24** Step-up to the principal. The Approvals inbox plus a security-key signature; a hijacked agent can't complete it.
- ✅ **F25** `/demo`: requesters → **Sutradhar** → bank ledger, with seven agent scenarios (honest, injected redirect, over cap, replay, stolen mandate, tampered mandate, no mandate).

### G. Hot path
- ⬜ **F26 [S5]** Rust (PyO3) parse/features/monitor + ONNX models, with parity tests; both latencies reported.

## Data, evaluation and schedule
Unchanged from the approved plan:
- **Data:** 1,600 sessions. The 60/15/10/15 split applies to the 1,420 in-distribution sessions; all 180 unseen sessions are test-only.
- **Evaluation:** `make eval` with bootstrap CIs, baselines, ablations, leave-one-framework-out, latency and fairness.

| Date | Work |
|---|---|
| 6–7 Dec | ✅ This slice |
| 8 Dec | World and bot generators, including OS-level input on Xvfb |
| 9 Dec | LLM agent harness |
| 10 Dec | Trained models, F12, F20 |
| 11 Dec | `make eval`, MVP gate |
| 12 Dec | F16, probe analysis, ablations |
| 13 Dec | F26, demo hardening |
| 14 Dec | Report |
