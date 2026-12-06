# Data: what is real, what is simulated, and how it is built

> **Everything the models learn from is SYNTHETIC or scripted.** No real customer data is used,
> and no human behaviour has been collected yet. Results are labelled SYNTHETIC wherever they appear.

## Sources

| Source | Provenance | How it is made | Used for |
|---|---|---|---|
| Scripted bots | `real-browser` | `generators/node/run_bots.js`: default Playwright and Puppeteer (30% with stealth flags), logging in and paying through the real bank UI, with Sutradhar's logger recording | `scripted` segment |
| Hard-mode mimics | `real-browser` | ghost-cursor (Bézier paths, human-like typing gaps); `generators/os_level.py`: pyautogui injecting X11 input into an **unautomated** headed Chromium on Xvfb, so every event is `isTrusted` and `navigator.webdriver` is false | `hard` segment |
| Agent harnesses | `real-browser` | observe → think → act loop in a real browser. Think time is real wall-clock time proportional to the size of the observation an LLM would read: the serialised DOM (browser-use / Playwright-MCP style) or an accessibility summary (Stagehand style). **The policy is scripted: no LLM is called.** Swapping in a real model replaces `think()` only. | `llm`, `stagehand` segments |
| Simulated humans | `simulated` | `sutradhar/gen/sim.py`: minimum-jerk curved paths with overshoot, Fitts's-law movement times, Hick–Hyman decision times, reading time proportional to *visible* words, five input modes (mouse, touchpad, touch, keyboard-only, screen reader), one latent speed per person | `human` segment |
| Simulated bots and agents | `simulated` | the same simulator's ScriptedBot, Mimic, Replay, OSLevel, LLMAgent and StagehandAgent classes; fills each segment up to the plan's counts | all segments |
| Account world | `simulated` | `sutradhar/gen/world.py`: 260 account holders with 60-day histories, 16 merchants, mule and lookalike payees, agent keys and **real** RFC 9421 signatures and Ed25519-signed mandates | every session |
| Human study | (none yet) | `/study` collects consented sessions with declared input mode and device; exports land in `data/streams/real/human.jsonl` and replace simulated humans automatically | `human` segment, when collected |

## Pipeline

```
make collect   # real-browser sessions against a dev server (about 30 minutes)
make models    # dataset → train → ONNX export → evaluation (about 2 minutes)
```

1. **Collect** (`generators/collect.sh`). Each run logs in, pays through `/transfer`, and the dev
   server (`SUTRADHAR_DEV=1`) exports the recorded event stream from `/dev/session/{sid}`. Streams
   are appended to `data/streams/real/<segment>.jsonl` with their label, framework and provenance.
2. **Build** (`sutradhar/gen/build.py`). 1,600 sessions in the planned typologies. Each session takes
   a real stream where one exists for its segment, and a simulated one otherwise. It is then scored
   through `scorer.collect` against the world, with real signatures, real mandates, a payee
   registry, reputation ledger and device fingerprints. Mule-farming and synthetic-onboarding
   typologies arrive in bursts that share a key, a device fingerprint or a payee.
3. **Split** by account holder (hash): 60% train, 15% validation, 10% calibration, 15% test.
   All unseen-segment sessions (Stagehand-style agents, Cyrillic homoglyphs) go to test only.

Builds are deterministic: the split hashes the world username (not a database id), the world
starts at a fixed midnight offset, and every timestamp comes from the simulated clock. Two builds,
even days apart, produce identical rows apart from absolute timestamps.

`data/dataset/MANIFEST.json` records the counts by segment and provenance for the current build.

## Labels

- `label_fraud` comes from the typology: account takeover, injected redirect, out-of-scope,
  mule farming, coerced (APP) payment, synthetic onboarding, Stagehand-malicious and homoglyph
  redirect are fraud. Legitimate payments, legitimate agents, scheduled bill-pay bots and
  legitimate onboarding are not.
- `label_class` comes from the generator: human, scripted bot or LLM agent.

Some labels are deliberately noisy: an out-of-scope typology can draw a payment that happens to
fit the mandate. The noise is left in.

## Known limits

- Simulated humans are a model of humans, so they carry the simulator's assumptions. The actor
  classifier separates them from bots far more cleanly than it will separate real people.
- The agent harnesses reproduce the *timing* of an LLM agent, not its decisions.
- Payee and account worlds are generated, not sampled from a bank.
