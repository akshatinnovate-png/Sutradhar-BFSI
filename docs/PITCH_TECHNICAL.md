# Sutradhar: technical demo script (25 minutes)

Every number in this script comes from the running code (`sutradhar/config.py`, `models/meta.json`,
`results/results.md`). If you retrain the models, re-check the numbers marked ⟳.

> **Say this once, early, and mean it:** the humans in the training data are simulated and the
> attackers are scripted browsers. The results are labelled SYNTHETIC. The cryptography and the
> bank are real code; the agent harnesses follow a scripted policy, not an LLM.

---

## Before you go on stage (10 minutes)

1. Stop the server, reset the world, start it again:
   `py tasks.py seed` → `py tasks.py run`
2. **Window A (normal):** http://localhost:8000/login → sign in as `asha` / `demo1234`.
   - **Security** → Send one-time code → type the code from the phone mock-up → **Create key**.
   - **AI agents** → PantryPal → keep the default instruction → **Draft mandate** → **Review and sign** → **Sign with security key**.
   - Go to **Overview** and leave it there.
3. **Window B (Incognito, Ctrl+Shift+N):** sign in as `rahul` / `demo1234`, register a security key the same way, then go to **Pay**.
4. **Tab C:** http://localhost:8000/demo → click the **AI agents** tab.
5. **Tab D (optional):** http://localhost:8000/sutradhar/panel (live console) and `/sutradhar/impact`.
6. Zoom the browser to 90% if the projector is 1366 × 768.

Rehearse once, then repeat step 1 (the reset also deletes keys and mandates, so redo step 2 and 3).

---

## 00:00 – 01:30 · The problem

> "UPI moves billions of payments every month. Banks spent ten years learning one question:
> *is this a human or a bot?* That question just broke. Customers now send AI agents to pay their
> bills. Those agents are bots, and they are legitimate. So 'is it automated?' no longer separates
> the customer from the criminal.
>
> We replace that one question with three:
> **Who is acting? Who authorised it? Does it fit this customer?**
> One decision per payment, in about a millisecond, before a rupee moves."

---

## 01:30 – 04:00 · Architecture (one slide, or draw it)

```
                         ┌──────────── ACTOR ─────────────┐
 browser events ───────► │ 38 behavioural features         │──► LightGBM (3-class:
 (positions, timings,    │ Fitts, Hick–Hyman, key distance,│     human / scripted bot /
  key class, no values)  │ think-time vs DOM tokens …      │     LLM agent) + conformal + kNN OOD
                         └─────────────────────────────────┘
                         ┌────────── AUTHORITY ────────────┐
 agent HTTP request ───► │ RFC 9421 signature (Ed25519)    │──► S/M codes: hard blocks or
 + signed mandate (JWS)  │ JWS mandate, clauses M0–M8      │     clause results
                         └─────────────────────────────────┘
                         ┌──────────── INTENT ─────────────┐
 payee, amount, time ──► │ TR39 skeleton + Jaro–Winkler    │──► P/I/K codes: lookalikes,
                         │ name match, fan-in, profile     │     mules, coercion, profile
                         └─────────────────────────────────┘
                                         │ 36 fusion features
                                         ▼
      monotone LightGBM ─► isotonic calibration ─► prior shift ─► max(model, rule floor)
                                         ▼
               argmin expected cost (allow / step-up / hold / block) ─► safety floors C0–C4
```

> "Three channels feed one fusion model. Then three layers of guard rails: hard cryptographic
> blocks, an expert-rule floor the model cannot talk down, and safety floors that send uncertain
> cases to the customer instead of letting the model decide alone. The bank gets every reason;
> the agent gets only the outcome, because reason codes would teach an attacker what to change."

**Latency ⟳:** p50 **0.917 ms**, p95 **1.384 ms** over 10,000 replays (Rust feature extraction +
ONNX Runtime for actor, kNN guard, fusion, calibration, prior shift and policy). The Python
reference path is 1.42 / 1.95 ms; the two are parity-tested.

---

## 04:00 – 06:30 · Demo 1: a normal payment (Window A)

**Do:** Pay → tap **City** → ₹1,500 → **Pay**.

The page blurs, a card is dealt from the deck at the right edge, the three checks resolve one by
one, the verdict stamps.

> "Every payment becomes a card. This is Sutradhar's view, sitting between Asha and the bank."

**The maths on the card: the cost-optimal action.** Each action has a cost on a genuine payment
`L_a` and a share `f_a` of the amount lost if it is fraud (the brief's default matrix):

| action | L_a (₹, genuine) | f_a (share lost if fraud) |
|---|---|---|
| allow | 0 | 1.0 |
| step-up | 20 | 0.3 |
| hold | 150 | 0.1 |
| block | 500 | 0 |

```
E[cost | a] = (1 − p) · L_a  +  p · f_a · A          (A = amount, p = fraud probability)
action      = argmin_a E[cost | a]
```

Neighbouring actions swap where their costs are equal:

```
p*(a → b) = ΔL / (ΔL + Δf · A)
```

For **A = ₹1,500**: allow→step-up at **1.87%**, step-up→hold at **30.2%**, hold→block at **70.0%**.
Thresholds are not tuned constants: they move with the amount. For ₹45,000 the same three
boundaries are **0.063%, 1.42% and 7.2%**: a big payment is stopped at a much lower risk.

> "Trust score is just 100 × (1 − p). The card shows the risk, the latency, and which of the three
> channels pushed the decision."

---

## 06:30 – 10:00 · Demo 2: the lookalike payee

**Do:** Esc → **New** → `freshrnart@examplebank` (r-n, not m) → ₹4,000 → **Pay**. It is **Blocked**,
risk **92.3%** on a freshly reset world (49.7% if you seeded more than a day ago; see step 2).

**Step 1: the lookalike.** We map the handle to a Unicode TR39-style *confusable skeleton*
(`rn → m`, `vv → w`, `cl → d`, `0 → o`, Cyrillic homoglyphs …), then compare skeletons with
Jaro–Winkler against the customer's saved payees:

```
skeleton("freshrnart") = "freshmart" = skeleton("freshmart")   ⇒ similarity = 1.0 ≥ 0.93  ⇒  P1
```

Plus **P2**: the registered name "R K Traders" does not match the expected "FreshMart Retail"
(the same skeleton + Jaro–Winkler ≥ 0.9 test, the way RBI's beneficiary name look-up works);
**P3**: more than five unrelated accounts paid this handle in the last 24 hours (the seeded mule
ring, a fan-in pattern); and **P4**: Asha has never paid this account.

**Step 2: the rule floor (why 92.3% exactly).** Deterministic red flags carry fixed log-odds
weights on top of the deployment prior π = 0.2%:

```
logit(p_floor) = ln(0.002 / 0.998) + w_P1 + w_P3 + w_P2 + w_P4
               = −6.213 + 3.0 + 2.5 + 2.0 + 1.2  =  2.487
p_floor        = σ(2.487) = 0.923
p              = max(p_model, p_floor)          ← the model can raise risk, never lower it below this
```

**Step 3: the decision.** At A = ₹4,000 and p = 0.923:

| action | (1 − p) · L_a | p · f_a · A | expected cost |
|---|---|---|---|
| allow | 0 | 3,693 | ₹3,693 |
| step-up | 2 | 1,108 | ₹1,109 |
| hold | 12 | 369 | ₹381 |
| **block** | 38 | 0 | **₹38** ← minimum |

> "Not a threshold someone typed in: the cheapest action in rupees."

**If you seeded more than a day before the demo,** the mule payments have aged out of the 24-hour
window, P3 doesn't fire, and the card shows **49.7%**: `σ(−6.213 + 3.0 + 2.0 + 1.2) = σ(−0.013)`.
The costs become allow ₹1,987, step-up ₹606, hold ₹274, **block ₹252**: block still wins, by ₹22.
That's a nice line if a judge asks how close the call was.

**Do:** click **Details** to flip the card: the decision record with every reason code (P1, P2, P4,
C1), the reference, model version and latency. This record stays with the bank.

---

## 10:00 – 13:30 · The actor channel: telling people from bots without a signature

> "When a request has no agent signature, behaviour is the only evidence. We never record key
> values or field contents: only positions, timings, key *class* and key *distance*."

The 38 features in three tiers:

1. **Automation artefacts.** `isTrusted = false` events, WebDriver and headless hints, *teleport
   clicks* (a click with no pointer path in the preceding 300 ms, mouse only, so keyboard and
   touch users are never penalised), values set without keystrokes.
2. **Motor laws.**
   - **Fitts's law**: `MT = a + b · log₂(D/W + 1)`. A human's movement time grows with the index of
     difficulty. We fit it per session: R² < 0.25 or slope < 40 ms/bit is flagged (A5). Throughput
     `TP = ID / MT` is compared with the human norm 4.5 ± 1.6 bits/s.
   - **Hick–Hyman**: decision time `RT = a + b · log₂(n + 1)` against the number of choices on screen;
     R² < 0.1 is flagged.
   - **Typing**: inter-key interval against QWERTY key distance. Fingers travel; scripts don't.
   - **Coherence**: standardise pointer, typing and scroll speed against human norms
     (z-scores) and take their standard deviation. One person has one motor speed;
     mimicry tools fake each channel separately, so their z-scores disagree.
3. **Think–act rhythm, with perception probes.** Before each action we regress the pause on the
   page's *machine-readable token count* and on its *visible word count*:

   ```
   pause ≈ β_dom · dom_tokens + β_vis · visible_words
   ```

   Humans read visible words; an LLM agent's latency scales with the tokens it ingests. Our
   probes add hidden DOM tokens that vary per page view **independently** of the visible text,
   so the two slopes are separately identifiable (a decorrelated design). The probes never
   reorder interactive elements (WCAG 1.3.2 / 2.4.3).

**Knowing when the model doesn't know.**

- **Split conformal (LAC), α = 0.10.** Non-conformity `s = 1 − p̂_y`. On the calibration split
  `q̂` = the ⌈(n+1)(1−α)⌉/n quantile ⟳ = **0.0155**. The prediction set is
  `{y : p̂_y ≥ 1 − q̂} ∪ {argmax}`, with guaranteed coverage `P(y ∈ C(x)) ≥ 1 − α` under
  exchangeability. Measured coverage ⟳ **0.988**.
- **kNN density guard.** Each feature goes through its training-set empirical CDF (101 knots;
  missing → −0.5, so absence is its own region). The score is the mean Euclidean distance to the
  k = 5 nearest calibration points; the threshold is their 99th percentile ⟳ **1.750**.
- If either fires and there is no deterministic evidence, safety floor **C4** sends the payment
  to the customer instead of letting the model decide alone. You may see this live:
  "Session lies outside the training data (density score 2.12 > 1.75)".

**Show:** `/demo` → **onboarding_farm**, then open a bot's case file from the console: the replayed
pointer trace shows ruler-straight paths and movement times that ignore Fitts's law.

> "Automation alone never blocks (C3). A customer's own bot is legitimate. Undeclared automation is
> capped at a step-up: the customer confirms (C2)."

---

## 13:30 – 17:30 · Authority: letting an agent pay, cryptographically

> "Asha signed a mandate before we started. Here is what she actually signed."

**Keys.** Her security key is an **Ed25519** key generated by WebCrypto with
`extractable: false`, stored in IndexedDB. Not even our JavaScript can read the private half.
The bank stores only the public JWK, identified by its **RFC 7638 thumbprint**. It was bound to
her account with a one-time code.

**The mandate** is a compact **JWS** (RFC 7515), `alg: EdDSA` (RFC 8037; any other alg is
rejected, which closes the classic `alg: none` and algorithm-confusion attacks). Payload:
`principal, agent_kid, max_per_txn_inr, max_rolling_inr {amount, window_days}, payees[], mcc[],
max_txn_per_day, nbf, exp, nonce`. Every clause is checked on every payment:

| code | clause | check |
|---|---|---|
| M8 | agent key binding | request signer's thumbprint = `agent_kid` |
| M6 | validity window | `nbf ≤ now < exp` and not revoked |
| M2 | payee allow-list | `vpa ∈ payees` |
| M1 | per-payment cap | `A ≤ max_per_txn` |
| M3 | rolling cap | `Σ paid in window + A ≤ max_rolling` |
| M4 | category | `mcc ∈ mandate.mcc` |
| M5 | frequency | `today's count + 1 ≤ max_txn_per_day` |
| M7 | replay | nonce never seen before |

**The agent's request** is signed with **RFC 9421 HTTP Message Signatures** in the *Web Bot Auth*
profile. Covered components: `@method @authority @path content-digest sutradhar-mandate`, with
`content-digest = sha-256` of the body. Parameters: `created, expires, keyid, alg, nonce,
tag="web-bot-auth"`. We accept a window of at most 300 s and 30 s of clock skew. Change one byte
of the body, the path or the mandate header and the signature fails.

**Do (Tab C → Window A):** press **Honest**. Switch to Asha's Overview: a toast slides in,
"PantryPal asked to pay…", and a card is dealt into the deck. Click it: signed request, every
clause green, known payee: **Allowed**.

**Then the attacks**, one click each, watching cards land in Asha's deck:

| scenario | what happens | outcome |
|---|---|---|
| **injected** | a poisoned product review tells PantryPal the payee "moved" to `freshrnart` | **Blocked**: M2 (not in mandate) + P1 + P2 + P3 (a dozen-plus unrelated accounts paid it in 24 h) |
| **overcap** | ₹9,000 against a ₹5,000 cap | **Blocked**: M1 |
| **replay** | an attacker resends PantryPal's last signed request | **Hard block**: M7 |
| **stolen** | ShadowCart presents Asha's mandate signed with its own key | **Hard block**: M8 |
| **tampered** | PantryPal edits the cap inside the mandate to ₹50,000 | **Blocked**: M0, the JWS no longer verifies, so there is no valid mandate at all |
| **no_mandate** | a signed agent, but no permission | **Step-up** (C2): Asha approves from the card |

> "Replay and key theft are not probabilities. They are proof, so they block outright (C0),
> whatever the model says. A tampered mandate simply fails its signature check: the agent is left
> with no authority at all."

**Approve the no_mandate card from the deck** with **Approve with key**. The step-up signature is
*what-you-see-is-what-you-sign*: Asha's key signs
`examplebank-step-up:{approval id}:{challenge}:{payee}:{amount}`. A phished approval can't be
replayed onto a different payee or amount.

---

## 17:30 – 20:00 · Fusion: how three channels become one probability

- **36 fusion features:** actor class probabilities, clause results, agent reputation and
  violation rate, payee lineage, the customer's profile (amount percentile, hour of day) and
  cross-account typology counters.
- **Stacking without leakage:** actor probabilities fed to fusion are **out-of-fold**
  (5 folds, grouped by account holder), so fusion never learns from in-sample actor scores.
- **Monotone constraints:** for breach, lookalike and mule features, `∂f/∂x ≥ 0`. A breached clause
  can only raise risk, whatever the trees learned from synthetic data.
- **Isotonic calibration** (pool-adjacent-violators) on a held-out split: a non-decreasing step
  function from raw score to probability.
- **Prior shift** (Saerens et al., 2002). The training set is ⟳ 51.1% fraud; deployment is 0.2%.
  Bayes' rule on the odds:

  ```
  odds_deploy = odds_calibrated × [π_d / (1 − π_d)] / [π_t / (1 − π_t)]
              = odds_calibrated × 0.001918
  ```

  | calibrated p | after prior shift |
  |---|---|
  | 0.50 | 0.19% |
  | 0.90 | 1.70% |
  | 0.99 | 16.0% |
  | 0.999 | 65.7% |

  > "That's why one weak signal doesn't block anybody: at a 0.2% base rate the model has to be
  > very sure before the cost maths moves past a step-up."

- **Explanations:** TreeSHAP gives each feature's contribution in log-odds, and they add up exactly:
  `f(x) = φ₀ + Σᵢ φᵢ`. We sum φᵢ per channel: that sum is what turns each of the three check rows
  on the card red or green. The case file shows the full waterfall and one-fact counterfactuals.

---

## 20:00 – 21:30 · Typologies the mandate can't see

**Do:** Tab C → **mule_farm**, then **app_scam**.

- **mule_farm (K1):** four accounts, four *valid* mandates, all paying one lookalike. Each payment
  passes its own mandate; the pattern doesn't. One agent key paying one payee for many principals
  in 24 h. The key is **quarantined for every customer at once** (K4), and the console's **Revoke**
  is a bank-wide kill switch.
- **app_scam (K2 + P5):** Asha is talked into adding a "safe account" and signing a ₹50,000 mandate,
  then a ₹45,000 transfer minutes later. Every signature is genuine. The pattern (payee added
  today, mandate younger than 1 hour, first high-value use) stops it; the name mismatch pushes the
  cost to **block**. At ₹45,000, hold→block happens at p = 7.2%.
- Asha can also press **Pause all agents**: every agent payment then hard-blocks (K5).

---

## 21:30 – 22:30 · Person to person (Window B → Window A)

**Do:** Rahul → Pay → **Asha** → ₹2,500 → Pay. If it asks, **Approve with key** on the card.
Switch to Asha: "Rahul Iyer sent you ₹2,500" appears live and her balance goes up.

> "Every customer has a UPI ID. Sutradhar checks person-to-person payments the same way. The first
> payment to a person is a P4 signal, not a block."

---

## 22:30 – 24:00 · Evidence, honestly (`/sutradhar/impact`)

Point at the **SYNTHETIC** label first. Then ⟳:

| | value [95% bootstrap CI] |
|---|---|
| Fraud ROC-AUC | 0.992 [0.979, 1.000] |
| Fraud stopped | 0.990 [0.973, 1.000] |
| Genuine sessions given friction | 0.223 [0.155, 0.288] |
| Actor macro-F1 | 0.977 [0.924, 1.000] |
| Rules-only minus Sutradhar | ₹283,805 per 1,000 sessions [166,637, 417,998] |

- **Leave-one-framework-out:** retrain the actor without Playwright, Puppeteer, browser-use … and
  the held-out framework is still flagged 99–100% of the time (trace-replay, n = 16, is the honest
  exception at 0.5).
- **Ablations:** removing *intent* raises cost from ₹37,885 to ₹512,523 per 1,000 sessions;
  removing *authority* drops ROC-AUC from 0.992 to 0.938. Every channel earns its place.
- **Say this before a judge does:** a single fraud-probability threshold tuned on validation is
  *cheaper* on this synthetic test set, by ₹16,094 per 1,000 [3,145, 30,758]. Most of our extra
  cost is friction on scheduled bill-pay bots, which confirm with the customer *by design*. What a
  threshold can't give: a reason for every decision, cryptographic proof instead of probability, a
  bank-wide kill switch, and robustness to the next agent framework.

---

## 24:00 – 25:00 · Close

> "Banks don't need to stop agents. They need to know who's acting, check what was delegated,
> and confirm it fits the customer, in a millisecond, before the money moves.
> **Let customers delegate. Never let an agent exceed what was delegated.**"

Then hand the laptop over: `/demo/lab`, "Try to move money Asha never authorised."

---

## Hard technical questions

**Your conformal set never seems to widen. Is it doing anything?**
Honestly, on this data, no. With q̂ = 0.0155 a second class would need p̂ ≥ 0.9845, which can't
happen while another class is the argmax, so the set always has size 1 (measured mean 1.0).
The simulated classes separate too cleanly. On real data q̂ grows and sets widen; the density
guard is the one firing today.

**Why isotonic and not Platt scaling?**
Tree ensembles' scores are not logistic in shape. Isotonic assumes only monotonicity. The cost is
step-shaped probabilities, which is fine because the decision only compares p against a few
boundaries.

**Why argmin of expected cost rather than a threshold?**
The right threshold depends on the amount. One threshold over-blocks ₹200 grocery orders and
under-blocks ₹2 lakh transfers. Expected cost gives a closed-form boundary per amount, and the
bank can change the matrix without retraining.

**Why a prior shift instead of reweighting the training set?**
Reweighting changes what the trees learn. Prior shift is exact under label shift (`p(x|y)`
fixed, `p(y)` changed) and is a one-line change when the bank's real fraud rate is known.

**Why can't the model lower the rule floor?**
It was trained on synthetic data. Deterministic evidence (a breached clause, a lookalike, a mule
pattern) shouldn't be explained away by a model that has never seen a real customer.

**Can an attacker just stay inside the mandate?**
Then the damage is bounded by what the customer signed: payees, caps, category, frequency,
expiry. Inside it, intent checks still run, and K1/K4 contain a misbehaving key across all customers.

**What stops someone stealing the agent's key?**
They can sign requests, but only within an existing mandate, which names payees and caps. Theft
shows up as K1/fan-in patterns and the key is quarantined bank-wide in one click.

**Isn't 0.99 AUC suspicious?**
Yes, and we say so: simulated humans and scripted attackers separate more cleanly than reality.
The numbers validate the pipeline and compare policies on equal terms. The cryptography doesn't
depend on any of it.

**Privacy?**
The logger keeps positions, timings, key class and key distance, never key values, never anything
in password or `data-sensitive` fields. Account numbers and payees are salted hashes.

**Is the "AI agent" a real LLM?**
No. The agent harnesses are scripted: they reproduce an LLM agent's timing (observation size →
think time), not its choices.

**Why don't agents get the reasons?**
Reason codes are a map for evasion. The agent sees allow, step-up, hold or block; the bank's
analyst sees the full case file.
