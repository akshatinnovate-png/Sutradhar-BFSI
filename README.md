# Sutradhar: Know Your Agent for agentic banking

Sutradhar sits **between whoever asks for a payment** (a customer in a browser, or an AI agent
acting for them) **and the bank**. Before any money moves, it answers three questions:

1. **Who is acting?** (Actor) A declared agent's signed key, or, with no signature, behaviour:
   motor laws, decision times and whether pauses track the page's hidden machine-readable size.
2. **Were they allowed?** (Authority) The agent's RFC 9421 signature, plus a mandate the customer
   signed with a browser-held Ed25519 key, checked clause by clause.
3. **Is it what the customer meant?** (Intent) Payee history, lookalikes and homoglyphs, name
   check, mule fan-in, and cross-account typologies (mule rings, APP scams, synthetic onboarding).

It then takes the action with the lowest expected rupee loss (allow / step-up / hold / block),
subject to safety floors. Every decision is explained to the bank with ranked reason codes;
**agents get the outcome, never the reasons**.

ExampleBank, its customers, merchants and agents are **fictional**. No real money moves.
Models are trained and evaluated on **SYNTHETIC** data (see [docs/DATA.md](docs/DATA.md)).

## Run it

Needs Python 3.11+ and Node.js 18+. Rust is optional (`make fast` / `python tasks.py fast`).

```bash
git clone -b claude/magical-brahmagupta-imgy70 https://github.com/akshatinnovate-png/Sutradhar-BFSI.git
cd Sutradhar-BFSI
make setup     # .venv, Python and Node dependencies, Playwright's Chromium
make run       # http://localhost:8000  (seeds the demo world on first start)
make fast      # optional: build the Rust hot path into the venv
```

**No `make` (Windows):** `tasks.py` has the same targets.

```powershell
py tasks.py setup
py tasks.py run        # then open http://localhost:8000/pitch
py tasks.py test
py tasks.py e2e        # with `run` going in another terminal
py tasks.py models     # rebuild dataset, retrain, evaluate
```

| URL | What it is |
|---|---|
| `/pitch` | **Presenter mode**: the 25-minute run-of-show with timer, notes, scenario buttons and reset ([script](docs/PITCH.md), [technical script with the maths](docs/PITCH_TECHNICAL.md)) |
| `/demo` | Live demo: requesters → **Sutradhar** → bank ledger, with ten agent and pattern scenarios |
| `/demo/lab` | **Attack Lab**: compose signed attacks against the bank's agent API and try to move unauthorised money |
| `/sutradhar/panel` | Live decision console and analyst queue |
| `/sutradhar/case/{id}` | **Case file**: session replay, ranked reasons, clause checklist, evidence waterfall, counterfactuals, decision economics |
| `/sutradhar/agents` | Agent-key reputation and the bank-wide **kill switch** (quarantine, revoke, restore) |
| `/sutradhar/impact` | Live impact plus offline cost-per-1,000 against baselines (SYNTHETIC) |
| `/login` | Internet banking: `asha` / `rahul`, password `demo1234`. Includes **Pause all agents** |
| `/open-account`, `/study` | Onboarding (scored for synthetic-identity clusters) and the consented human-study page |
| `/sutradhar/docs` | Scoring API (`POST /sutradhar/score`) |

Use `localhost` (not an IP address): browsers only allow WebCrypto security keys on secure origins.

## Screens

| | |
|---|---|
| ![Sign in](docs/screenshots/01-login.png) Sign in | ![Overview](docs/screenshots/02-dashboard.png) Overview |
| ![Pay](docs/screenshots/03-pay.png) Pay | ![Sutradhar checking a payment](docs/screenshots/04-deck-checking.png) Sutradhar deals the payment onto a card and checks it |
| ![Verdict](docs/screenshots/05-deck-verdict.png) Verdict, with step-up from the card | ![Lookalike blocked](docs/screenshots/06-pay-blocked.png) Lookalike payee blocked |
| ![Decision record](docs/screenshots/07-deck-record.png) Flip a card for the decision record | ![Browsing the deck](docs/screenshots/08-deck-browse.png) Every payment check, one card each |
| ![Pitch mode](docs/screenshots/10-pitch.png) Pitch mode | ![Case file](docs/screenshots/11-case.png) Case file |
| ![Agent keys and kill switch](docs/screenshots/12-agents-console.png) Agent keys and kill switch | ![Impact](docs/screenshots/13-impact.png) Impact (SYNTHETIC) |
| ![Attack Lab](docs/screenshots/14-lab.png) Attack Lab | ![Live console](docs/screenshots/15-panel.png) Live console |

## Scenarios

| Scenario | What happens | Outcome |
|---|---|---|
| honest | PantryPal pays FreshMart inside Asha's mandate | allow |
| injected | A poisoned review redirects payment to `freshrnart` | block (M2, P1, P3, P2) |
| overcap | ₹9,000 against a ₹5,000 cap | never allowed: step-up, hold or block by risk (M1); currently block |
| replay / stolen / tampered | Replayed request, another agent's key, edited cap | block (M7 / M8 / M0) |
| no_mandate | Agent pays with no mandate | step-up |
| mule_farm | Four ring accounts sign **valid** mandates; one key pays one lookalike for all | not allowed (K1), key auto-quarantined bank-wide |
| app_scam | Asha is talked into a fresh ₹50,000 mandate to a "safe account" | stopped: hold or block, whichever costs less (K2, P2, P5) |
| onboarding_farm | A script opens four accounts from one device | manual KYC review (K3) |

## Models and evaluation

```bash
make collect   # real-browser sessions: Playwright, Puppeteer, ghost-cursor, agent harnesses, OS-level input (~30 min)
make models    # build the dataset → train → export ONNX → evaluate (results/results.md)
```

- **Actor:** 3-class LightGBM (human / scripted bot / LLM agent), split-conformal prediction sets,
  kNN density guard for unfamiliar sessions, TreeSHAP reasons phrased for analysts.
- **Fusion:** LightGBM with monotone constraints (a breach can never lower risk), isotonic
  calibration, Saerens prior shift to the deployment fraud rate, and an expert-rule floor the
  model cannot talk down.
- **Policy:** expected-cost argmin plus safety floors, one function (`scorer.policy`) shared by
  the live service and the evaluation.
- **Hot path:** Rust (PyO3) actor features and mandate monitor, and ONNX Runtime models, all parity-tested
  against the Python reference (`SUTRADHAR_RUST=0` switches Rust off).

See [results/results.md](results/results.md) and the [model card](docs/MODEL_CARD.md).

## Tests

```bash
make test               # unit, app, pattern-attack and Rust/ONNX parity tests
make run & make e2e     # real-browser flow (Playwright)
```

## Layout

```
sutradhar/crypto/      Ed25519 + JWK thumbprints, compact JWS (EdDSA), RFC 9421 signatures
sutradhar/monitor.py   mandate -> compiled clause checker (M0–M8)
sutradhar/payee.py     confusable skeleton + Jaro–Winkler, homoglyph reveal, name check, hashing
sutradhar/actor.py     automation artefacts, Fitts / Hick–Hyman / think-time / typing / coherence features
sutradhar/scorer.py    three channels -> fusion -> policy (floors) -> reasons
sutradhar/models.py    trained-model runtime (LightGBM or ONNX), conformal sets, OOD guard, SHAP reasons
sutradhar/train.py     training; evaluate.py: make eval; export_onnx.py: ONNX export + parity
sutradhar/gen/         behaviour simulator, account world, dataset builder
sutradhar/web.py       bank + agent API + Sutradhar service + console, case files, lab, pitch
sutradhar/demo/        signed demo agents and scenarios
generators/            real-browser runners (Node) and OS-level input (Python, Xvfb)
fastpath/              Rust (PyO3) actor feature extractor and mandate monitor
```

See [docs/PLAN.md](docs/PLAN.md) for the plan and the status of each feature.
