# Sutradhar: Know Your Agent for agentic banking

Sutradhar sits **between whoever asks for a payment** (a customer in a browser, or an AI agent
acting for them) **and the bank**. Before any money moves, it answers three questions:

1. **Who is acting?** A human, a scripted bot or an AI agent (behavioural telemetry).
2. **Who authorised it?** The agent's RFC 9421 signature, plus a mandate the customer signed
   with a browser-held Ed25519 key.
3. **Does it fit the customer?** Payee history, lookalike payees, name check, mule fan-in,
   amount profile.

It then takes the action with the lowest expected rupee loss under the Perfios cost matrix
(allow / step-up / hold / block) and explains every decision with reason codes.

ExampleBank, its customers, merchants and agents are **fictional**. No real money moves.

## Run it

```bash
make setup     # creates .venv and installs dependencies
make run       # http://localhost:8000  (seeds the demo world on first start)
```

| URL | What it is |
|---|---|
| `/login` | Internet banking. Customers `asha` / `rahul`, password `demo1234` |
| `/demo` | Live demo: requesters → **Sutradhar** → bank ledger, with seven agent attack scenarios |
| `/sutradhar/panel` | Sutradhar's live decision console and analyst queue |
| `/sutradhar/docs` | Scoring API (`POST /sutradhar/score`) |
| `/study` | Consent page for human data collection |
| `/open-account` | Onboarding flow |

Use `localhost` (not an IP address): browsers only allow WebCrypto security keys on secure origins.

## Try the authority check
1. Log in as `asha` and open **Security key**. Send the code; the demo phone shows it. Create the key.
2. Open **Delegated AI agents**. Draft a mandate for PantryPal, review the limits, and sign.
3. Open `/demo` → **AI agents**. Run `honest` (allowed), `injected` (blocked: M2, P1, P3, P2),
   `overcap` (sent to you under **Approvals**), `replay` (M7), `stolen` (M8) and `tampered` (M0).

## Tests

```bash
make test               # unit and app tests
make run & make e2e     # real-browser flow (Playwright)
```

## Layout

```
sutradhar/crypto/     Ed25519 + JWK thumbprints, compact JWS (EdDSA), RFC 9421 signatures
sutradhar/monitor.py  mandate -> compiled clause checker (M0–M8)
sutradhar/payee.py    lookalike skeleton + Jaro–Winkler, name check, hashing
sutradhar/actor.py    automation artefacts, Fitts's-law fit, typing rhythm
sutradhar/scorer.py   three channels -> fusion -> cost decision -> reasons
sutradhar/decision.py expected-cost argmin and thresholds
sutradhar/mandates.py instruction -> mandate fields -> payload to sign
sutradhar/probes.py   benign perception probes
sutradhar/web.py      bank + agent API + Sutradhar service + demo
sutradhar/demo/       signed demo agents and scenarios
```

See `docs/PLAN.md` for the full plan and the status of each feature.
