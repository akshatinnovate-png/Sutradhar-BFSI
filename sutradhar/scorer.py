"""The Sutradhar engine: three evidence channels, one fusion step, one decision layer.

Fusion here is an *interim* additive log-odds model with hand-set weights (listed in
WEIGHTS). It has the property the plan requires of the trained model (F17): a rule
violation can only add risk, so it can never raise trust. The monotone LightGBM with
isotonic calibration and prior-shift correction replaces it once the dataset exists.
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
from .monitor import CompiledMandate, SpendRecord
from .payee import lookalike_of, names_match, principal_ref
from .store import Store, new_id

MODEL_VERSION = "interim-rules-v0"

# Log-odds added per signal. Positive raises fraud probability; V-codes lower it and are only
# granted when the corresponding check passes cleanly.
WEIGHTS = {
    "M0": 3.0, "M1": 4.0, "M2": 4.5, "M3": 3.5, "M4": 3.0, "M5": 2.5, "M6": 4.0,
    "P1": 3.0, "P2": 2.0, "P3": 2.5, "P4": 1.2, "P4s": 0.6, "P5": 2.0,
    "I1": 1.0, "I2": 0.5,
    "A1": 1.5, "A2": 0.8, "A3": 0.8,
    "V1": -2.5, "V2": -1.0,
}
# Cryptographic failures are proof of tampering, not uncertainty: they block outright.
HARD_CODES = {"S1", "S2", "S3", "M7", "M8"}
CHANNEL_OF = {"M": "authority", "S": "authority", "V1": "authority", "P": "intent", "I": "intent",
              "V2": "intent", "A": "actor"}


@dataclass
class AgentContext:
    signature: VerifiedSignature | None = None
    signature_error: SignatureError | None = None
    mandate_token: str | None = None


@dataclass
class _Evidence:
    items: list[tuple[str, float, str]] = field(default_factory=list)  # (code, weight, text)
    hard: list[str] = field(default_factory=list)

    def add(self, code: str, text: str, weight_key: str | None = None) -> None:
        w = WEIGHTS.get(weight_key or code, 0.0)
        self.items.append((code, w, f"{code}: {text}" if not text.startswith(code) else text))

    def block(self, code: str, text: str) -> None:
        self.hard.append(f"{code}: {text}")


def _channel(code: str) -> str:
    return CHANNEL_OF.get(code) or CHANNEL_OF.get(code[0], "other")


def _inr(x: float) -> str:
    return decision.rupees(x)


def score(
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
) -> dict:
    t0 = time.perf_counter()
    now = time.time() if now is None else now
    now_dt = datetime.fromtimestamp(now, tz=timezone.utc)
    principal = store.principal(principal_id)
    ev = _Evidence()
    authority: dict = {"status": "not_applicable", "mandate": None, "clauses_passed": []}
    mandate_payload: dict | None = None
    mandate_ok = False
    agent_row = None

    # ---- B. Authority ------------------------------------------------------
    if channel == "agent":
        ctx = agent_ctx or AgentContext()
        authority["status"] = "unverified"
        if ctx.signature_error is not None:
            ev.block(ctx.signature_error.code, ctx.signature_error.reason)
        elif ctx.signature is None:
            ev.block("S1", "request is not signed by any agent key")
        else:
            agent_row = store.agent(ctx.signature.keyid)
            authority["agent"] = {"name": agent_row["name"], "operator": agent_row["operator"],
                                  "kid": agent_row["kid"]} if agent_row else None
            if agent_row and ctx.signature.signature_agent and ctx.signature.signature_agent != agent_row["directory_url"]:
                ev.block("S2", "Signature-Agent does not match the key directory entry for this key")
        if not ev.hard:
            if not ctx.mandate_token:
                ev.add("M0", "no mandate presented: the account holder has not signed permission for this agent")
                authority["status"] = "no_mandate"
            else:
                def resolve(kid: str):
                    d = store.device(kid)
                    return load_public_jwk(d["jwk"]) if d and d["principal_id"] == principal_id else None

                try:
                    verified = verify_compact(ctx.mandate_token, resolve)
                    mandate_payload = verified.payload
                    jti = mandate_payload.get("jti")
                    stored = store.mandate(jti) if jti else None
                    if mandate_payload.get("principal") != principal_ref(principal["account_no"]):
                        ev.block("M0", "mandate was signed for a different account")
                    elif stored is None:
                        ev.block("M0", "mandate is not on record with the bank")
                    elif stored["revoked"]:
                        ev.block("M6", "the account holder revoked this mandate")
                    else:
                        compiled = CompiledMandate.compile(mandate_payload)
                        history = [SpendRecord(datetime.fromtimestamp(t, tz=timezone.utc), a)
                                   for t, a in store.mandate_spend(jti)]
                        violations = compiled.check(
                            agent_thumbprint=ctx.signature.keyid, vpa=vpa, amount=amount, mcc=mcc,
                            now=now_dt, history=[h for h in history])
                        authority["mandate"] = {"jti": jti, "intent": mandate_payload.get("intent"),
                                                "age_s": round(now - stored["created_at"])}
                        authority["clauses_passed"] = compiled.passed
                        for v in violations:
                            (ev.block if v.code in HARD_CODES else ev.add)(v.code, v.message)
                        if not violations:
                            mandate_ok = True
                            ev.add("V1", f"signed mandate covers this payment: payee, {_inr(compiled.max_per_txn)} cap, "
                                         f"category, frequency and validity all pass")
                        authority["status"] = "within_mandate" if mandate_ok else "mandate_breach"
                except JWSError as exc:
                    ev.block("M0", f"mandate rejected: {exc.reason}")
                except (ValueError, KeyError, TypeError) as exc:
                    ev.block("M0", f"mandate is malformed ({exc})")
        if ev.hard:
            authority["status"] = "rejected"

    # ---- A. Actor ----------------------------------------------------------
    if channel == "agent" and agent_row:
        act = actor_mod.declared_agent(agent_row["agent_type"], agent_row["name"])
    elif channel == "agent":
        act = actor_mod.ActorResult(agent_class="unknown_agent", features={}, codes=[], evidence="unsigned", interim=False)
    else:
        act = actor_mod.classify_interim(actor_mod.features(events or [], session_meta or {}))
    seen_a = set()
    for text in act.codes:
        code = text.split(":")[0]
        if code not in seen_a:
            seen_a.add(code)
            ev.add(code, text)
        else:
            ev.items.append((code, 0.0, text))

    # ---- C. Intent ---------------------------------------------------------
    history = store.history(principal_id, exclude=txn_id)
    paid = [h for h in history if h["vpa"] == vpa.lower()]
    saved = {p["vpa"]: p for p in store.principal_payees(principal_id)}
    mandated = [(p.get("vpa") or "").lower() for p in (mandate_payload or {}).get("payees", [])]
    trusted = sorted(set(saved) | {h["vpa"] for h in history} | set(mandated))
    look = lookalike_of(vpa, trusted)
    reg = store.payee(vpa)
    intent: dict = {"payee_registered_name": reg["registered_name"] if reg else None,
                    "previous_payments": len(paid), "saved_payee": vpa.lower() in saved}
    if look:
        src = "mandated" if look[0] in mandated else "saved"
        ev.add("P1", f"payee {vpa} is a lookalike of {src} payee {look[0]}")
        intent["lookalike_of"] = look[0]
    expected_name = None
    if vpa.lower() in saved:
        expected_name = saved[vpa.lower()]["nickname"]
    elif look:
        lk = store.payee(look[0])
        expected_name = lk["registered_name"] if lk else None
    name_check = names_match(expected_name, reg["registered_name"] if reg else None) if expected_name else "unavailable"
    intent["payee_name_check"] = name_check
    if name_check == "mismatch":
        ev.add("P2", f"account name '{reg['registered_name']}' does not match the expected '{expected_name}'")
    if not paid:
        if vpa.lower() in saved:
            ev.add("P4", "first payment to this saved payee", "P4s")
        else:
            ev.add("P4", "payee is new: this account has never paid it")
    fan = store.fan_in(vpa, now - 86400, principal_id)
    intent["fan_in_24h"] = fan
    if fan >= config.FAN_IN_THRESHOLD:
        ev.add("P3", f"payee received money from {fan} unrelated accounts in 24 h")
    amounts = np.array([h["amount"] for h in history], dtype=float)
    if amounts.size >= 5:
        q95 = float(np.quantile(amounts, 0.95))
        intent["amount_p95"] = round(q95, 2)
        if amount > 1.5 * q95:
            ev.add("I1", f"{_inr(amount)} is above this account's usual range (95th percentile {_inr(q95)})")
        hours = np.array([datetime.fromtimestamp(h["created_at"], tz=config.IST).hour for h in history])
        hr = datetime.fromtimestamp(now, tz=config.IST).hour
        near = np.isin(hours, [(hr - 1) % 24, hr, (hr + 1) % 24]).mean()
        if amounts.size >= 10 and near < 0.02:
            ev.add("I2", f"payments at {hr:02d}:00 are unusual for this account")
    if authority.get("mandate") and authority["mandate"]["age_s"] < config.FRESH_MANDATE_S and not paid \
            and (amount >= config.HIGH_VALUE_INR or (amounts.size >= 5 and amount > intent.get("amount_p95", 0))):
        ev.add("P5", f"mandate was signed {authority['mandate']['age_s'] // 60} min ago and this is its first "
                     f"high-value payment to a new payee")
    if paid and not look:
        ev.add("V2", f"this account has paid {vpa} {len(paid)} time{'s' if len(paid) != 1 else ''} before")

    # ---- Fusion ------------------------------------------------------------
    logit = math.log(config.BASE_FRAUD_RATE / (1 - config.BASE_FRAUD_RATE)) + sum(w for _, w, _ in ev.items)
    p = 1 / (1 + math.exp(-logit))
    if ev.hard:
        p = max(p, 0.999)
    contributions: dict[str, float] = {"actor": 0.0, "authority": 0.0, "intent": 0.0}
    for code, w, _ in ev.items:
        ch = _channel(code)
        if ch in contributions:
            contributions[ch] = round(contributions[ch] + w, 2)

    # ---- Decision ----------------------------------------------------------
    action, costs = decision.choose(p, amount)
    cost_action = action
    floors: list[str] = []
    if ev.hard:
        action = "block"
    else:
        risk_codes = {c for c, w, _ in ev.items if w > 0}
        if risk_codes and risk_codes <= {"A1", "A2", "A3"} and decision.severity(action) > decision.severity("step_up"):
            action = "step_up"
            floors.append("C3: capped at step-up: automation evidence alone never holds or blocks")
        if channel == "browser" and act.agent_class == "scripted_bot" and decision.severity(action) < decision.severity("step_up"):
            action = "step_up"
            floors.append("C2: raised to step-up: undeclared automation must be confirmed by the account holder "
                          "(a declared agent inside a signed mandate skips this)")
        if channel == "agent" and not mandate_ok and decision.severity(action) < decision.severity("step_up"):
            action = "step_up"
            floors.append("C2: raised to step-up: an agent without a covering mandate needs the account holder's confirmation")
        if amount >= config.HIGH_VALUE_INR and not paid and not mandate_ok and decision.severity(action) < decision.severity("step_up"):
            action = "step_up"
            floors.append(f"C2: raised to step-up: {_inr(amount)} to a payee with no history is above the "
                          f"{_inr(config.HIGH_VALUE_INR)} verification floor")

    risk = [t for c, w, t in sorted(ev.items, key=lambda x: -x[1]) if w > 0]
    order = {"M": 0, "S": 0, "P": 1, "I": 2, "A": 3}
    risk.sort(key=lambda t: order.get(t[0], 4))
    positive = [] if ev.hard else [t for c, w, t in ev.items if w < 0]
    zero = [t for c, w, t in ev.items if w == 0]
    reasons = ev.hard + risk + zero + positive
    reasons.append(decision.cost_reason(cost_action, costs, final=cost_action == action) if not ev.hard else
                   "C0: a cryptographic check failed, so the payment is blocked whatever the amount")
    reasons += floors

    latency_ms = round((time.perf_counter() - t0) * 1000, 2)
    did = new_id("d")
    return {
        "decision_id": did,
        "session_id": session_id,
        "txn_id": txn_id,
        "agent_class": act.agent_class,
        "trust_score": int(round(100 * (1 - p))),
        "action": action,
        "reason_codes": reasons,
        "latency_ms": latency_ms,
        "p_fraud": round(p, 6),
        "amount_inr": amount,
        "payee": vpa.lower(),
        "channel": channel,
        "principal": principal["display_name"] if principal else None,
        "channels": {
            "actor": {"class": act.agent_class, "evidence": act.evidence, "interim": act.interim,
                      "features": act.features, "log_odds": contributions["actor"]},
            "authority": {**authority, "log_odds": contributions["authority"]},
            "intent": {**intent, "log_odds": contributions["intent"]},
        },
        "expected_costs": {k: round(v, 2) for k, v in costs.items()},
        "thresholds": {k: round(v, 6) for k, v in decision.thresholds(amount).items()},
        "model": MODEL_VERSION,
        "ood_guard": "not yet trained (conformal guard arrives with the fusion model)",
        "ts": now,
    }
