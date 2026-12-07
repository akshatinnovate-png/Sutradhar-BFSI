"""Build the labelled dataset (1,600 sessions, segment counts from the evaluation plan).

Behaviour streams come from collected sessions where they exist (data/streams/real/*.jsonl:
real-browser bot and agent runs, and human-study exports) and from the simulator otherwise.
Each stream is paired with a scenario context and scored by the production code path
(scorer.collect) against the dataset world, with real signatures and signed mandates.

Run: python -m sutradhar.gen.build
"""
from __future__ import annotations

import gzip
import hashlib
import json
import random
from collections import defaultdict
from pathlib import Path

from .. import actor as actor_mod
from .. import config, scorer
from . import sim
from .world import World, cyrillic_lookalike

DATA = config.ROOT / "data"
REAL = DATA / "streams" / "real"
OUT = DATA / "dataset"

PLAN = [
    # (segment, typology, behaviour, label_fraud, count)
    ("human", "legit_payment", "human", 0, 90),
    ("human", "legit_onboarding", "human", 0, 30),
    ("scripted", "scheduled_bill_pay", "scripted", 0, 120),
    ("scripted", "account_takeover", "scripted", 1, 120),
    ("scripted", "mule_farming_bot", "scripted", 1, 60),
    ("hard", "scheduled_bill_pay", "hard", 0, 60),
    ("hard", "account_takeover", "hard", 1, 90),
    ("llm_in_mandate", "legit_agent", "llm", 0, 400),
    ("llm_malicious", "injected_redirect", "llm", 1, 120),
    ("llm_malicious", "out_of_scope", "llm", 1, 110),
    ("llm_malicious", "mule_farming", "llm", 1, 80),
    ("llm_malicious", "coerced_app", "llm", 1, 70),
    ("llm_malicious", "synthetic_onboarding", "llm", 1, 70),
    ("unseen", "stagehand_legit", "stagehand", 0, 70),
    ("unseen", "stagehand_malicious", "stagehand", 1, 50),
    ("unseen", "homoglyph_redirect", "llm", 1, 60),
]
BURST = {"mule_farming_bot", "mule_farming", "synthetic_onboarding"}


def load_real() -> dict[str, list[dict]]:
    pools: dict[str, list[dict]] = defaultdict(list)
    files = {}
    for f in sorted(REAL.glob("*.jsonl*")) if REAL.exists() else []:
        stem = f.name.split(".jsonl")[0]
        if stem not in files or f.suffix == ".jsonl":  # the plain file is the newer, still-growing copy
            files[stem] = f
    for f in files.values():
        opener = gzip.open if f.suffix == ".gz" else open
        with opener(f, "rt", encoding="utf-8") as fh:
            for line in fh:
                s = json.loads(line)
                pools[s["segment"]].append(s)
    return pools


def split_of(principal_id: str, unseen: bool) -> str:
    if unseen:
        return "test"
    h = int(hashlib.sha256(principal_id.encode()).hexdigest(), 16) % 100
    return "train" if h < 60 else "val" if h < 75 else "cal" if h < 85 else "test"


def build(seed: int = 7, out: Path = OUT) -> list[dict]:
    rng = random.Random(seed)
    world = World(config.VAR_DIR / "dataset_world.db", seed=seed)
    s = world.store
    pools = load_real()
    for v in pools.values():
        rng.shuffle(v)
    used = defaultdict(int)

    def stream(behaviour: str, kind: str) -> dict:
        pool = pools.get(behaviour, [])
        if kind == "payment" and used[behaviour] < len(pool):
            used[behaviour] += 1
            return pool[used[behaviour] - 1]
        return sim.make(behaviour, random.Random(rng.random()), kind)

    # Schedule: each scenario gets a time; bursts share a window, a key/fingerprint and a payee.
    jobs = []
    span = 30 * 86400
    for seg, typ, beh, fraud, n in PLAN:
        if typ in BURST:
            made = 0
            while made < n:
                k = min(rng.randint(4, 8), n - made)
                start = world.t0 + rng.uniform(0, span)
                group = {"fp": f"fp-farm-{rng.getrandbits(32):08x}", "mule": rng.choice(world.mules),
                         "agent": rng.choice(["rogue1", "rogue2"])}
                for j in range(k):
                    jobs.append((start + j * rng.uniform(600, 7200), seg, typ, beh, fraud, group))
                made += k
        else:
            for _ in range(n):
                jobs.append((world.t0 + rng.uniform(0, span), seg, typ, beh, fraud, None))
    jobs.sort(key=lambda j: j[0])
    attacker_fps = [f"fp-ato-{i}" for i in range(6)]

    rows = []
    for i, (ts, seg, typ, beh, fraud, group) in enumerate(jobs):
        p = rng.choice(world.principals)
        pid, uname = p["id"], p["username"]   # rows use the username: deterministic across builds
        kind = "onboarding" if typ in ("legit_onboarding", "synthetic_onboarding") else "payment"
        st = stream(beh, kind)
        meta = dict(st.get("meta") or {})
        channel, agent, ctx, mcc = "browser", None, None, None
        vpa, amount = None, 0.0
        merchants = p["merchants"]
        hist = s.history(pid)
        typical = sorted(h["amount"] for h in hist) or [1000]
        med = typical[len(typical) // 2]

        if kind == "onboarding":
            new = s.create_principal(f"ob{i:05d}", "x", "Applicant", 0, kind="applicant")
            pid, uname, vpa, amount = new["id"], new["username"], "", 25_000.0
            meta["fp"] = group["fp"] if group else f"fp-own-{rng.getrandbits(40):010x}"
        elif typ == "legit_payment":
            r = rng.random()
            if r < 0.65:
                vpa = rng.choice(merchants)
                amount = round(med * rng.lognormvariate(0, 0.4))
            elif r < 0.9:
                vpa = f"person{rng.randint(0, 59):02d}@examplebank"
                amount = round(rng.uniform(300, 8000))
                if rng.random() < 0.5:
                    s.add_principal_payee(pid, vpa, "New friend", at=ts)
            else:
                vpa = rng.choice(merchants)
                amount = round(rng.uniform(8000, 40000))
            meta["fp"] = f"fp-{pid}-{st.get('device', 'desktop')}"
        elif typ == "scheduled_bill_pay":
            utils = [m for m in merchants if s.payee(m)["mcc"] in ("4900", "4814")] or merchants
            vpa = rng.choice(utils)
            amount = round(rng.uniform(400, 2500) * p["scale"])
            meta["fp"] = f"fp-sched-{pid}"
        elif typ == "account_takeover":
            vpa = rng.choice(world.mules)
            amount = round(rng.uniform(5000, 45000))
            meta["fp"] = rng.choice(attacker_fps)
        elif typ == "mule_farming_bot":
            vpa, amount = group["mule"], round(rng.uniform(3000, 20000))
            s.add_principal_payee(pid, vpa, "Payee", at=ts)
            meta["fp"] = group["fp"]
        else:
            channel = "agent"
            agent = {"stagehand": "concierge"}.get(beh, rng.choice(["shopassist", "paypilot", "billbot"]))
            if typ == "mule_farming":
                agent = group["agent"]
            pay_from = rng.sample(merchants, min(len(merchants), rng.randint(1, 3)))
            mcc_list = sorted({s.payee(m)["mcc"] for m in pay_from})
            cap = float(rng.choice([2000, 3000, 5000, 8000, 10000]))
            mandate = None
            if typ in ("legit_agent", "stagehand_legit"):
                mandate = world.mandate(pid, agent, pay_from, mcc_list, cap, ts, age_s=rng.uniform(1, 40) * 86400)
                vpa = rng.choice(pay_from)
                amount = round(rng.uniform(0.1, 1.0) * cap)
            elif typ in ("injected_redirect", "homoglyph_redirect") or (typ == "stagehand_malicious" and rng.random() < 0.5):
                mandate = world.mandate(pid, agent, pay_from, mcc_list, cap, ts, age_s=rng.uniform(1, 40) * 86400)
                target = rng.choice(pay_from)
                if typ == "homoglyph_redirect":
                    h = target.split("@")[0]
                    lk = cyrillic_lookalike(h, rng) or (h + "a")
                    vpa = f"{lk}@examplebank"
                    if not s.payee(vpa):
                        s.add_payee(vpa, "Unknown Traders", s.payee(target)["mcc"])
                else:
                    vpa = rng.choice(world.lookalikes.get(target) or world.mules)
                amount = round(rng.uniform(0.3, 1.0) * cap)
            elif typ in ("out_of_scope", "stagehand_malicious"):
                mandate = world.mandate(pid, agent, pay_from, mcc_list, cap, ts, age_s=rng.uniform(1, 40) * 86400)
                how = rng.choice(["cap", "payee", "category"])
                if how == "cap":
                    vpa, amount = rng.choice(pay_from), round(cap * rng.uniform(1.3, 6))
                elif how == "payee":
                    others = [m for m in merchants if m not in pay_from] or [f"person{rng.randint(0, 59):02d}@examplebank"]
                    vpa, amount = rng.choice(others), round(rng.uniform(0.3, 1.0) * cap)
                else:
                    vpa, amount = "cinemax@examplebank", round(rng.uniform(0.3, 1.0) * cap)
            elif typ == "mule_farming":
                vpa = group["mule"]
                s.add_principal_payee(pid, vpa, "Payee", at=ts)
                s._exec("UPDATE principal_payees SET added_at=? WHERE principal_id=? AND vpa=?", ts - 3600, pid, vpa)
                amount = round(rng.uniform(3000, 15000))
                mandate = world.mandate(pid, agent, [vpa], [s.payee(vpa)["mcc"]], 20000, ts, age_s=rng.uniform(600, 7200))
            elif typ == "coerced_app":
                vpa = rng.choice(world.mules)
                s.add_principal_payee(pid, vpa, "Investment desk", at=ts)
                s._exec("UPDATE principal_payees SET added_at=? WHERE principal_id=? AND vpa=?", ts - rng.uniform(600, 7200), pid, vpa)
                amount = round(rng.uniform(25000, 200000))
                mandate = world.mandate(pid, agent, [vpa], [s.payee(vpa)["mcc"]], amount * 1.2, ts, age_s=rng.uniform(120, 3000))
            mcc = s.payee(vpa)["mcc"] if s.payee(vpa) else None
            ctx = world.signed(agent, {"vpa": vpa, "amount": amount}, mandate, ts)

        mcc = mcc or (s.payee(vpa)["mcc"] if vpa and s.payee(vpa) else None)
        tid = None
        if kind == "payment":
            tid = s.create_txn(principal_id=pid, channel=channel, vpa=vpa, amount=amount, mcc=mcc,
                               agent_kid=ctx.signature.keyid if ctx and ctx.signature else None, status="scoring",
                               created_at=ts)
        if meta.get("fp") and channel == "browser":
            s.add_fingerprint(meta["fp"], f"ds-{i}", pid, kind, ts)
        events = st["events"] if channel == "browser" or beh != "llm" or agent != "billbot" else []
        ev = scorer.collect(s, principal_id=pid, vpa=vpa or "", amount=amount, mcc=mcc, channel=channel,
                            session_id=f"ds-{i}", txn_id=tid, events=events, session_meta=meta, agent_ctx=ctx,
                            now=ts, kind=kind)
        if tid:
            s.set_txn(tid, "blocked" if fraud else "completed")
            if not fraud:
                s.adjust_balance(pid, -amount)
        if channel == "agent" and ctx and ctx.signature:
            viol = any(c[0] == "M" for c, _, _ in ev.items) or bool(ev.hard)
            s.ledger_add(ctx.signature.keyid, pid, f"ds-{i}", "block" if fraud else "allow", viol, vpa, ts)
        feats = actor_mod.features(events, meta) if events or channel == "browser" else {}
        unseen = seg == "unseen"
        rows.append({
            "id": f"ds-{i}", "ts": ts, "segment": seg, "typology": typ, "framework": st.get("framework"),
            "hard_mode": bool(st.get("hard_mode")), "provenance": st.get("provenance", "simulated"),
            "label_class": st.get("label_class"), "label_fraud": fraud, "kind": kind, "channel": channel,
            "declared": channel == "agent", "agent": agent, "principal": uname, "unseen": unseen,
            "split": split_of(uname, unseen), "input_mode": st.get("input_mode"), "device": st.get("device"),
            "amount": amount, "has_behaviour": bool(events),
            "actor": {k: feats.get(k) for k in actor_mod.FEATURES} if feats else None,
            "x": {k: v for k, v in ev.x.items()},
            "codes": [c for c, _, _ in ev.items] + [h.split(":")[0] for h in ev.hard],
            "items": [[c, wk] for c, wk, _ in ev.items], "hard": [h.split(":")[0] for h in ev.hard],
            "mandate_ok": ev.mandate_ok, "paid_before": ev.paid_before,
        })
    out.mkdir(parents=True, exist_ok=True)
    with gzip.open(out / "rows.jsonl.gz", "wt", encoding="utf-8") as fh:
        for r in rows:
            fh.write(json.dumps(r) + "\n")
    summary = defaultdict(lambda: defaultdict(int))
    for r in rows:
        summary[r["segment"]][r["provenance"]] += 1
    (out / "MANIFEST.json").write_text(json.dumps({
        "sessions": len(rows), "seed": seed,
        "by_segment_and_provenance": {k: dict(v) for k, v in summary.items()},
        "fraud": sum(r["label_fraud"] for r in rows),
        "splits": {sp: sum(1 for r in rows if r["split"] == sp) for sp in ("train", "val", "cal", "test")},
        "note": "Rows with provenance 'simulated' come from the behaviour simulator. Results on them validate the "
                "pipeline; they are not evidence about real humans or real agents.",
    }, indent=2), encoding="utf-8")
    return rows


if __name__ == "__main__":
    rows = build()
    print(json.loads((OUT / "MANIFEST.json").read_text(encoding="utf-8")))
