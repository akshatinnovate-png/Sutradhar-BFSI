"""Intent Mandate drafting and payload construction (F7).

Signing flow (added to F7 in the plan):
  1. The principal logs in and registers this browser as a security key: an Ed25519 key
     generated with WebCrypto, non-extractable, kept in IndexedDB. Registration needs the
     one-time code sent to the principal's phone. The bank stores only the public JWK.
  2. The principal writes a plain-language instruction. A drafter turns it into mandate
     fields. (This slice ships a deterministic drafter; the LLM drafter plugs into the same
     interface. Either way no LLM sits on the scoring path.)
  3. The principal reviews and edits the fields, then the bank fixes the payload (adding
     jti, nonce, principal reference and agent key thumbprint) and the browser signs it as
     a compact JWS with alg EdDSA. The private key never leaves the browser.
  4. The bank verifies the signature against the registered device key and checks the
     payload is byte-for-byte what the principal reviewed before storing it.
"""
from __future__ import annotations

import re
import secrets
from datetime import datetime, timedelta

from . import config
from .crypto.keys import THUMBPRINT_PREFIX
from .payee import principal_ref, skeleton

MCC_KEYWORDS = {
    "5411": ["grocer", "grocery", "groceries", "supermarket", "vegetables", "pantry"],
    "4900": ["electric", "electricity", "power bill", "utility"],
    "4814": ["internet", "broadband", "fibre", "fiber", "wifi"],
    "6513": ["rent", "landlord"],
    "5912": ["medicine", "medicines", "pharmacy", "chemist"],
}
MCC_LABELS = {"5411": "Groceries", "4900": "Electricity & utilities", "4814": "Telecom & internet",
              "6513": "Rent", "5912": "Pharmacy", "P2P": "Sent to a person"}

_NUM = r"₹?\s*(?:rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(k|thousand|lakh)?"


def _amount(num: str, unit: str | None) -> float:
    v = float(num.replace(",", ""))
    if unit in ("k", "thousand"):
        v *= 1000
    elif unit == "lakh":
        v *= 100000
    return v


def draft_from_instruction(text: str, saved_payees: list[dict], now: datetime | None = None) -> dict:
    """Deterministic drafter: instruction -> editable mandate fields."""
    now = now or datetime.now(config.IST)
    t = " " + text.lower() + " "
    notes: list[str] = []

    mcc = sorted({code for code, words in MCC_KEYWORDS.items() if any(w in t for w in words)})
    payees = []
    t_sk = skeleton(t)
    for p in saved_payees:
        nick = (p.get("nickname") or "").lower()
        local = p["vpa"].split("@")[0]
        if (nick and skeleton(nick).replace(" ", "") in t_sk.replace(" ", "")) or skeleton(local) in t_sk:
            payees.append(p["vpa"])
    if not payees and re.search(r"usual|regular|normal", t) and mcc:
        payees = [p["vpa"] for p in saved_payees if p.get("mcc") in mcc]
        if payees:
            notes.append("Payees taken from your saved payees in the same category.")
    for p in saved_payees:
        if p["vpa"] in payees and p.get("mcc") and p["mcc"] not in mcc:
            mcc.append(p["mcc"])

    per_txn = None
    m = re.search(r"(?:up to|upto|max(?:imum)?(?: of)?|no more than|under|below|limit(?: of)?)\s*" + _NUM, t)
    if m:
        per_txn = _amount(m.group(1), m.group(2))
    rolling, window = None, 30
    m = re.search(_NUM + r"\s*(?:per|a|each|every|in a)\s*(month|week)", t)
    if m:
        rolling, window = _amount(m.group(1), m.group(2)), (30 if m.group(3) == "month" else 7)
        if per_txn == rolling:
            per_txn = None
    if per_txn is None:
        nums = [_amount(a, b) for a, b in re.findall(_NUM, t) if a.replace(",", "").replace(".", "").isdigit()]
        nums = [n for n in nums if n != rolling and n >= 10]
        per_txn = nums[0] if nums else 5000.0
        if not nums:
            notes.append("No amount found: per-payment cap defaulted to ₹5,000.")
    if rolling is None:
        rolling = per_txn * 3
        notes.append(f"No monthly limit found: rolling cap set to 3 × the per-payment cap over {window} days.")

    per_day = 2
    m = re.search(r"(once|twice|thrice|\d+\s*times)\s*(?:a|per)\s*day", t)
    if m:
        word = m.group(1)
        per_day = {"once": 1, "twice": 2, "thrice": 3}.get(word) or int(re.sub(r"\D", "", word))
    elif re.search(r"weekly|once a week|every week", t):
        per_day = 1

    exp = now + timedelta(days=30)
    m = re.search(r"for\s+(\d+)\s+(day|week|month)s?", t)
    if m:
        n = int(m.group(1))
        exp = now + timedelta(days=n * {"day": 1, "week": 7, "month": 30}[m.group(2)])
    m = re.search(r"until\s+(\d{1,2})\s+([a-z]{3})[a-z]*\s*(\d{4})?", t)
    if m:
        try:
            year = int(m.group(3) or now.year)
            d = datetime.strptime(f"{m.group(1)} {m.group(2)} {year}", "%d %b %Y").replace(tzinfo=config.IST)
            if d < now:
                d = d.replace(year=year + 1)
            exp = d
        except ValueError:
            pass

    return {
        "intent": text.strip(),
        "payees": payees,
        "mcc": mcc or ["5411"],
        "max_per_txn_inr": round(per_txn, 2),
        "max_rolling_inr": round(rolling, 2),
        "window_days": window,
        "max_txn_per_day": per_day,
        "nbf": now.replace(microsecond=0).isoformat(),
        "exp": exp.replace(microsecond=0).isoformat(),
        "notes": notes,
        "drafter": "rules-v0",
    }


def build_payload(*, account_no: str, agent_thumbprint: str, fields: dict, now: datetime | None = None) -> dict:
    """Fix the exact payload the principal will sign."""
    now = now or datetime.now(config.IST)
    payees = [{"vpa": v.strip().lower()} for v in fields["payees"] if v.strip()]
    if not payees:
        raise ValueError("a mandate needs at least one payee")
    per_txn = float(fields["max_per_txn_inr"])
    rolling = float(fields["max_rolling_inr"])
    per_day = int(fields["max_txn_per_day"])
    window = int(fields.get("window_days", 30))
    if per_txn <= 0 or rolling < per_txn or per_day < 1 or window < 1:
        raise ValueError("caps must be positive and the rolling cap at least the per-payment cap")
    nbf = datetime.fromisoformat(fields["nbf"])
    exp = datetime.fromisoformat(fields["exp"])
    if nbf.tzinfo is None:
        nbf = nbf.replace(tzinfo=config.IST)
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=config.IST)
    if exp <= nbf or exp - nbf > timedelta(days=366):
        raise ValueError("expiry must be after the start and within a year")
    return {
        "typ": "kya-intent-mandate",
        "jti": "m-" + secrets.token_hex(6),
        "principal": principal_ref(account_no),
        "agent_kid": THUMBPRINT_PREFIX + agent_thumbprint,
        "intent": str(fields.get("intent", ""))[:280],
        "max_per_txn_inr": per_txn,
        "max_rolling_inr": {"amount": rolling, "window_days": window},
        "payees": payees,
        "mcc": [str(m) for m in fields["mcc"]],
        "max_txn_per_day": per_day,
        "nbf": nbf.isoformat(),
        "exp": exp.isoformat(),
        "iat": now.replace(microsecond=0).isoformat(),
        "nonce": secrets.token_hex(12),
    }
