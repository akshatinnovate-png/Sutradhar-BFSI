"""Payee lineage (F15): lookalike detection with a TR39-style confusable skeleton then
Jaro-Winkler, plus helpers for the other P-codes."""
from __future__ import annotations

import hashlib
import unicodedata

from rapidfuzz.distance import JaroWinkler

from . import config

# A curated subset of Unicode TR39 confusables relevant to VPA handles. Multi-character
# sequences first (they are applied before single characters).
_MULTI = [("rn", "m"), ("vv", "w"), ("cl", "d")]
_SINGLE = {
    "0": "o", "1": "l", "|": "l", "!": "l", "5": "s", "$": "s", "@": "a",
    # Cyrillic
    "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "х": "x", "у": "y", "і": "l",
    "ј": "j", "ԁ": "d", "ѕ": "s", "һ": "h", "ӏ": "l", "к": "k", "м": "m", "т": "t", "в": "b",
    # Greek
    "ο": "o", "ν": "v", "α": "a", "ι": "l", "κ": "k", "ρ": "p", "τ": "t", "υ": "u",
}
LOOKALIKE_JW = 0.93


def skeleton(text: str) -> str:
    s = unicodedata.normalize("NFKC", text).replace("I", "l").casefold()
    s = "".join(_SINGLE.get(ch, ch) for ch in s)
    s = "".join(ch for ch in s if not unicodedata.category(ch).startswith("M"))
    for a, b in _MULTI:
        s = s.replace(a, b)
    return s


def split_vpa(vpa: str) -> tuple[str, str]:
    local, _, handle = vpa.strip().lower().partition("@")
    return local, handle


def reveal(text: str) -> str:
    """Make non-ASCII characters visible to an analyst: 'frеshmart' -> 'fr[е U+0435 CYRILLIC SMALL LETTER IE]shmart'."""
    out = []
    for ch in text or "":
        if ord(ch) < 128:
            out.append(ch)
        else:
            out.append(f"[{ch} U+{ord(ch):04X} {unicodedata.name(ch, 'UNKNOWN')}]")
    return "".join(out)


def lookalike_of(vpa: str, trusted: list[str]) -> tuple[str, float] | None:
    """Return (trusted_vpa, similarity) if vpa imitates one of the trusted payees."""
    target = vpa.strip().lower()
    local, handle = split_vpa(target)
    sk = skeleton(local)
    best: tuple[str, float] | None = None
    for t in trusted:
        t = t.strip().lower()
        if t == target:
            return None  # it *is* a trusted payee
        t_local, t_handle = split_vpa(t)
        t_sk = skeleton(t_local)
        sim = 1.0 if sk == t_sk else JaroWinkler.similarity(sk, t_sk)
        if sim >= LOOKALIKE_JW and (best is None or sim > best[1]):
            best = (t, sim)
    return best


def names_match(expected: str | None, registered: str | None) -> str:
    """RBI-style beneficiary name look-up result: match, mismatch or unavailable."""
    if not expected or not registered:
        return "unavailable"
    a, b = skeleton(expected).replace(" ", ""), skeleton(registered).replace(" ", "")
    if a in b or b in a or JaroWinkler.similarity(a, b) >= 0.9:
        return "match"
    return "mismatch"


def hash_id(value: str) -> str:
    """Salted hash for payee and account identifiers (privacy, F2)."""
    return hashlib.sha256((config.SALT + value.strip().lower()).encode()).hexdigest()


def principal_ref(account_no: str) -> str:
    return f"acct:sha256:{hash_id(account_no)}"
