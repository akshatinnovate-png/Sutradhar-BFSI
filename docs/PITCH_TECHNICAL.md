# Sutradhar: technical demo script (read aloud, about 25 minutes)

How to use this script:

- Lines starting with **DO** are what you click. Don't read them out.
- Everything under **SAY** is meant to be read out loud, word for word if you like.
- Lines starting with **NOTE** are reminders for you only.

All numbers come from the running code and from `results/results.md`. If you retrain the models,
check the percentages again.

---

## Before you go on stage

**DO**, about 10 minutes before:

1. Stop the server. Run `py tasks.py seed`, then `py tasks.py run`.
2. Normal browser window: sign in as asha, password demo1234. Go to Security and create a key
   (the code appears on the phone picture on the right). Then go to AI agents, pick PantryPal,
   keep the default text, click Draft mandate, then Review and sign, then Sign with security key.
   Finish on the Overview page.
3. Incognito window (Ctrl+Shift+N): sign in as rahul, password demo1234. Create a security key the
   same way. Finish on the Pay page.
4. A third tab: open localhost:8000/demo and click the AI agents tab.

**NOTE:** reset close to the pitch. The lookalike payment then shows 92.3% risk, which matches
this script.

---

## 1. The problem (about 1 minute)

**SAY:**

UPI moves billions of payments every month. For ten years, banks have protected those payments
by asking one question: is this a human, or is it a bot?

That question just stopped working. Customers are now sending AI agents to pay their bills. Those
agents are bots, and they are legitimate. So "is it automated?" no longer separates the customer
from the criminal.

Sutradhar replaces that one question with three. Who is acting? Who authorised it? And does this
payment fit this customer? It answers all three for every payment, in about one millisecond,
before a single rupee moves.

One honest note before we start. The people in our training data are simulated, and the attackers
are scripted browsers. Every result is labelled synthetic. The cryptography and the bank are real
code. The AI agents you'll see follow a fixed script. They are not a real language model.

---

## 2. How it works (about 2 minutes)

**SAY:**

Sutradhar has three channels.

The first is the actor channel. It asks who is acting. When there's no cryptographic signature,
it looks at behaviour. We never record what you type or which keys you press. We only record
positions, timings, the type of key, and how far your finger travelled. From that we compute 38
features, and a LightGBM model decides whether this is a human, a scripted bot, or an AI agent.

The second is the authority channel. It asks who authorised the payment. A real agent signs every
request with its own key, and carries a mandate: a permission slip the customer signed with their
security key. We check that permission clause by clause.

The third is the intent channel. It asks whether the payment fits the customer. Is the payee a
lookalike of someone they trust? Has a ring of strangers been paying this account today? Is the
amount far outside their normal range?

All three feed one fusion model that outputs a single fraud probability. Then we pick the action
that costs the least money: allow, ask the customer to confirm, hold for review, or block.

Around the model there are three guard rails. Cryptographic failures block outright, because
they're proof, not probability. Hard red flags set a minimum risk the model can never talk down.
And when the model is out of its depth, it doesn't guess: it asks the customer.

The bank sees every reason. The agent only sees the outcome, because giving it the reasons would
teach an attacker exactly what to change.

The whole decision takes about 0.9 milliseconds in the typical case, and 1.4 milliseconds at the
95th percentile, measured over ten thousand replays. Feature extraction runs in Rust and the
models run on ONNX Runtime.

---

## 3. Demo: a normal payment (about 2 minutes)

**DO:** In Asha's window, go to Pay. Tap City. Type 1500. Click Pay.

**SAY:**

This is Asha, paying her electricity bill. Watch the right edge of the screen.

The page blurs, and Sutradhar deals the payment onto a card. The three checks resolve one by one:
who is acting, who authorised it, does it fit. Then the verdict stamps.

Here's how the verdict is chosen. Each action has two costs. One is the cost if the payment was
genuine and we got in the way. The other is the share of the money we lose if the payment was
fraud and we let it through.

Allowing costs nothing if it's genuine, but we lose the full amount if it's fraud. Asking the
customer to confirm costs twenty rupees of friction, and we'd still lose about thirty percent of
the amount if it's fraud. Holding for review costs a hundred and fifty rupees, and we'd lose ten
percent. Blocking costs five hundred rupees if the customer was genuine, but we lose nothing.

For every payment we take the fraud probability, work out the expected cost of each of the four
actions, and choose the cheapest.

That means the cut-off points aren't fixed numbers somebody typed in. They move with the amount.
For a fifteen hundred rupee payment, we only ask the customer to confirm once the risk goes above
1.87 percent. For a forty-five thousand rupee transfer, we ask at just 0.063 percent. Bigger
payments get stopped at much lower risk, automatically.

The trust score on the card is simply a hundred times one minus the fraud probability.

---

## 4. Demo: the lookalike payee (about 3 minutes)

**DO:** Press Esc. Tap New. Type freshrnart@examplebank, spelled with r-n, not m. Type 4000. Click Pay.

**SAY:**

Now Asha pays a new UPI ID. Look closely: it says fresh-r-n-art, not freshmart. On most screens,
r-n looks exactly like m.

Sutradhar blocks it at 92 percent risk. Here's exactly where that number comes from.

Step one: the lookalike check. We rewrite the handle using the Unicode standard's list of
characters that look alike: r-n becomes m, two v's become w, zero becomes o, and Cyrillic letters
become their Latin twins. After that rewrite, freshrnart becomes freshmart, which is identical to
a payee Asha already trusts. That's red flag P1.

On top of that, the name registered to this account is "R K Traders", not FreshMart. That's red
flag P2. More than five unrelated accounts have paid this handle in the last twenty-four hours,
which is a mule pattern. That's P3. And Asha has never paid this account before. That's P4.

Step two: the rule floor. Each red flag adds a fixed amount to the log-odds of fraud. We start
from the real-world fraud rate of 0.2 percent, which is a log-odds of minus 6.2. P1 adds 3, P3
adds 2.5, P2 adds 2, and P4 adds 1.2. That brings us to plus 2.5, which is a probability of 92.3
percent. The learned model is allowed to push risk higher than this floor, but never lower.

Step three: the decision. At four thousand rupees and 92 percent risk, allowing would cost about
3,700 rupees in expected losses. Asking Asha to confirm would cost about 1,100. Holding would cost
about 380. Blocking costs just 38 rupees. So Sutradhar blocks it. That's the cheapest action in
rupees, not a threshold someone guessed.

**DO:** Click Details on the card.

**SAY:**

Flip the card and you get the decision record: every reason code, the reference number, the
model version, and how long the decision took. This record stays with the bank. The person or
agent who asked for the payment never sees it.

**NOTE:** if the card says 49.7 percent instead, the data was reset more than a day ago and the
mule signal has expired. Say this instead: "Without the mule signal the risk is 49.7 percent,
and blocking still wins, by just 22 rupees over holding."

---

## 5. Telling people from bots (about 3 minutes)

**SAY:**

When a payment comes with no agent signature, behaviour is our only evidence. We look at it in
three layers.

Layer one is automation traces. Events the browser marks as synthetic. Signs of WebDriver or a
headless browser. Clicks that appear with no mouse movement in the 300 milliseconds before them.
We only count that for mouse users, so keyboard and touch users are never penalised. And form
fields that fill in without a single keystroke.

Layer two is the laws of human movement. Fitts's law says the time a human takes to reach a
target grows with distance and shrinks with the target's size, in a very specific logarithmic
way. We fit that law to every session. If movement time doesn't follow it, or barely changes with
difficulty, that's a sign of a script.

Hick's law says decision time grows with the number of choices on screen. We fit that too.

For typing, we check whether the gap between keystrokes grows with the distance between keys on
the keyboard. Real fingers have to travel. Scripts don't.

And we check coherence. A real person has one motor speed that shows up in their pointer, their
typing, and their scrolling. Mimicry tools fake each one separately, so they don't agree with
each other.

Layer three is how long the actor pauses to think. Humans read the visible words on a page. An AI
agent's thinking time depends on how much hidden page content it has to process. So we add
invisible content that changes on every page view, independently of the visible text. Then we
measure which one the pauses follow. Humans follow the visible words. Agents follow the hidden
content. These probes never move buttons or links around, so accessibility isn't affected.

We also check whether the model is out of its depth, in two ways.

The first is conformal prediction. On held-out data, we calibrate a set of plausible answers that
contains the true one at least 90 percent of the time. On our data, it actually contains it 98.8
percent of the time.

The second is a density check. We measure how far this session is from the five most similar
sessions we've ever seen. If it's further than 99 percent of known sessions, we flag it as
unfamiliar.

If either check fires and there are no hard red flags, the model doesn't decide alone. The
customer confirms. You'll sometimes see that live on a card: "session lies outside the training
data."

Automation on its own never blocks a payment. A customer's own bot is legitimate. The worst it
gets is a request to confirm.

---

## 6. Letting an agent pay, safely (about 4 minutes)

**SAY:**

Before we started, Asha gave her AI agent, PantryPal, permission to buy groceries. Here's what
that permission really is.

Her security key is an Ed25519 key created inside her browser and marked as non-exportable. Not
even our own website's code can read the private half. The bank only stores the public half. She
linked it to her account with a one-time code.

The permission itself, which we call a mandate, is a signed document. It names exactly one agent
key, the payees that agent may pay, the most it may pay at once, the most it may pay over thirty
days, the shop category, how many payments per day, and an expiry date. If anyone changes a
single character, the signature breaks.

Every time the agent pays, we check eight things. Is the request signed by the agent the mandate
names? Is the mandate still valid and not revoked? Is the payee on the list? Is the amount under
the per-payment limit? Is it under the thirty-day limit? Is it the right kind of shop? Is it under
the daily count? And have we seen this exact request before?

The agent's request is signed too, using the internet standard for signing web requests, RFC
9421. The signature covers the method, the address, the path, a fingerprint of the request body,
and the mandate itself. A signature is only valid for five minutes, and every request carries a
one-time number, so it can't be replayed.

**DO:** Switch to the demo tab. Click Honest. Switch back to Asha's Overview.

**SAY:**

PantryPal is now paying for groceries. Watch Asha's screen: a notification slides in, and a new
card lands in the deck. Signature verified, every clause passes, a payee she's paid many times
before. Allowed.

Now let's attack it.

**DO:** Click Injected, then come back and open the new card.

**SAY:**

In this one, a poisoned product review tells PantryPal that the shop's payment address has
changed to freshrnart. The agent believes it. Sutradhar blocks it. The payee isn't in the
mandate, it's a lookalike, the name doesn't match, and a ring of accounts has been paying it.

**DO:** Click Overcap.

**SAY:**

Here the agent tries to pay nine thousand rupees against a five thousand rupee limit. Blocked on
the amount clause.

**DO:** Click Replay, then Stolen.

**SAY:**

Replay: an attacker resends PantryPal's last valid request. Stolen: a different agent presents
Asha's mandate, signed with its own key. Both are blocked outright, whatever the model says.
These aren't probabilities. They're proof.

**DO:** Click Tampered.

**SAY:**

Here the agent edits its own mandate to raise the limit to fifty thousand. The signature no
longer matches, so the agent has no valid permission at all. Blocked.

**DO:** Click No mandate. On Asha's screen, open the card and click Approve with key.

**SAY:**

Finally, a properly signed agent with no permission at all. That isn't blocked. It goes to Asha
to confirm.

When she approves, her key signs a message containing this exact payee and this exact amount. So
even if someone tricked her into approving, that approval can't be reused for a different payee
or a bigger amount. What you see is what you sign.

---

## 7. How three channels become one number (about 2 minutes)

**SAY:**

The fusion model takes 36 features: the actor probabilities, the result of every mandate clause,
the agent's track record, the payee checks, the customer's normal habits, and patterns across
accounts.

We train it carefully. The actor scores it learns from come from models that never saw those
sessions, so it can't learn from leaked answers.

We also force the model to respect common sense. For features like a broken mandate clause, a
lookalike payee, or a mule pattern, the model is mathematically constrained so these can only
ever raise risk, never lower it.

Then we calibrate the scores on held-out data, so that 30 percent really means 30 percent.

Then comes an important step. Our training data is about half fraud. Real life is about 0.2
percent fraud. So we use Bayes' rule to adjust every probability to the real-world rate. In
practice it's dramatic. A model that's 50 percent sure becomes 0.19 percent. Ninety percent sure
becomes 1.7 percent. Ninety-nine percent sure becomes 16 percent. Only at 99.9 percent sure do
we get to 66 percent.

That's why one weak signal never blocks anybody. At a real-world fraud rate, the evidence has to
be overwhelming.

Every decision also comes with its reasons. We use SHAP values, which split the model's output
exactly into one contribution per feature, and those contributions add up to the final score. We
add them up per channel, and that decides whether each of the three checks on the card shows
green or red.

---

## 8. Fraud a mandate alone can't catch (about 1.5 minutes)

**DO:** Click Mule farm, then App scam.

**SAY:**

Mule farm. Four accounts, four perfectly valid mandates, all paying the same lookalike account.
Each payment passes its own mandate on its own. But one agent key paying one payee on behalf of
many different customers in a single day is a mule ring. The bank quarantines that key for every
customer at once, and one click revokes it everywhere.

App scam. Here Asha herself is deceived. A scammer talks her into adding a "safe account",
signing a fresh mandate for fifty thousand rupees, and moving forty-five thousand straight away.
Every signature is genuine. But the pattern isn't: a payee added today, a mandate less than an
hour old, and its first large payment. At forty-five thousand rupees, blocking becomes the
cheapest action once the risk passes just 7.2 percent. Sutradhar stops it, and the bank calls
Asha.

And Asha has one more tool. Pause all agents. One tap, and no agent can move a rupee until she
says so.

---

## 9. People paying people (about 1 minute)

**DO:** In Rahul's incognito window: Pay, tap Asha, type 2500, click Pay. If it asks, click
Approve with key. Then show Asha's window.

**SAY:**

Every customer has their own UPI ID. Here's Rahul sending Asha two and a half thousand rupees.
Sutradhar checks it like any other payment. A first payment to a person is a mild warning sign,
not a block.

And on Asha's screen, it arrives live: "Rahul Iyer sent you 2,500 rupees", and her balance goes up.

---

## 10. The evidence, honestly (about 1.5 minutes)

**DO:** Open localhost:8000/sutradhar/impact. Point at the synthetic label first.

**SAY:**

These results are on synthetic data, and the label says so.

On the test set, Sutradhar stopped 99 percent of fraud. The ability to rank fraud above genuine
payments, the ROC AUC, is 0.992. About 22 percent of genuine sessions were asked to confirm, and
most of those are scheduled bill-payment bots, which we ask to confirm by design.

Compared with a rules-only system, Sutradhar saves about two hundred and eighty-four thousand
rupees per thousand sessions.

When we retrain the bot detector without a particular automation tool and then test it on that
tool, it still catches it 99 to 100 percent of the time. The one honest exception is recorded
trace replay, with only sixteen examples, where it catches half.

Every channel earns its place. Remove the intent channel and costs rise more than thirteen-fold.
Remove the authority channel and the ranking score drops from 0.992 to 0.938.

And I'll say this before you ask. On this synthetic test set, a single tuned risk threshold is
actually cheaper than Sutradhar, by about sixteen thousand rupees per thousand sessions. What a
single threshold can't give you is a reason for every decision, cryptographic proof instead of a
guess, a bank-wide kill switch, and a system that holds up when the next agent framework appears.

---

## 11. Close (about 1 minute)

**SAY:**

Banks don't need to stop AI agents. They need to know who is acting, check exactly what was
delegated, and make sure it fits the customer. In a millisecond, before the money moves.

Let customers delegate. Never let an agent exceed what was delegated.

Thank you. And if you'd like to try, here's the laptop: try to move money Asha never authorised.

**DO:** Open localhost:8000/demo/lab and hand over the laptop.

---

## Answers to hard questions

Read the answer that fits. Each one is short enough to say in about twenty seconds.

**"Your conformal sets never seem to have more than one answer. Is that part doing anything?"**

Honestly, on this data, no. The simulated humans and bots separate so cleanly that the model is
almost always more than 98 percent sure, so the set never needs a second answer. On real data
that would change. Today it's the density check that catches unfamiliar sessions.

**"Why calibrate that way rather than with a simple curve?"**

Tree models don't produce scores with a neat S-shaped relationship to the truth. The method we
use only assumes that a higher score means higher risk. It gives step-shaped probabilities, but
that's fine, because we only compare the probability against a few cut-off points.

**"Why choose the cheapest action instead of using one threshold?"**

Because the right threshold depends on the amount. One threshold either annoys people buying
two hundred rupees of groceries or lets through a two lakh transfer. Expected cost gives the
right cut-off for every amount, and the bank can change the costs without retraining anything.

**"Why adjust for the fraud rate afterwards instead of rebalancing the training data?"**

Rebalancing changes what the model learns. Adjusting afterwards is exact when only the fraud
rate changes, and when the bank knows its real fraud rate it's a one-line change.

**"Why can't the model lower the rule floor?"**

Because it was trained on synthetic data. Hard evidence, like a broken mandate clause or a
lookalike payee, shouldn't be explained away by a model that has never seen a real customer.

**"Can't a compromised agent just stay inside its mandate?"**

Then the damage is limited to what the customer signed: those payees, those limits, until that
date. Inside those limits the intent checks still run, and a misbehaving key can be quarantined
for every customer at once.

**"What if someone steals the agent's key?"**

They can only act inside an existing mandate, with its payees and limits. Misuse shows up as
cross-account patterns, and the bank can quarantine the key everywhere in one click.

**"Isn't 99 percent accuracy suspicious?"**

Yes, and we say so. Simulated people and scripted attackers are easier to separate than the
real world. These numbers show the pipeline works and let us compare approaches fairly. The
cryptographic checks don't depend on any of this data.

**"What about privacy?"**

We never record key values or anything typed into password or sensitive fields. Only positions,
timings, key type and key distance. Account numbers and payees are stored as salted hashes.

**"Is the AI agent a real language model?"**

No. Our agents follow a fixed script that reproduces an AI agent's timing, not its choices.

**"Why don't you tell the agent why it was blocked?"**

Because the reasons are a map for getting around us. The agent sees allow, confirm, hold or
block. The bank's analyst sees everything.
