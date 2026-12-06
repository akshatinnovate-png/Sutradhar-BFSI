# Sutradhar build plan: MVP plus all five stretch goals

Status as of 6 Dec 2026 (evening). Finals 15–18 Dec; report and video due 14 Dec.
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
- ✅ **F4 [S2]** Onboarding/KYC flow (PAN and mobile hashed), scored by Sutradhar on submission. Flagged applications go to manual KYC review (`/open-account/review`).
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
- ✅ **F9** Agent reputation ledger, bank-wide across customers:
  - Per-key violation rate and key reuse (K1) feed the fusion model.
  - **Auto-quarantine** after 3 violations across 2 customers in 24 h, or on K1. Every payment by the key then needs the customer's confirmation (K4).
  - **Kill switch** console at `/sutradhar/agents`: quarantine, revoke (hard block) or restore.
  - **Customer pause**: "Pause all agents" in internet banking (K5, hard block).

### C. Actor channel
- ✅ **F10** Automation artefacts: untrusted events, WebDriver and headless flags, teleport clicks (mouse only, so touch and keyboard users are excluded), programmatic input.
- ✅ **F11** Motor-law features: Fitts's-law fit and throughput, path straightness, overshoot, velocity-peak position, keystroke rhythm against QWERTY key distance, Hick–Hyman fit, cross-channel coherence.
- ✅ **F12** Think–act regression: pause against hidden `dom_tokens` and against `visible_words`, both of which the perception probes re-roll after every action. Also pause CV and burst ratio.
- ✅ **F13** Actor model: three-class LightGBM, early-stopped, with out-of-fold stacking into fusion. TreeSHAP reasons are cited only when the value points towards automation. Interim rules remain as the fallback. **Trained on SYNTHETIC data** ([model card](MODEL_CARD.md)).

### D. Intent channel
- ✅ **F14** Principal profile: payee history, amount quantiles, hour of day (IST).
- ✅ **F15** Payee lineage:
  - P1 lookalike: TR39-style confusable skeleton, then Jaro–Winkler
  - P2 name mismatch
  - P3 fan-in over 24 h
  - P4 new payee
  - P5 fresh mandate with a first high-value payment
- ✅ **F16 [S2]** Typology detectors, each with a demo scenario:
  - K1 mule farming: one agent key, or one device fingerprint, paying for many accounts.
  - K2 APP scam: payee added today, mandate minutes old, first high-value payment.
  - K3 synthetic onboarding: a fingerprint cluster of sign-ups.
- ✅ Homoglyph reveal: non-ASCII characters in payee handles are shown with their code point in reasons, the case file and the console.

### E. Fusion and decision
- ✅ **F17** Fusion:
  - Monotone LightGBM, with isotonic calibration on the cal split and Saerens prior shift to 0.2%.
  - **Expert-rule floor**: the deterministic M/P/K red flags set a minimum probability that the model can't lower, because the model was trained on synthetic data.
  - The interim additive scorer remains as the fallback and as the "rules only" baseline.
- ✅ **F18** Cost layer: expected-cost argmin under the default matrix. Appendix A thresholds and the Appendix C worked example are pinned by tests.
- ✅ **F19** Safety floors:
  - Automation evidence alone is capped at step-up.
  - Undeclared automation is raised to step-up (the "₹20 friction" in the proposal).
  - An agent without a covering mandate is raised to step-up.
  - A transfer of ₹10,000 or more to a payee with no history steps up unless a mandate covers it.
  - Cryptographic failures (S1–S3, M7, M8, or a mandate signature that doesn't verify) block outright, because they are proof of tampering, not uncertainty.
- ✅ **F20** Split-conformal actor sets (LAC, α = 0.10, never empty) plus a kNN density guard in quantile-rank space. When the actor model is out of its depth and no deterministic evidence exists, the customer confirms (C4).
- ✅ **F21** Reason codes, in order: hard failures → clause and payee codes → actor codes → verified-good codes → cost (C0/C1) → floors (C2/C3). Coverage is 100% (tested). **Agents get the outcome, never the reasons**, so an attacker can't learn what to change.
- ✅ **F22** `POST /sutradhar/score` (OpenAPI at `/sutradhar/docs`).

### F. Demo surface
- ✅ **F23** Live Sutradhar console: WebSocket feed, per-channel log-odds bars, evidence, p50/p95 latency, analyst queue for holds.
- ✅ **F24** Step-up to the principal. The Approvals inbox plus a security-key signature; a hijacked agent can't complete it.
- ✅ **F25** `/demo`: requesters → **Sutradhar** → bank ledger, with ten scenarios. Added: mule ring, APP scam, onboarding farm.
- ✅ **F27** Case file (`/sutradhar/case/{id}`): session replay on a canvas, ranked reasons, clause checklist, TreeSHAP waterfall, decision economics with an amount sweep, and counterfactuals re-run through the live policy.
- ✅ **F28** Attack Lab (`/demo/lab`): judges compose signed attacks against the real agent API, with a breach scoreboard.
- ✅ **F29** Impact dashboard (`/sutradhar/impact`): live expected loss avoided, plus offline cost per 1,000 sessions against baselines (SYNTHETIC).
- ✅ **F30** Pitch mode (`/pitch`): 25-minute run-of-show with timer, presenter notes, scenario buttons and a demo reset. Script in [PITCH.md](PITCH.md).

### G. Hot path
- ✅ **F26 [S5]** Hot path:
  - ✅ Rust (PyO3) actor feature extractor: parity-tested against Python on every dataset session.
  - ✅ ONNX Runtime models: parity within 1e-5.
  - ✅ Both latencies reported in `results/results.md`.
  - ✅ Mandate monitor in Rust (`fastpath/src/mandate.rs`): clauses M1–M8 with identical messages
    (homoglyph reveal, ₹ formatting, validity dates). Compiled once per signed token and cached.
    Parity-tested on 3,000 randomized mandates and requests, including window boundaries, rounding
    ties and malformed payloads. Per request: 6.6 µs p50 against 13.3 µs for the Python reference.

## Data, evaluation and schedule
- **Data** ([DATA.md](DATA.md)): 1,600 sessions. The 60/15/10/15 split covers the in-distribution sessions; all unseen sessions are test-only.
  - Real-browser runs: Playwright, Puppeteer, ghost-cursor, OS-level X11 input, and agent harnesses with observation-scaled think time.
  - The rest is simulated.
  - **Humans are simulated** until the `/study` collection runs (Q2). **The agent harnesses use a scripted policy, not an LLM** (Q3/Q4).
- **Evaluation:** `make models` produces [results/results.md](../results/results.md): bootstrap CIs, baselines, ablations, leave-one-framework-out, latency for both paths, and fairness by input mode.

| Date | Work |
|---|---|
| 6 Dec | ✅ Authority flow, bank UI, interim scorer |
| 6 Dec | ✅ Generators (incl. OS-level), trained models, F9/F11/F12/F16/F17/F20, `make eval`, Rust/ONNX, case file, Attack Lab, impact, pitch mode |
| 7–10 Dec | Human study (Q2); LLM in the harness loop (Q3/Q4); rerun `make collect models` |
| 11–13 Dec | Rehearse the pitch; demo hardening |
| 14 Dec | Report and video |
