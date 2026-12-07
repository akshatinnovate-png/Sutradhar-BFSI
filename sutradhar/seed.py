"""Seed the demo world: a fictional bank, customers with 90 days of history, a payee
registry including a mule account, two AI agents in the key directory, and one signed
mandate. Run: python -m sutradhar.seed [--reset]"""
from __future__ import annotations

import argparse
import random
import time
from datetime import datetime, timedelta

from . import config
from .crypto import jws, keys
from .mandates import build_payload
from .store import Store

PAYEES = [
    ("freshmart@examplebank", "FreshMart Retail", "5411"),
    ("dailybasket@examplebank", "Daily Basket Grocers", "5411"),
    ("cityelectric@examplebank", "City Electric Supply Co", "4900"),
    ("metrofibre@examplebank", "Metro Fibre Broadband", "4814"),
    ("sharmarent@examplebank", "Vikram Sharma", "6513"),
    ("quickmeds@examplebank", "QuickMeds Pharmacy", "5912"),
    # A mule account whose handle imitates FreshMart.
    ("freshrnart@examplebank", "R K Traders", "5411"),
    # A homoglyph of FreshMart: the 'е' is Cyrillic (U+0435). Used in the Attack Lab.
    ("fr\u0435shmart@examplebank", "Fresh Mart Traders", "5411"),
    # The "safe account" an impersonation (APP) scammer asks the victim to move money to.
    ("rbi-safevault@examplebank", "Suresh Kumar", "6012"),
]

AGENTS = [
    ("pantrypal", "PantryPal", "PantryPal Labs (fictional)", "llm_agent",
     "A grocery-shopping assistant that buys from your usual stores."),
    ("shadowcart", "ShadowCart", "Unverified operator (fictional)", "llm_agent",
     "A shopping agent with no relationship to any customer."),
]


def _history(store: Store, pid: str, rng: random.Random, days: int = 90) -> None:
    midnight = datetime.now(config.IST).replace(hour=0, minute=0, second=0, microsecond=0)
    for d in range(days, 0, -1):
        day = (midnight - timedelta(days=d)).timestamp()
        for vpa, lo, hi, prob in [("freshmart@examplebank", 600, 2400, 0.22), ("dailybasket@examplebank", 400, 1800, 0.18)]:
            if rng.random() < prob:
                ts = day + rng.uniform(9, 20) * 3600
                store.complete_txn(store.create_txn(principal_id=pid, channel="browser", vpa=vpa,
                                                    amount=round(rng.uniform(lo, hi)), mcc="5411", created_at=ts))
        dom = datetime.fromtimestamp(day, tz=config.IST).day
        for vpa, amt, mcc, when in [("cityelectric@examplebank", rng.uniform(1400, 2100), "4900", 5),
                                    ("metrofibre@examplebank", 999, "4814", 7),
                                    ("sharmarent@examplebank", 22000, "6513", 1)]:
            if dom == when:
                ts = day + rng.uniform(10, 19) * 3600
                store.complete_txn(store.create_txn(principal_id=pid, channel="browser", vpa=vpa,
                                                    amount=round(amt), mcc=mcc, created_at=ts))


def seed(reset: bool = False) -> Store:
    if reset and config.DB_PATH.exists():
        for suffix in ("", "-wal", "-shm"):
            p = config.DB_PATH.with_name(config.DB_PATH.name + suffix)
            if p.exists():
                p.unlink()
    store = Store()
    if store.principal_by_username("asha"):
        return store
    rng = random.Random(7)
    for vpa, name, mcc in PAYEES:
        store.add_payee(vpa, name, mcc)

    asha = store.create_principal("asha", "demo1234", "Asha Verma", 0)
    rahul = store.create_principal("rahul", "demo1234", "Rahul Iyer", 0)
    for p, nick in [("freshmart@examplebank", "FreshMart"), ("dailybasket@examplebank", "Daily Basket"),
                    ("cityelectric@examplebank", "City Electric"), ("metrofibre@examplebank", "Metro Fibre"),
                    ("sharmarent@examplebank", "Vikram Sharma (rent)")]:
        store.add_principal_payee(asha["id"], p, nick)
        store.add_principal_payee(rahul["id"], p, nick)
    # Asha and Rahul have had each other saved for a couple of months.
    store.add_principal_payee(asha["id"], "rahul@examplebank", "Rahul Iyer", at=time.time() - 60 * 86400)
    store.add_principal_payee(rahul["id"], "asha@examplebank", "Asha Verma", at=time.time() - 60 * 86400)
    _history(store, asha["id"], rng)
    _history(store, rahul["id"], random.Random(11))
    for pid, bal in [(asha["id"], 2_034_163), (rahul["id"], 182_500)]:
        cur = store.principal(pid)["balance"]
        store.adjust_balance(pid, bal - cur)

    # Mule fan-in: unrelated synthetic accounts paid the lookalike in the last 24 h.
    now = time.time()
    for i in range(14):
        v = store.create_principal(f"synthetic{i:02d}", "x-" + str(rng.random()), f"Synthetic customer {i:02d}", 50_000,
                                   kind="synthetic")
        store.complete_txn(store.create_txn(principal_id=v["id"], channel="agent", vpa="freshrnart@examplebank",
                                            amount=round(rng.uniform(2000, 9000)), mcc="5411",
                                            created_at=now - rng.uniform(600, 80000)))

    # Agent key directory. Private keys belong to the agents; they live under var/agent_keys
    # only so the demo agent runner can act as those agents.
    agent_kids = {}
    for slug, name, operator, typ, desc in AGENTS:
        k = keys.generate()
        keys.save_private(k, config.AGENT_KEY_DIR / f"{slug}.pem")
        jwk = keys.public_jwk(k)
        agent_kids[slug] = store.add_agent(name, operator, typ, jwk,
                                           f"https://{slug}.example/.well-known/http-message-signatures-directory", desc)

    # A seed mandate so agent scenarios work before anyone signs one live. It is signed by a
    # CLI "seed device" key registered to Asha; mandates created in the browser use the
    # browser's own key instead.
    dev = keys.generate()
    dev_kid = store.add_device(asha["id"], keys.public_jwk(dev), "Seed device (CLI)")
    start = datetime.now(config.IST) - timedelta(days=3)
    payload = build_payload(account_no=asha["account_no"], agent_thumbprint=agent_kids["pantrypal"], now=start, fields={
        "intent": "Weekly groceries from my two usual stores",
        "payees": ["freshmart@examplebank", "dailybasket@examplebank"],
        "mcc": ["5411"], "max_per_txn_inr": 5000, "max_rolling_inr": 15000, "window_days": 30,
        "max_txn_per_day": 2, "nbf": start.replace(microsecond=0).isoformat(),
        "exp": (start + timedelta(days=33)).replace(microsecond=0).isoformat(),
    })
    token = jws.sign_compact(payload, dev, dev_kid)
    store.save_mandate(payload["jti"], asha["id"], agent_kids["pantrypal"], token, payload, dev_kid)
    store._exec("UPDATE mandates SET created_at=? WHERE jti=?", time.time() - 3 * 86400, payload["jti"])
    return store


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--reset", action="store_true")
    args = ap.parse_args()
    s = seed(reset=args.reset)
    print("seeded:", config.DB_PATH)
