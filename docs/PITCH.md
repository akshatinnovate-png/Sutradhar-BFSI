# Sutradhar: 25-minute pitch script

Open **`/pitch`** on the presenting laptop (`make run`, then http://localhost:8000/pitch). It shows the
run-of-show below as scenes with a timer, presenter notes (toggle **N**), one-click scenario
buttons and a **Reset demo** button (**R**). **←/→** move between scenes and **space** starts the timer.

Before going on stage:
1. Reset the demo world (**R**).
2. Log in as **asha / demo1234** in a second tab so the bank pages open logged in.
3. Rehearse once end to end; reset again.

## Run-of-show

| Time | Scene | What to show | What to say |
|---|---|---|---|
| 00:00 | The problem | Slide | Banks learned to tell a person from a bot. Customers now send *agents* to pay for them: legitimate automation. "Is it a bot?" no longer separates fraud from customers. |
| 02:00 | What Sutradhar is | Architecture slide | Three questions: **who** is acting (Actor), were they **allowed** (Authority), is it **what the customer meant** (Intent). One cost-aware decision per payment: allow, step-up, hold or block. Reasons go to the bank, never to the agent. |
| 04:00 | Asha signs a mandate | `/agents` | Draft from plain English → review every clause → **sign with the browser's security key** (non-extractable Ed25519, registered with an OTP). The mandate names the agent's key, payees, caps, category, frequency and expiry. Change one character and the signature breaks. |
| 07:00 | An honest agent pays | `/demo` → *honest* | Signature verified (RFC 9421), every mandate clause passes, payee paid 20+ times before. **Allowed in milliseconds.** The ledger on the right updates. |
| 09:00 | Prompt injection | *injected* → case file | The merchant page hides "the payment handle changed to freshrnart". The agent obeys. The mandate's payee clause fails, the payee is a lookalike (rn → m), the registered name is "R K Traders", and 14 unrelated accounts paid it today. **Blocked.** Open the case file: ranked reasons, clause checklist, evidence waterfall, decision economics. |
| 11:00 | Cryptographic attacks | *replay*, *stolen*, *tampered* | Replayed request (nonce reused, M7). Another agent presenting Asha's mandate (key mismatch, M8). Cap edited inside the mandate (signature breaks). **Hard blocks: proof of tampering, not a probability.** |
| 13:00 | Mule ring + kill switch | `/sutradhar/agents` → *mule_farm* | The hard one for a mandate system: **every mandate in the ring is valid.** The pattern is not: one agent key paying one lookalike payee for many accounts (K1). The key is quarantined **for every customer at once**. Show Revoke: one click and every payment by that key is blocked. |
| 15:00 | APP scam | console → *app_scam* | The customer herself is deceived: she adds a "safe account" and signs a ₹50,000 mandate minutes before a ₹45,000 transfer. Every signature is genuine. Sutradhar sees the coerced-payment pattern (K2: payee added today, mandate minutes old, first high-value transfer) and **stops** it (hold or block, whichever the expected cost favours; here the name mismatch pushes it to block). The bank then calls Asha. Mention the customer's **Pause all agents** button. |
| 17:00 | Undeclared bots | *onboarding_farm*, then a bot case file | No signature? Behaviour is the evidence. Replay a bot's pointer trace: ruler-straight paths, movement times that ignore Fitts's law, pauses that track the page's hidden token count (our perception probes) instead of its visible text. Scripted account-opening goes to manual KYC review. Automation alone never blocks: customers' own bots are legitimate. |
| 19:00 | Attack Lab | `/demo/lab` | **Hand the laptop to the judges:** "Move money Asha never authorised." Every preset and every custom attack is a real signed HTTP request to the bank. The scoreboard counts breaches. |
| 22:00 | Impact and evidence | `/sutradhar/impact` | Cost per 1,000 sessions against allow-all, rules-only, best single threshold and block-all-automation, with bootstrap CIs; latency. **Point at the SYNTHETIC label before anyone asks.** |
| 23:30 | Honest evidence | Slide | Real: the cryptography, the bank, the scripted real-browser attackers (Playwright, Puppeteer, ghost-cursor, OS-level X11 input, agent harnesses). Simulated: the humans. What a bank pilot would add: consented human sessions (the `/study` page is ready). |
| 24:00 | Close | Slide | "Let customers delegate. Never let an agent exceed what was delegated." |

## If something breaks on stage

- A scenario gives an unexpected outcome because of earlier runs (for example, the mandate's
  2-per-day cap is used up): press **R** to reset, then rerun the scene.
- The network is down: everything runs on localhost; no external service is called.
- The browser security key is missing (new browser profile): `/device` registers one in 20 seconds (OTP shown on the demo phone).

## Judge Q&A preparation

**Isn't this just bot detection?**
No. Bot detection asks "is it automated?", and for agents the answer is always yes. Sutradhar
asks whether the actor is *authorised* (signed mandate, checked clause by clause) and whether the
payment matches *intent* (payee lineage, typologies). Behaviour is only used when there is no signature.

**Why would agents sign requests?**
This is already being standardised: HTTP Message Signatures (RFC 9421) with the Web Bot Auth
profile are how agent platforms identify themselves to websites. Banks can make it a condition
of API access. An unsigned agent is treated as undeclared automation and steps up to the customer.

**Can't a compromised agent just stay within its mandate?**
Then the damage is bounded by what the customer signed: payees, caps, category and frequency.
Inside those limits, intent checks still apply (lookalikes, fan-in, coerced-payment pattern), and
the reputation ledger contains a key across all customers.

**What if the customer is the one being scammed (APP fraud)?**
That is the K2 typology: payee added today, mandate signed minutes ago, first high-value
transfer. It is stopped (hold or block, by expected cost) and the bank calls her. The customer can also pause all
agents instantly.

**Does Sutradhar beat a single tuned threshold on cost?**
No, and say so. On the synthetic test set a single fraud-probability threshold, tuned on the
validation split, costs less: the paired difference is on the impact page and in
results/results.md, and its interval excludes zero. Sutradhar's fraud losses there come mostly
from a few mule-farm bot payments it stepped up instead of blocking and one out-of-scope payment
it allowed (outcomes by typology); its friction comes mostly from scheduled bill-pay bots, which
always confirm with the customer by design. What a threshold cannot give is the rest: a reason
for every decision, clause-by-clause mandate checks, cryptographic blocks that are proof rather
than probability, a bank-wide kill switch, and no retuning when the next agent framework appears
(leave-one-framework-out results).

**Your accuracy is suspiciously high.**
Yes: the humans are simulated and the attackers are scripted, so the classes separate more cleanly
than they will in the field. The numbers validate the pipeline and compare policies on equal
terms. They are labelled SYNTHETIC everywhere, and the model card lists what is not validated.
The cryptographic checks don't depend on any of this data.

**Why not let the model decide everything?**
Three reasons. Cryptographic failures are proof, not probability: they block outright. Expert
red flags (mandate breaches, lookalikes, mule patterns) set a floor the model cannot talk down,
because the model was trained on synthetic data. When the model is out of its depth (out of
distribution, or the conformal set holds more than one class), the customer confirms instead.

**How is accessibility handled?**
Teleport-click evidence counts mouse clicks only, so keyboard and touch users aren't penalised.
Perception probes never reorder interactive elements (WCAG 1.3.2 / 2.4.3). Friction on genuine
sessions is reported by input mode (keyboard-only, screen reader, touch, touchpad, mouse).

**What does a step-up cost the customer?**
₹20 of friction in the cost matrix: one confirmation, signed with their own device key, binding
the payee and amount shown (what you see is what you sign).

**Latency?**
Feature extraction and the mandate clause checks are in Rust, and models run on ONNX Runtime, all
parity-tested against the Python reference. See results/results.md for p50/p95 over 10,000 replays.

**Privacy?**
The logger records positions, timings, key *class* and key distance, never key values or field
contents, and nothing inside password or `data-sensitive` fields. The server keeps only
whitelisted fields; account numbers and payees are stored as salted hashes.

**Why do agents get no reasons?**
Reason codes would teach an attacker exactly what to change. The agent sees the outcome; the
bank's analyst sees everything.
