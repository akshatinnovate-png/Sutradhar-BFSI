"""The Sutradhar engine: three evidence channels -> fusion -> cost decision -> reasons.

collect() turns one session into Evidence: deterministic facts with reason codes, plus the
numeric feature vector the fusion model sees. decide() fuses it (trained monotone LightGBM
when artifacts exist, otherwise the interim additive log-odds model), applies the cost layer,
the safety floors and the out-of-distribution guard, and writes the reasons.
"""
from __future__ import annotations

import math
import time
from dataclasses import dataclass, field
from datetime import datetime, timezone

import numpy as np

from . import actor as actor_mod
from . import config, decision
from .crypto.httpsig import SignatureError, VerifiedSignature
from .crypto.jws import JWSError, verify_compact
from .crypto.keys import load_public_jwk
from .monitor import SpendRecord, compile_mandate
from .payee import lookalike_of, names_match, principal_ref, reveal
from .store import Store, new_id

INTERIM_VERSION = "interim-rules-v0"

# Interim log-odds per signal (used when no trained model is available).
WEIGHTS = {
    "M0": 3.0, "M1": 4.0, "M2": 4.5, "M3": 3.5, "M4": 3.0, "M5": 2.5, "M6": 4.0,
    "P1": 3.0, "P2": 2.0, "P3": 2.5, "P4": 1.2, "P4s": 0.6, "P5": 2.0,
    "K1": 3.0, "K2": 2.5, "K3": 3.0, "K4": 2.0,
    "I1": 1.0, "I2": 0.5,
    "A1": 1.5, "A2": 0.8, "A3": 0.8, "A4": 1.5,
    "V1": -2.5, "V2": -1.0,
}
HARD_CODES = {"S1", "S2", "S3", "M7", "M8", "K5"}
CHANNEL_OF = {"M": "authority", "S": "authority", "V1": "authority", "K4": "authority", "K5": "authority",
              "P": "intent", "I": "intent", "V2": "intent", "K": "intent", "A": "actor", "U": "actor"}

# Fusion feature vector and monotone direction (+1: can only raise fraud probability,
# -1: can only lower it, 0: unconstrained). A mandate breach or a lookalike can never raise trust.
FUSION_FEATURES: list[tuple[str, str, int]] = [
    ("p_human", "actor", 0), ("p_bot", "actor", 0), ("p_agent", "actor", 0), ("declared_agent", "actor", 0),
    ("actor_ood", "actor", 0),
    ("sig_fail", "authority", 1), ("has_mandate", "authority", 0), ("mandate_invalid", "authority", 1),
    ("m1", "authority", 1), ("m2", "authority", 1), ("m3", "authority", 1), ("m4", "authority", 1),
    ("m5", "authority", 1), ("m6", "authority", 1), ("m7", "authority", 1), ("m8", "authority", 1),
    ("within_mandate", "authority", -1), ("mandate_age_h", "authority", 0), ("amount_to_cap", "authority", 0),
    ("agent_violation_rate", "authority", 1), ("agent_quarantined", "authority", 1),
    ("key_principals_same_payee", "intent", 1), ("lookalike", "intent", 1), ("name_mismatch", "intent", 1),
    ("fan_in_24h", "intent", 1), ("new_payee", "intent", 1), ("saved_payee", "intent", -1),
    ("payee_added_recent", "intent", 1), ("prev_payments_log", "intent", -1), ("amount_log", "intent", 0),
    ("amount_over_p95", "intent", 0), ("unusual_hour", "intent", 1), ("fresh_mandate_high_value", "intent", 1),
    ("fp_principals_24h", "intent", 1), ("onboarding_fp_cluster", "intent", 1), ("is_onboarding", "intent", 0),
]
FUSION_NAMES = [n for n, _, _ in FUSION_FEATURES]


@dataclass
class AgentContext:
    signature: VerifiedSignature | None = None
    signature_error: SignatureError | None = None
    mandate_token: str | None = None


@dataclass
class Evidence:
    kind: str
    channel: str
    amount: float
    vpa: str
    principal: dict | None
    session_id: str | None
    txn_id: str | None
    now: float
    items: list[tuple[str, str, str]] = field(default_factory=list)  # (code, weight_key, text)
    hard: list[str] = field(default_factory=list)
    x: dict = field(default_factory=dict)
    actor: actor_mod.ActorResult | None = None
    authority: dict = field(default_factory=dict)
    intent: dict = field(default_factory=dict)
    mandate_ok: bool = False
    paid_before: bool = False
    agent_row: dict | None = None
    t0: float = 0.0

    def add(self, code: str, text: str, weight_key: str | None = None) -> None:
        self.items.append((code, weight_key or code, text if text.startswith(code) else f"{code}: {text}"))

    def block(self, code: str, text: str) -> None:
        self.hard.append(f"{code}: {text}")

    def vector(self) -> list[float]:
        return [float(self.x.get(n, 0.0)) if self.x.get(n) is not None else float("nan") for n in FUSION_NAMES]


def _channel(code: str) -> str:
    return CHANNEL_OF.get(code) or CHANNEL_OF.get(code[0], "other")


def _inr(x: float) -> str:
    return decision.rupees(x)


# ----------------------------------------------------------------------------- collection
def collect(
    store: Store,
    *,
    principal_id: str,
    vpa: str,
    amount: float,
    mcc: str | None,
    channel: str,
    session_id: str | None,
    txn_id: str | None,
    events: list[dict] | None = None,
    session_meta: dict | None = None,
    agent_ctx: AgentContext | None = None,
    now: float | None = None,
    kind: str = "payment",
    models=None,
) -> Evidence:
    t0 = time.perf_counter()
    now = time.time() if now is None else now
    principal = store.principal(principal_id)
    ev = Evidence(kind=kind, channel=channel, amount=amount, vpa=(vpa or "").lower(), principal=principal,
                  session_id=session_id, txn_id=txn_id, now=now, t0=t0)
    x = ev.x
    meta = session_meta or {}
    pmeta = store.principal_meta(principal_id) if principal else {}
    _authority(store, ev, agent_ctx, principal_id, vpa, amount, mcc, now, pmeta)
    _actor(store, ev, events or [], meta, models)
    if kind == "payment":
        _intent(store, ev, principal_id, vpa, amount, now)
    _fingerprint(store, ev, meta, principal_id, now, kind)
    x["amount_log"] = math.log10(max(amount, 1))
    x["is_onboarding"] = float(kind == "onboarding")
    return ev


def _authority(store, ev, ctx, principal_id, vpa, amount, mcc, now, pmeta) -> None:
    x = ev.x
    for k in ("sig_fail", "has_mandate", "mandate_invalid", "m1", "m2", "m3", "m4", "m5", "m6", "m7", "m8",
              "within_mandate", "agent_violation_rate", "agent_quarantined", "key_principals_same_payee"):
        x[k] = 0.0
    x["mandate_age_h"] = None
    x["amount_to_cap"] = None
    ev.authority = {"status": "not_applicable", "mandate": None, "clauses_passed": []}
    if ev.channel != "agent":
        return
    ctx = ctx or AgentContext()
    ev.authority["status"] = "unverified"
    if ctx.signature_error is not None:
        ev.block(ctx.signature_error.code, ctx.signature_error.reason)
        x["sig_fail"] = 1.0
        if ctx.signature_error.code == "M7":
            x["m7"] = 1.0
    elif ctx.signature is None:
        ev.block("S1", "request is not signed by any agent key")
        x["sig_fail"] = 1.0
    else:
        row = store.agent(ctx.signature.keyid)
        ev.agent_row = row
        if row:
            ev.authority["agent"] = {"name": row["name"], "operator": row["operator"], "kid": row["kid"]}
            if ctx.signature.signature_agent and ctx.signature.signature_agent != row["directory_url"]:
                ev.block("S2", "Signature-Agent does not match the key directory entry for this key")
                x["sig_fail"] = 1.0
            st = store.agent_status(row["kid"])
            stats = store.agent_stats(row["kid"])
            ev.authority["reputation"] = {**stats, "status": st["status"]}
            x["agent_violation_rate"] = stats["violation_rate"]
            if st["status"] == "revoked":
                ev.block("K4", f"agent key {row['name']} was revoked by the bank's kill switch ({st['reason']})")
            elif st["status"] == "quarantined":
                x["agent_quarantined"] = 1.0
                ev.add("K4", f"agent key {row['name']} is quarantined by the bank ({st['reason']})")
            reuse = store.key_principals_same_payee(row["kid"], vpa, now - 86400, principal_id)
            x["key_principals_same_payee"] = float(reuse)
            if reuse >= 3:
                ev.add("K1", f"this agent key paid {vpa} for {reuse} other accounts in 24 h (mule-farming pattern)")
    if pmeta.get("agents_paused"):
        ev.block("K5", "the account holder has paused all AI agents")
    if ev.hard:
        ev.authority["status"] = "rejected"
        return
    if not ctx.mandate_token:
        ev.add("M0", "no mandate presented: the account holder has not signed permission for this agent")
        ev.authority["status"] = "no_mandate"
        return
    x["has_mandate"] = 1.0

    def resolve(kid: str):
        d = store.device(kid)
        return load_public_jwk(d["jwk"]) if d and d["principal_id"] == principal_id else None

    try:
        payload = verify_compact(ctx.mandate_token, resolve).payload
    except JWSError as exc:
        ev.block("M0", f"mandate rejected: {exc.reason}")
        x["mandate_invalid"] = 1.0
        ev.authority["status"] = "rejected"
        return
    ev.authority["payload"] = payload
    jti = payload.get("jti")
    stored = store.mandate(jti) if jti else None
    if payload.get("principal") != principal_ref(ev.principal["account_no"]):
        ev.block("M0", "mandate was signed for a different account")
    elif stored is None:
        ev.block("M0", "mandate is not on record with the bank")
    elif stored["revoked"]:
        ev.block("M6", "the account holder revoked this mandate")
    if ev.hard:
        x["mandate_invalid"] = 1.0
        ev.authority["status"] = "rejected"
        return
    try:
        compiled = compile_mandate(payload, cache_key=ctx.mandate_token)
    except (ValueError, KeyError, TypeError) as exc:
        ev.block("M0", f"mandate is malformed ({exc})")
        x["mandate_invalid"] = 1.0
        return
    now_dt = datetime.fromtimestamp(now, tz=timezone.utc)
    history = [SpendRecord(datetime.fromtimestamp(t, tz=timezone.utc), a) for t, a in store.mandate_spend(jti)
               if t < now]
    violations = compiled.check(agent_thumbprint=ctx.signature.keyid, vpa=vpa, amount=amount, mcc=mcc,
                                now=now_dt, history=history)
    age_s = now - stored["created_at"]
    ev.authority.update(mandate={"jti": jti, "intent": payload.get("intent"), "age_s": round(age_s)},
                        clauses_passed=compiled.passed, clauses_failed=[v.code for v in violations])
    x["mandate_age_h"] = age_s / 3600
    x["amount_to_cap"] = amount / compiled.max_per_txn if compiled.max_per_txn else None
    for v in violations:
        x[v.code.lower()] = 1.0
        (ev.block if v.code in HARD_CODES else ev.add)(v.code, v.message)
    if not violations:
        ev.mandate_ok = True
        x["within_mandate"] = 1.0
        ev.add("V1", f"signed mandate covers this payment: payee, {_inr(compiled.max_per_txn)} cap, "
                     "category, frequency and validity all pass")
    ev.authority["status"] = "rejected" if ev.hard else ("within_mandate" if ev.mandate_ok else "mandate_breach")


def _actor(store, ev, events, meta, models) -> None:
    x = ev.x
    if ev.channel == "agent":
        if ev.agent_row:
            act = actor_mod.declared_agent(ev.agent_row["agent_type"], ev.agent_row["name"])
            if events:  # a declared agent driving a browser: keep its behaviour for analysis
                act.features = {**actor_mod.extract(events, meta), "declared_agent": ev.agent_row["name"]}
            act.probs = {"human": 0.0, "scripted_bot": 0.0, "llm_agent": 1.0}
        else:
            act = actor_mod.ActorResult(agent_class="unknown_agent", features={}, evidence="unsigned", interim=False,
                                        probs={"human": 0.0, "scripted_bot": 0.5, "llm_agent": 0.5})
        x["declared_agent"] = 1.0 if ev.agent_row else 0.0
        x["actor_ood"] = 0.0
    else:
        feats = actor_mod.extract(events, meta)
        act = models.classify_actor(feats) if models is not None else actor_mod.classify_interim(feats)
        if act.probs is None:
            act.probs = {"human": 1.0 if act.agent_class == "human" else 0.0,
                         "scripted_bot": 1.0 if act.agent_class == "scripted_bot" else 0.0,
                         "llm_agent": 1.0 if act.agent_class == "llm_agent" else 0.0}
        x["declared_agent"] = 0.0
        x["actor_ood"] = float(bool(act.ood and act.ood.get("flag")))
    x["p_human"], x["p_bot"], x["p_agent"] = (act.probs.get(k, 0.0) for k in ("human", "scripted_bot", "llm_agent"))
    ev.actor = act
    seen = set()
    for text in act.codes:
        code = text.split(":")[0]
        ev.add(code, text, code if code not in seen else "_zero")
        seen.add(code)


def _intent(store, ev, principal_id, vpa, amount, now) -> None:
    x = ev.x
    vpa_l = vpa.lower()
    history = store.history(principal_id, exclude=ev.txn_id)
    history = [h for h in history if h["created_at"] < now]
    paid = [h for h in history if h["vpa"] == vpa_l]
    saved = {p["vpa"]: p for p in store.principal_payees(principal_id)}
    mandated = [(p.get("vpa") or "").lower() for p in (ev.authority.get("payload") or {}).get("payees", [])]
    trusted = sorted(set(saved) | {h["vpa"] for h in history} | set(mandated))
    look = lookalike_of(vpa, trusted)
    reg = store.payee(vpa)
    ev.paid_before = bool(paid)
    ev.intent = {"payee_registered_name": reg["registered_name"] if reg else None, "previous_payments": len(paid),
                 "saved_payee": vpa_l in saved}
    x.update(lookalike=float(bool(look)), saved_payee=float(vpa_l in saved), new_payee=float(not paid),
             prev_payments_log=math.log1p(len(paid)))
    if look:
        src = "mandated" if look[0] in mandated else "saved"
        ev.add("P1", f"payee {reveal(vpa)} is a lookalike of {src} payee {look[0]}")
        ev.intent["lookalike_of"] = look[0]
    expected = saved[vpa_l]["nickname"] if vpa_l in saved else None
    if expected is None and look:
        lk = store.payee(look[0])
        expected = lk["registered_name"] if lk else None
    check = names_match(expected, reg["registered_name"] if reg else None) if expected else "unavailable"
    ev.intent["payee_name_check"] = check
    x["name_mismatch"] = float(check == "mismatch")
    if check == "mismatch":
        ev.add("P2", f"account name '{reg['registered_name']}' does not match the expected '{expected}'")
    added = saved.get(vpa_l, {}).get("added_at")
    recent = added is not None and now - added < 86400
    x["payee_added_recent"] = float(recent)
    if not paid:
        if vpa_l in saved:
            ev.add("P4", "first payment to this saved payee" + (" (added in the last 24 h)" if recent else ""), "P4s")
        else:
            ev.add("P4", "payee is new: this account has never paid it")
    fan = store.fan_in(vpa, now - 86400, principal_id)
    ev.intent["fan_in_24h"] = fan
    x["fan_in_24h"] = float(fan)
    if fan >= config.FAN_IN_THRESHOLD:
        ev.add("P3", f"payee received money from {fan} unrelated accounts in 24 h")
    amounts = np.array([h["amount"] for h in history], dtype=float)
    x["amount_over_p95"] = None
    x["unusual_hour"] = 0.0
    if amounts.size >= 5:
        q95 = float(np.quantile(amounts, 0.95))
        ev.intent["amount_p95"] = round(q95, 2)
        x["amount_over_p95"] = amount / q95 if q95 else None
        if amount > 1.5 * q95:
            ev.add("I1", f"{_inr(amount)} is above this account's usual range (95th percentile {_inr(q95)})")
        if amounts.size >= 10:
            hours = np.array([datetime.fromtimestamp(h["created_at"], tz=config.IST).hour for h in history])
            hr = datetime.fromtimestamp(now, tz=config.IST).hour
            near = np.isin(hours, [(hr - 1) % 24, hr, (hr + 1) % 24]).mean()
            if near < 0.02:
                x["unusual_hour"] = 1.0
                ev.add("I2", f"payments at {hr:02d}:00 are unusual for this account")
    high = amount >= config.HIGH_VALUE_INR or (x["amount_over_p95"] or 0) > 1
    m = ev.authority.get("mandate")
    fresh = bool(m and m["age_s"] < config.FRESH_MANDATE_S and not paid and high)
    x["fresh_mandate_high_value"] = float(fresh)
    if fresh:
        ev.add("P5", f"mandate was signed {m['age_s'] // 60} min ago and this is its first high-value payment to a new payee")
        if recent:
            ev.add("K2", "coerced-payment (APP scam) pattern: payee added today, mandate signed minutes ago, "
                         "first high-value transfer")
    if paid and not look:
        ev.add("V2", f"this account has paid {vpa} {len(paid)} time{'s' if len(paid) != 1 else ''} before")


def _fingerprint(store, ev, meta, principal_id, now, kind) -> None:
    x = ev.x
    x["fp_principals_24h"] = 0.0
    x["onboarding_fp_cluster"] = 0.0
    fp = meta.get("fp")
    if not fp or ev.channel == "agent":
        return  # a declared agent's cloud browsers are attributed to its key, not to a device
    if kind == "onboarding":
        n = store.fp_sessions(fp, now - 86400, "onboarding")
        x["onboarding_fp_cluster"] = float(max(n - 1, 0))
        if n - 1 >= 2:
            ev.add("K3", f"{n - 1} other sign-ups in 24 h came from this same device fingerprint (synthetic-identity pattern)")
    else:
        n = store.fp_principals(fp, now - 86400, principal_id)
        x["fp_principals_24h"] = float(n)
        if n >= 3:
            ev.add("K1", f"this device was used by {n} other accounts in 24 h (mule-farming pattern)")


# ----------------------------------------------------------------------------- decision
def prior_logit() -> float:
    return math.log(config.BASE_FRAUD_RATE / (1 - config.BASE_FRAUD_RATE))


def rules_probability(weight_keys: list[str], deterministic_only: bool = False) -> float:
    """Interim additive scorer; with deterministic_only, the expert-rule floor (M/P/K codes)."""
    lo = prior_logit() + sum(WEIGHTS.get(k, 0.0) for k in weight_keys
                             if not deterministic_only or (k[0] in "MPK" and WEIGHTS.get(k, 0) > 0))
    return 1 / (1 + math.exp(-lo))


def policy(p: float, amount: float, *, hard: bool, codes: list[str], channel: str, kind: str, actor_class: str | None,
           ood: dict | None, prediction_set: list[str] | None, mandate_ok: bool, quarantined: bool,
           paid_before: bool) -> tuple[str, str, dict, list[str], str | None]:
    """Cost-optimal action, then the safety floors (C0-C4). Shared by the live scorer and the
    offline evaluation, so the numbers in results/ describe exactly the policy that runs.
    `codes` are the risk codes present (positive weight or actor A-codes)."""
    action, costs = decision.choose(p, amount)
    cost_action = action
    floors: list[str] = []
    u1 = None
    up = lambda a: decision.severity(action) < decision.severity(a)  # noqa: E731
    deterministic = {c for c in codes if c[0] in "MPK"}
    if hard:
        return "block", cost_action, costs, floors, u1
    # C3: automation alone is never grounds to block. For payments it is capped at step-up (customers'
    # own bots and agents are legitimate); account opening needs the person for KYC, so a scripted
    # application goes to manual KYC review (hold) instead.
    cap = "hold" if kind == "onboarding" else "step_up"
    if codes and all(c[0] == "A" for c in codes) and decision.severity(action) > decision.severity(cap):
        action = cap
        floors.append("C3: capped at manual KYC review: automation evidence alone never blocks an application"
                      if cap == "hold" else "C3: capped at step-up: automation evidence alone never holds or blocks")
    if channel == "browser" and actor_class in ("scripted_bot", "llm_agent") and up("step_up"):
        action = "step_up"
        floors.append("C2: raised to step-up: undeclared automation must be confirmed by the account holder "
                      "(a declared agent inside a signed mandate skips this)")
    if channel == "agent" and not mandate_ok and up("step_up"):
        action = "step_up"
        floors.append("C2: raised to step-up: an agent without a covering mandate needs the account holder's confirmation")
    if quarantined and up("step_up"):
        action = "step_up"
        floors.append("C2: raised to step-up: the agent's key is quarantined, so the account holder confirms every payment")
    if kind == "payment" and amount >= config.HIGH_VALUE_INR and not paid_before and not mandate_ok and up("step_up"):
        action = "step_up"
        floors.append(f"C2: raised to step-up: {_inr(amount)} to a payee with no history is above the "
                      f"{_inr(config.HIGH_VALUE_INR)} verification floor")
    ambiguous = prediction_set is not None and len(prediction_set) != 1
    if (ood and ood.get("flag")) or ambiguous:
        why = []
        if ood and ood.get("flag"):
            why.append(f"session lies outside the training data (density score {ood.get('score', 0):.2f} > {ood.get('threshold', 0):.2f})")
        if ambiguous:
            why.append(f"actor prediction set is {{{', '.join(prediction_set) or 'empty'}}}")
        u1 = "U1: " + "; ".join(why)
        if not deterministic and action in ("allow", "block", "hold"):
            floors.append(f"C4: {'raised' if action == 'allow' else 'lowered'} to step-up: Sutradhar is out of its depth, "
                          "so the account holder confirms instead of the model deciding alone")
            action = "step_up"
    return action, cost_action, costs, floors, u1


def decide(ev: Evidence, models=None) -> dict:
    risk_items = [(c, wk, t) for c, wk, t in ev.items]
    if models is not None and models.ready:
        p, contrib = models.fraud_probability(ev)
        model_version = models.version
        channel_lo = {"actor": 0.0, "authority": 0.0, "intent": 0.0}
        for name, chan, _ in FUSION_FEATURES:
            channel_lo[chan] += contrib.get(name, 0.0)
        channel_lo = {k: round(v, 2) for k, v in channel_lo.items()}
    else:
        logit = math.log(config.BASE_FRAUD_RATE / (1 - config.BASE_FRAUD_RATE))
        channel_lo = {"actor": 0.0, "authority": 0.0, "intent": 0.0}
        for c, wk, _ in risk_items:
            w = WEIGHTS.get(wk, 0.0)
            logit += w
            ch = _channel(c)
            if ch in channel_lo:
                channel_lo[ch] = round(channel_lo[ch] + w, 2)
        p = 1 / (1 + math.exp(-logit))
        contrib = {}
        model_version = INTERIM_VERSION
    # Expert-rule floor: the learned model may raise risk above what the deterministic red flags
    # (mandate clauses, payee lineage, typologies) imply, but it can never talk the decision down
    # below them. Its training data is synthetic; these rules are not learned from it.
    rule_floor = None
    if models is not None and models.ready:
        det = [wk for c, wk, _ in risk_items if c[0] in "MPK" and WEIGHTS.get(wk, 0) > 0]
        rule_floor = rules_probability(det)
        if det and rule_floor > p:
            p = rule_floor
            model_version += "+rule-floor"
    if ev.hard:
        p = max(p, 0.999)

    act = ev.actor
    ood = act.ood if act else None
    action, cost_action, costs, floors, u1 = policy(
        p, ev.amount, hard=bool(ev.hard), codes=[c for c, wk, _ in risk_items if WEIGHTS.get(wk, 0) > 0 or c[0] == "A"],
        channel=ev.channel, kind=ev.kind, actor_class=act.agent_class if act else None,
        ood=ood, prediction_set=act.prediction_set if act else None, mandate_ok=ev.mandate_ok,
        quarantined=bool(ev.x.get("agent_quarantined")), paid_before=ev.paid_before)
    if u1:
        risk_items.append(("U1", "_zero", u1))

    # Reasons: hard facts, deterministic clause/payee/typology codes, actor evidence, supportive facts, cost.
    order = {"M": 0, "S": 0, "K": 1, "P": 2, "I": 3, "A": 4, "U": 5}
    w_of = lambda c, wk: WEIGHTS.get(wk, 0.0)  # noqa: E731
    risk = sorted([(c, t) for c, wk, t in risk_items if (w_of(c, wk) > 0 or c == "U1") and c[0] != "A"],
                  key=lambda ct: (order.get(ct[0][0], 6), -WEIGHTS.get(ct[0], 0)))
    actor_reasons = [t for c, wk, t in risk_items if c[0] == "A"]
    if models is not None and models.ready and act and act.evidence == "browser":
        actor_reasons = models.actor_reasons(act) or actor_reasons
    positive = [] if ev.hard else [t for c, wk, t in risk_items if WEIGHTS.get(wk, 0) < 0]
    reasons = ev.hard + [t for _, t in risk] + actor_reasons + positive
    if ev.hard:
        reasons.append("C0: a cryptographic or account-holder control failed, so the payment is blocked whatever the amount")
    else:
        reasons.append(decision.cost_reason(cost_action, costs, final=cost_action == action))
    reasons += floors

    ev_latency = round((time.perf_counter() - ev.t0) * 1000, 2)
    return {
        "decision_id": new_id("d"),
        "session_id": ev.session_id,
        "txn_id": ev.txn_id,
        "kind": ev.kind,
        "agent_class": act.agent_class if act else "unknown",
        "trust_score": int(round(100 * (1 - p))),
        "action": action,
        "reason_codes": reasons,
        "latency_ms": ev_latency,
        "p_fraud": round(p, 6),
        "amount_inr": ev.amount,
        "payee": ev.vpa,
        "channel": ev.channel,
        "principal": ev.principal["display_name"] if ev.principal else None,
        "principal_id": ev.principal["id"] if ev.principal else None,
        "channels": {
            "actor": {"class": act.agent_class if act else None, "evidence": act.evidence if act else None,
                      "interim": act.interim if act else True, "probs": act.probs if act else None,
                      "prediction_set": act.prediction_set if act else None, "ood": act.ood if act else None,
                      "features": act.features if act else {}, "log_odds": channel_lo["actor"]},
            "authority": {k: v for k, v in ev.authority.items() if k != "payload"} | {"log_odds": channel_lo["authority"]},
            "intent": {**ev.intent, "log_odds": channel_lo["intent"]},
        },
        "features": {k: (round(v, 4) if isinstance(v, float) and not math.isnan(v) else v) for k, v in ev.x.items()},
        "contributions": {k: round(v, 3) for k, v in contrib.items() if abs(v) >= 0.01},
        "expected_costs": {k: round(v, 2) for k, v in costs.items()},
        "cost_optimal_action": cost_action,
        "rule_floor": round(rule_floor, 6) if rule_floor is not None else None,
        "thresholds": {k: round(v, 6) for k, v in decision.thresholds(ev.amount).items()},
        "model": model_version,
        "ts": ev.now,
    }


def score(store: Store, models=None, **kw) -> dict:
    ev = collect(store, models=models, **kw)
    return decide(ev, models)
