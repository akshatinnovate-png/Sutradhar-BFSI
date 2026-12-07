"""Central configuration. Every constant the decision depends on lives here."""
from __future__ import annotations

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VAR_DIR = Path(os.environ.get("SUTRADHAR_VAR", ROOT / "var"))
DB_PATH = VAR_DIR / "sutradhar.db"
AGENT_KEY_DIR = VAR_DIR / "agent_keys"

# Salt for hashing account numbers and payee identifiers (privacy, F2).
SALT = os.environ.get("SUTRADHAR_SALT", "dev-only-salt-change-me")
SESSION_SECRET = os.environ.get("SUTRADHAR_SESSION_SECRET", "dev-only-session-secret")

# Host the bank presents itself as; RFC 9421 @authority is checked against the Host header.
BANK_AUTHORITY = os.environ.get("SUTRADHAR_BANK_AUTHORITY", "bank.local")

# Perfios default cost matrix from the brief: action -> (cost on a genuine session L_a,
# share f_a of the amount lost on a fraudulent one).
COST_MATRIX: dict[str, tuple[float, float]] = {
    "allow": (0.0, 1.0),
    "step_up": (20.0, 0.3),
    "hold": (150.0, 0.1),
    "block": (500.0, 0.0),
}
ACTIONS = ["allow", "step_up", "hold", "block"]  # ordered by severity

# Stated deployment fraud rate used as the prior for the interim scorer.
BASE_FRAUD_RATE = 0.002

# A transfer at or above this to a payee with no history steps up unless a mandate covers it
# (stated assumption from the risk table: p below 0.03% cannot be verified on 1,600 sessions).
HIGH_VALUE_INR = 10_000

# RFC 9421 signature window limits.
SIG_MAX_TTL_S = 300
SIG_CLOCK_SKEW_S = 30

# Payee fan-in: distinct principals paying a payee within 24 h above this is a mule signal (P3).
FAN_IN_THRESHOLD = 5

# Mandate age below this at first high-value use is an APP-coercion signal (P5).
FRESH_MANDATE_S = 3600

# The bank operates in India Standard Time; profiles (hour-of-day) and mandate times use it.
from datetime import timedelta, timezone  # noqa: E402

IST = timezone(timedelta(hours=5, minutes=30), "IST")
