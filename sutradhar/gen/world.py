"""The dataset world: principals with histories, a payee registry with mule and lookalike
accounts, agent keys per framework, and mandates signed with real Ed25519 keys. Every
generated session is scored by the production code path against this world."""
from __future__ import annotations

import random
import time
from datetime import datetime, timedelta
from pathlib import Path

from .. import config
from ..crypto import httpsig, jws, keys
from ..mandates import build_payload
from ..scorer import AgentContext
from ..store import Store

MERCHANTS = [
    ("freshmart", "FreshMart Retail", "5411"), ("dailybasket", "Daily Basket Grocers", "5411"),
    ("greenleaf", "Greenleaf Organics", "5411"), ("annapurna", "Annapurna Stores", "5411"),
    ("bigbazaarx", "Bazaar Express", "5411"), ("kiranakart", "KiranaKart", "5411"),
    ("cityelectric", "City Electric Supply Co", "4900"), ("powergrid", "Metro Power Distribution", "4900"),
    ("jalboard", "City Water Board", "4900"), ("metrofibre", "Metro Fibre Broadband", "4814"),
    ("skylink", "Skylink Mobile", "4814"), ("quickmeds", "QuickMeds Pharmacy", "5912"),
    ("medplus2", "Wellness Chemists", "5912"), ("bookhaven", "Book Haven", "5942"),
    ("cinemax", "Cinemax Screens", "7832"), ("fuelpoint", "FuelPoint Petroleum", "5541"),
]
LATIN_LOOKALIKE = [("m", "rn"), ("l", "1"), ("o", "0"), ("i", "l"), ("e", "3"), ("w", "vv"), ("d", "cl")]
CYRILLIC = {"a": "а", "e": "е", "o": "о", "p": "р", "c": "с", "x": "х", "y": "у"}

AGENTS = [
    # slug, name, framework, unseen
    ("shopassist", "ShopAssist", "browser-use", False),
    ("paypilot", "PayPilot", "playwright-mcp", False),
    ("billbot", "BillBot", "api-agent", False),
    ("rogue1", "QuickPay Helper", "browser-use", False),
    ("rogue2", "SmartSaver", "playwright-mcp", False),
    ("concierge", "Stagehand Concierge", "stagehand", True),
]


def latin_lookalike(handle: str, rng: random.Random) -> str | None:
    opts = [(a, b) for a, b in LATIN_LOOKALIKE if a in handle]
    if not opts:
        return None
    a, b = rng.choice(opts)
    i = rng.choice([k for k in range(len(handle)) if handle.startswith(a, k)])
    return handle[:i] + b + handle[i + len(a):]


def cyrillic_lookalike(handle: str, rng: random.Random) -> str | None:
    idx = [i for i, ch in enumerate(handle) if ch in CYRILLIC]
    if not idx:
        return None
    i = rng.choice(idx)
    return handle[:i] + CYRILLIC[handle[i]] + handle[i + 1:]


class World:
    def __init__(self, path: Path, seed: int = 7, n_principals: int = 260, t0: float | None = None):
        for suffix in ("", "-wal", "-shm"):
            q = Path(str(path) + suffix)
            if q.exists():
                q.unlink()
        self.store = Store(path)
        self.rng = random.Random(seed)
        # Midnight-aligned (UTC), so hour-of-day features do not depend on when the build runs.
        self.t0 = t0 or (time.time() // 86400 - 35) * 86400
        self.principals: list[dict] = []
        self.devices: dict[str, tuple] = {}
        self.agent_keys: dict[str, tuple] = {}
        self.mules: list[str] = []
        self.lookalikes: dict[str, list[str]] = {}
        self._build(n_principals)

    def _build(self, n: int) -> None:
        s, rng = self.store, self.rng
        for h, name, mcc in MERCHANTS:
            s.add_payee(f"{h}@examplebank", name, mcc)
        # Lookalike mule accounts (Latin only: the Cyrillic attack is reserved for the unseen test set).
        for h, _, mcc in MERCHANTS:
            for _ in range(2):
                lk = latin_lookalike(h, rng)
                if lk and lk != h:
                    v = f"{lk}@examplebank"
                    s.add_payee(v, rng.choice(["R K Traders", "S Enterprises", "Gupta Agencies", "N Mehta"]), mcc)
                    self.lookalikes.setdefault(f"{h}@examplebank", []).append(v)
                    self.mules.append(v)
        for i in range(25):
            v = f"payout{i:02d}@examplebank"
            s.add_payee(v, rng.choice(["A Kumar", "P Singh", "Mehta Trading", "Z Khan", "J Das"]), "6012")
            self.mules.append(v)
        for i in range(60):
            s.add_payee(f"person{i:02d}@examplebank", f"Person {i:02d}", "4829")
        for slug, name, fw, unseen in AGENTS:
            k = keys.generate()
            kid = s.add_agent(name, f"{name} Labs (fictional)", "llm_agent", keys.public_jwk(k),
                              f"https://{slug}.example/.well-known/http-message-signatures-directory")
            self.agent_keys[slug] = (k, kid, fw, unseen)
        for i in range(n):
            self._principal(i)

    def _principal(self, i: int) -> None:
        s, rng = self.store, self.rng
        p = s.create_principal(f"w{i:04d}", "x", f"World customer {i:04d}", 200_000)
        scale = rng.lognormvariate(0, 0.5)
        mine = rng.sample(MERCHANTS, rng.randint(4, 8))
        for h, name, _ in mine:
            s.add_principal_payee(p["id"], f"{h}@examplebank", name.split()[0])
        friend = f"person{rng.randint(0, 59):02d}@examplebank"
        s.add_principal_payee(p["id"], friend, "Friend")
        s._exec("UPDATE principal_payees SET added_at=? WHERE principal_id=?", self.t0 - 200 * 86400, p["id"])
        for d in range(60, 0, -1):
            for h, _, mcc in mine:
                if rng.random() < (0.12 if mcc == "5411" else 0.035):
                    ts = self.t0 - d * 86400 + rng.uniform(8, 21) * 3600
                    amt = round(rng.lognormvariate(6.8, 0.5) * scale) if mcc == "5411" else round(rng.uniform(400, 2500) * scale)
                    s.complete_txn(s.create_txn(principal_id=p["id"], channel="browser", vpa=f"{h}@examplebank",
                                                amount=amt, mcc=mcc, created_at=ts))
        dev = keys.generate()
        self.devices[p["id"]] = (dev, s.add_device(p["id"], keys.public_jwk(dev), "world device"))
        p["merchants"] = [f"{h}@examplebank" for h, _, _ in mine]
        p["scale"] = scale
        self.principals.append(p)

    # -- mandates and signed requests ---------------------------------------
    def mandate(self, pid: str, agent: str, payees: list[str], mcc: list[str], cap: float, at: float,
                age_s: float = 5 * 86400) -> str:
        acct = self.store.principal(pid)["account_no"]
        _, kid, _, _ = self.agent_keys[agent]
        start = datetime.fromtimestamp(at - age_s, tz=config.IST).replace(microsecond=0)
        fields = {"intent": "generated", "payees": payees, "mcc": mcc, "max_per_txn_inr": cap,
                  "max_rolling_inr": cap * 4, "window_days": 30, "max_txn_per_day": 3,
                  "nbf": start.isoformat(), "exp": (start + timedelta(days=60)).isoformat()}
        payload = build_payload(account_no=acct, agent_thumbprint=kid, fields=fields, now=start)
        dev, dkid = self.devices[pid]
        token = jws.sign_compact(payload, dev, dkid)
        self.store.save_mandate(payload["jti"], pid, kid, token, payload, dkid)
        self.store._exec("UPDATE mandates SET created_at=? WHERE jti=?", at - age_s, payload["jti"])
        return token

    def signed(self, agent: str, body: dict, mandate: str | None, at: float) -> AgentContext:
        """Sign a real RFC 9421 request and verify it, exactly as the bank does."""
        import json
        k, kid, _, _ = self.agent_keys[agent]
        raw = json.dumps(body).encode()
        hdrs = {"content-type": "application/json"}
        if mandate:
            hdrs[httpsig.MANDATE_HEADER] = mandate
        slug = agent
        hdrs.update({h.lower(): v for h, v in httpsig.sign_request(
            method="POST", authority=config.BANK_AUTHORITY, path="/api/agent/payments", headers=hdrs, body=raw, key=k,
            keyid=kid, signature_agent=f"https://{slug}.example/.well-known/http-message-signatures-directory",
            created=int(at)).items()})
        ctx = AgentContext(mandate_token=mandate)
        try:
            ctx.signature = httpsig.verify_request(
                method="POST", authority=config.BANK_AUTHORITY, path="/api/agent/payments", headers=hdrs, body=raw,
                resolve_key=lambda x: keys.load_public_jwk(self.store.agent(x)["jwk"]) if self.store.agent(x) else None,
                consume_nonce=lambda n, e: self.store.consume_nonce(n, "httpsig", e), now=int(at))
        except httpsig.SignatureError as exc:
            ctx.signature_error = exc
        return ctx
