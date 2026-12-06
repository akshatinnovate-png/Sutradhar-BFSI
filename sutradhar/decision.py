"""Cost layer (F18): pick the action with the lowest expected rupee loss.

E[cost | a] = (1 - p) * L_a + p * f_a * A, under the Perfios default matrix in config.
"""
from __future__ import annotations

from . import config

VERB = {"allow": "allowing", "step_up": "stepping up", "hold": "holding", "block": "blocking"}


def expected_costs(p: float, amount: float) -> dict[str, float]:
    return {a: (1 - p) * L + p * f * amount for a, (L, f) in config.COST_MATRIX.items()}


def choose(p: float, amount: float) -> tuple[str, dict[str, float]]:
    costs = expected_costs(p, amount)
    best = min(config.ACTIONS, key=lambda a: (costs[a], config.ACTIONS.index(a)))
    return best, costs


def boundary(a: str, b: str, amount: float) -> float:
    """Probability at which consecutive actions a -> b swap: dL / (dL + df * A)."""
    (La, fa), (Lb, fb) = config.COST_MATRIX[a], config.COST_MATRIX[b]
    dL, df = Lb - La, fa - fb
    return dL / (dL + df * amount)


def thresholds(amount: float) -> dict[str, float]:
    acts = config.ACTIONS
    return {f"{acts[i]}->{acts[i + 1]}": boundary(acts[i], acts[i + 1], amount) for i in range(len(acts) - 1)}


def rupees(x: float) -> str:
    return f"₹{x:,.2f}" if x < 10 else f"₹{x:,.0f}"


def cost_reason(action: str, costs: dict[str, float], final: bool = True) -> str:
    """Explain the cost-optimal action. final=False when a safety floor then overrides it."""
    alt = "allow" if action != "allow" else "step_up"
    alt_text = "if allowed" if alt == "allow" else "to step up"
    verb = "minimises" if final else "alone would minimise"
    return f"C1: {VERB[action]} {verb} expected cost ({rupees(costs[action])}, against {rupees(costs[alt])} {alt_text})"


def severity(action: str) -> int:
    return config.ACTIONS.index(action)
