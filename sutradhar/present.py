"""Presentation helpers shared by the bank site and the Sutradhar console.

Everything a person reads goes through here, so raw identifiers (``llm_agent``,
``pending_step_up``, ``amount_log``) never reach the screen and numbers are shown
with a sensible precision.
"""
from __future__ import annotations

import re

ACTOR_LABELS = {
    "human": "Human",
    "scripted_bot": "Scripted bot",
    "llm_agent": "AI agent",
    "unknown_agent": "Unsigned agent",
}

ACTION_LABELS = {"allow": "Allow", "step_up": "Step-up", "hold": "Hold", "block": "Block"}
ACTION_PAST = {"allow": "Allowed", "step_up": "Step-up required", "hold": "Held for review", "block": "Blocked"}

STATUS_LABELS = {
    "completed": "Completed",
    "pending_step_up": "Awaiting confirmation",
    "scoring": "Screening",
    "held": "Held for review",
    "blocked": "Blocked",
    "rejected": "Rejected",
    "declined": "Declined",
    "created": "Initiated",
    "active": "Active",
    "quarantined": "Quarantined",
    "revoked": "Revoked",
    "expired": "Expired",
    "paused": "Paused",
}

CHANNEL_LABELS = {"browser": "internet banking", "agent": "signed agent API", "onboarding": "account opening"}

AUTHORITY_LABELS = {
    "within_mandate": "Within signed mandate",
    "mandate_breach": "Mandate breached",
    "no_mandate": "No mandate presented",
    "rejected": "Signature or mandate rejected",
    "not_applicable": "Not applicable",
}

REASON_FAMILIES = {
    "S": "Agent signature",
    "M": "Mandate clause",
    "P": "Payee lineage",
    "I": "Customer profile",
    "A": "Automation evidence",
    "V": "Verified good evidence",
    "C": "Decision policy",
    "K": "Cross-account typology",
    "U": "Uncertainty",
}

FEATURE_LABELS = {
    "p_human": "Behaves like a person",
    "p_bot": "Behaves like a script",
    "p_agent": "Behaves like an AI agent",
    "declared_agent": "Declared, signed agent",
    "actor_ood": "Behaviour unlike training data",
    "sig_fail": "Agent signature failed",
    "has_mandate": "Mandate presented",
    "mandate_invalid": "Mandate invalid",
    "m1": "M1 per-payment cap exceeded",
    "m2": "M2 payee not on allow-list",
    "m3": "M3 rolling cap exceeded",
    "m4": "M4 merchant category not allowed",
    "m5": "M5 daily frequency exceeded",
    "m6": "M6 outside validity window",
    "m7": "M7 mandate revoked",
    "m8": "M8 presented by another agent",
    "within_mandate": "Inside the signed mandate",
    "mandate_age_h": "Mandate age (hours)",
    "amount_to_cap": "Amount as share of cap",
    "agent_violation_rate": "Agent key violation rate",
    "agent_quarantined": "Agent key quarantined",
    "key_principals_same_payee": "One agent, many customers, one payee",
    "lookalike": "Payee looks like a known one",
    "name_mismatch": "Registered name mismatch",
    "fan_in_24h": "Payee inflow from many accounts (24 h)",
    "new_payee": "First payment to this payee",
    "saved_payee": "Saved payee",
    "payee_added_recent": "Payee added minutes ago",
    "prev_payments_log": "Past payments to this payee",
    "amount_log": "Amount",
    "amount_over_p95": "Amount above usual range",
    "unusual_hour": "Unusual hour for this customer",
    "fresh_mandate_high_value": "New mandate, high value",
    "fp_principals_24h": "Device seen on other accounts",
    "onboarding_fp_cluster": "Application matches a cluster",
    "is_onboarding": "Account opening",
}


def pct(p, digits: int = 1) -> str:
    """A probability as a percentage that never reads as false certainty."""
    try:
        v = float(p) * 100
    except (TypeError, ValueError):
        return "–"
    floor = 10 ** -digits
    if v < floor:
        return f"<{floor:.{digits}f}%"
    if v > 100 - floor:
        return f">{100 - floor:.{digits}f}%"
    return f"{v:.{digits}f}%"


def split_reason(text: str) -> tuple[str, str]:
    """'P1: payee is new' -> ('P1', 'Payee is new')."""
    code, sep, rest = str(text).partition(":")
    if not sep or len(code) > 4 or not code[:1].isalpha():
        return "", str(text)
    rest = re.sub(r"\s*\[SHAP [^\]]*\]\s*$", "", rest).strip()
    return code.strip(), rest[:1].upper() + rest[1:]


def label(mapping: dict, key) -> str:
    if key is None:
        return "–"
    return mapping.get(key) or str(key).replace("_", " ").capitalize()


def plural(n, one: str, many: str | None = None) -> str:
    n = int(n or 0)
    return f"{n:,} {one if n == 1 else (many or one + 's')}"


def js_constants() -> dict:
    """The same vocabulary for the browser (rendered into the page once)."""
    return {
        "actor": ACTOR_LABELS, "action": ACTION_LABELS, "actionPast": ACTION_PAST, "status": STATUS_LABELS,
        "authority": AUTHORITY_LABELS, "families": REASON_FAMILIES, "features": FEATURE_LABELS,
        "channel": CHANNEL_LABELS,
    }


def model_label(version) -> str:
    v = str(version or "")
    if v.startswith("interim"):
        return "Interim expert rules"
    if v.startswith("lgbm-"):
        parts = v.split("-")
        if len(parts) >= 2 and len(parts[1]) == 8 and parts[1].isdigit():
            d = parts[1]
            months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
            return f"LightGBM fusion · trained {int(d[6:])} {months[int(d[4:6]) - 1]} {d[:4]}"
        return "LightGBM fusion"
    return v or "–"
