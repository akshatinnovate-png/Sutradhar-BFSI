"""Mandate runtime monitor (F8).

A verified mandate compiles once into a checker with counters. Each check is a pure
function of the mandate, the request and the mandate's spend history, so every violation
has a deterministic reason code that names its clause.
"""
from __future__ import annotations

from .payee import reveal

from dataclasses import dataclass, field
from datetime import datetime, timedelta

from .crypto.keys import strip_kid_ref

CLAUSES = {
    "M0": "valid mandate",
    "M1": "per-transaction cap",
    "M2": "payee allow-list",
    "M3": "rolling cap",
    "M4": "merchant category",
    "M5": "daily frequency",
    "M6": "validity window",
    "M7": "replay protection",
    "M8": "agent key binding",
}

REQUIRED_FIELDS = [
    "typ", "principal", "agent_kid", "max_per_txn_inr", "max_rolling_inr",
    "payees", "mcc", "max_txn_per_day", "nbf", "exp", "nonce",
]


@dataclass
class Violation:
    code: str
    message: str

    def text(self) -> str:
        return f"{self.code}: {self.message}"


@dataclass
class SpendRecord:
    at: datetime
    amount: float


def _parse_time(value: str) -> datetime:
    dt = datetime.fromisoformat(value)
    if dt.tzinfo is None:
        raise ValueError("mandate times must carry a UTC offset")
    return dt


def _inr(x: float) -> str:
    return f"₹{x:,.0f}"


@dataclass
class CompiledMandate:
    payload: dict
    agent_thumbprint: str
    payees: frozenset[str]
    mcc: frozenset[str]
    max_per_txn: float
    rolling_amount: float
    rolling_days: int
    max_per_day: int
    nbf: datetime
    exp: datetime
    passed: list[str] = field(default_factory=list)

    @classmethod
    def compile(cls, payload: dict) -> "CompiledMandate":
        missing = [f for f in REQUIRED_FIELDS if f not in payload]
        if missing:
            raise ValueError(f"mandate is missing {', '.join(missing)}")
        if payload["typ"] != "kya-intent-mandate":
            raise ValueError("mandate typ must be kya-intent-mandate")
        rolling = payload["max_rolling_inr"]
        payees = frozenset(
            (p.get("vpa") or f"{p.get('account')}@{p.get('ifsc')}").strip().lower()
            for p in payload["payees"]
        )
        return cls(
            payload=payload,
            agent_thumbprint=strip_kid_ref(str(payload["agent_kid"])),
            payees=payees,
            mcc=frozenset(str(m) for m in payload["mcc"]),
            max_per_txn=float(payload["max_per_txn_inr"]),
            rolling_amount=float(rolling["amount"]),
            rolling_days=int(rolling["window_days"]),
            max_per_day=int(payload["max_txn_per_day"]),
            nbf=_parse_time(payload["nbf"]),
            exp=_parse_time(payload["exp"]),
        )

    def check(
        self,
        *,
        agent_thumbprint: str,
        vpa: str,
        amount: float,
        mcc: str | None,
        now: datetime,
        history: list[SpendRecord],
    ) -> list[Violation]:
        """Return all violations (empty list = every clause passed)."""
        v: list[Violation] = []
        passed: list[str] = []

        def clause(code: str, ok: bool, message: str) -> None:
            (passed.append(code) if ok else v.append(Violation(code, message)))

        clause("M8", agent_thumbprint == self.agent_thumbprint,
               "the agent presenting this mandate is not the agent it was issued to")
        clause("M6", self.nbf <= now < self.exp,
               f"mandate is valid {self.nbf:%d %b %Y} to {self.exp:%d %b %Y}, not now")
        vpa_n = vpa.strip().lower()
        clause("M2", vpa_n in self.payees, f"payee {reveal(vpa_n)} is not in the mandate's payee list")
        clause("M1", amount <= self.max_per_txn,
               f"{_inr(amount)} exceeds the mandate's {_inr(self.max_per_txn)} per-transaction cap")
        window_start = now - timedelta(days=self.rolling_days)
        rolling = sum(r.amount for r in history if r.at >= window_start)
        clause("M3", rolling + amount <= self.rolling_amount,
               f"{_inr(rolling + amount)} in {self.rolling_days} days would exceed the "
               f"{_inr(self.rolling_amount)} rolling cap")
        clause("M4", mcc is not None and str(mcc) in self.mcc,
               f"merchant category {mcc or 'unknown'} is outside the mandate's {', '.join(sorted(self.mcc))}")
        day_start = now - timedelta(days=1)
        today = sum(1 for r in history if r.at >= day_start)
        clause("M5", today + 1 <= self.max_per_day,
               f"payment {today + 1} in 24 h exceeds the mandate's {self.max_per_day} per day")
        self.passed = passed
        return v
