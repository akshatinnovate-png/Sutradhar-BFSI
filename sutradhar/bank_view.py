"""Figures for the internet-banking overview, computed from the customer's ledger.

Payments come from the bank's own transaction table. Salary, deposits, investments and savings
goals are not part of the payments ledger, so each fictional customer has a small profile here.
"""
from __future__ import annotations

import time
from datetime import datetime, timedelta

from . import config
from .mandates import MCC_LABELS

# Fictional customers' non-payment holdings (ExampleBank is a fictional bank).
PROFILES = {
    "asha": {
        "salary": 142000, "salary_day": 1, "fixed_deposits": 350000, "mutual_funds": 218400, "mf_change": 0.112,
        "goals": [("Emergency fund", "shield", 180000, 300000), ("Trip to Kerala", "palm", 42000, 90000),
                  ("New laptop", "laptop", 38000, 120000), ("Home down payment", "home", 520000, 1500000)],
    },
    "rahul": {
        "salary": 98000, "salary_day": 1, "fixed_deposits": 120000, "mutual_funds": 64000, "mf_change": 0.074,
        "goals": [("Emergency fund", "shield", 60000, 200000), ("Bike", "bike", 22000, 140000),
                  ("Trip to Ladakh", "mountain", 15000, 75000)],
    },
}
DEFAULT_PROFILE = {"salary": 75000, "salary_day": 1, "fixed_deposits": 0, "mutual_funds": 0, "mf_change": 0.0, "goals": []}
RECURRING = {"sharmarent@examplebank": 1, "cityelectric@examplebank": 5, "metrofibre@examplebank": 7}
CATEGORY_COLOURS = ["#8b5cf6", "#cdbdf6", "#4c9a7a", "#a9d3cc", "#f2b679", "#e7e7ee"]


def profile(user: dict) -> dict:
    return PROFILES.get(user["username"], DEFAULT_PROFILE)


def _day0(ts: float) -> datetime:
    return datetime.fromtimestamp(ts, tz=config.IST).replace(hour=0, minute=0, second=0, microsecond=0)


def overview(store, user: dict, now: float | None = None) -> dict:
    now = now or time.time()
    prof = profile(user)
    txns = store.txns_for(user["id"], 5000)
    paid = [t for t in txns if t["status"] == "completed"]
    today = _day0(now)
    month0 = today.replace(day=1)
    prev0 = (month0 - timedelta(days=1)).replace(day=1)

    # Spending against a daily budget: what is left of salary after rent and bills, spread over the month.
    fixed = sum(_avg(paid, v) for v in RECURRING)
    budget = max(1.0, (prof["salary"] - fixed) * 0.55 / 30)
    days = []
    for i in range(89, -1, -1):
        d0 = today - timedelta(days=i)
        lo, hi = d0.timestamp(), (d0 + timedelta(days=1)).timestamp()
        spent = sum(t["amount"] for t in paid if lo <= t["created_at"] < hi and t["vpa"] not in RECURRING)
        days.append({"label": f"{d0.day} {d0:%b}", "spent": round(spent), "net": round(budget - spent)})
    month_spend = _spend(paid, month0.timestamp(), now)
    prev_same = _spend(paid, prev0.timestamp(), prev0.timestamp() + (now - month0.timestamp()))
    under = sum(x["net"] for x in days[-today.day:])

    cats: dict[str, float] = {}
    for t in paid:
        if t["created_at"] >= month0.timestamp():
            cats[MCC_LABELS.get(t["mcc"], "Other")] = cats.get(MCC_LABELS.get(t["mcc"], "Other"), 0) + t["amount"]
    total = sum(cats.values()) or 1
    breakdown = [{"name": k, "amount": v, "share": v / total, "colour": CATEGORY_COLOURS[i % len(CATEGORY_COLOURS)]}
                 for i, (k, v) in enumerate(sorted(cats.items(), key=lambda kv: -kv[1])[:5])]

    agent_month = sum(t["amount"] for t in paid if t["channel"] == "agent" and t["created_at"] >= month0.timestamp())
    upcoming = []
    for vpa, dom in RECURRING.items():
        nxt = today.replace(day=dom) if today.day < dom else (month0 + timedelta(days=32)).replace(day=dom)
        amt = _avg(paid, vpa)
        if amt:
            upcoming.append({"vpa": vpa, "day": f"{nxt.day} {nxt:%b}", "amount": amt})

    checks = [t for t in txns if t.get("decision_id") and t["created_at"] >= month0.timestamp()]
    stopped = [t for t in checks if t["status"] in ("blocked", "held", "declined", "rejected")]
    return {
        "days": days, "budget": round(budget), "under_budget": under,
        "under_pct": under / (budget * today.day) if today.day else 0,
        "month_spend": month_spend, "spend_change": (month_spend - prev_same) / prev_same if prev_same else None,
        "breakdown": breakdown, "breakdown_total": sum(cats.values()),
        "salary": prof["salary"], "fixed_deposits": prof["fixed_deposits"], "mutual_funds": prof["mutual_funds"],
        "mf_change": prof["mf_change"], "net_worth": user["balance"] + prof["fixed_deposits"] + prof["mutual_funds"],
        "goals": [{"name": n, "icon": ic, "saved": s, "target": tg, "share": s / tg} for n, ic, s, tg in prof["goals"]],
        "agent_month": agent_month, "upcoming": sorted(upcoming, key=lambda u: u["amount"], reverse=True),
        "upcoming_total": sum(u["amount"] for u in upcoming),
        "checks_month": len(checks), "stopped_month": len(stopped),
        "stopped_amount": sum(t["amount"] for t in stopped),
    }


def _spend(paid: list[dict], lo: float, hi: float) -> float:
    return sum(t["amount"] for t in paid if lo <= t["created_at"] < hi)


def _avg(paid: list[dict], vpa: str) -> float:
    xs = [t["amount"] for t in paid if t["vpa"] == vpa][:3]
    return round(sum(xs) / len(xs)) if xs else 0.0


def insight(ov: dict, mandates: list[dict], approvals: int) -> str:
    """One sentence for the Sutradhar insight card, most urgent first."""
    if approvals:
        return (f"{approvals} payment{'s' if approvals > 1 else ''} by an AI agent "
                f"need{'' if approvals > 1 else 's'} your confirmation before any money moves.")
    if ov["stopped_month"]:
        return (f"Sutradhar stopped {ov['stopped_month']} payment{'s' if ov['stopped_month'] > 1 else ''} this month, "
                f"keeping ₹{ov['stopped_amount']:,.0f} in your account. Open the checks to see why.")
    active = [m for m in mandates if m["status"] == "active"]
    if active:
        m = max(active, key=lambda m: m["spent"] / (m["payload"]["max_rolling_inr"]["amount"] or 1))
        share = m["spent"] / (m["payload"]["max_rolling_inr"]["amount"] or 1)
        name = m["agent"]["name"] if m["agent"] else "Your agent"
        return f"{name} has used {share:.0%} of the limit you signed for it. Every payment it makes is checked first."
    return "Every payment you or an AI agent makes is checked by Sutradhar before ExampleBank moves any money."
