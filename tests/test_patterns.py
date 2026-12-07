"""Pattern attacks (F9/F16), the kill switch, customer pause, the Attack Lab and the case file."""
import asyncio

from fastapi.testclient import TestClient

from sutradhar import web
from sutradhar.demo import agents


def _run(sc):
    logs = []

    async def log(s, lvl, txt):
        logs.append((lvl, txt))
    before = {d["decision_id"] for d in web.store.recent_decisions(1000)}
    asyncio.run(agents.run(sc, web.app, log))
    new = [d for d in web.store.recent_decisions(1000) if d["decision_id"] not in before]
    return list(reversed(new)), logs


def _codes(d):
    return {r.split(":")[0] for r in d["reason_codes"]}


def _client():
    return TestClient(web.app, base_url="http://bank.local")


def test_reset_then_mule_farm_quarantines_the_key():
    assert _client().post("/demo/api/reset").json()["ok"]
    ds, logs = _run("mule_farm")
    assert len(ds) == 5
    assert all(d["action"] != "allow" for d in ds[:4])               # valid mandates, still not allowed
    assert any("K1" in _codes(d) for d in ds[:4])                   # same key, one payee, many accounts
    assert "K4" in _codes(ds[4]) or ds[4]["action"] == "block"      # contained for a different customer
    status = {a["name"]: a["status"] for a in _client().get("/sutradhar/api/agents").json()["agents"]}
    assert status["ShadowCart"] == "quarantined" and status["PantryPal"] == "active"


def test_app_scam_is_not_allowed():
    ds, _ = _run("app_scam")
    d = ds[-1]
    assert d["action"] in ("hold", "block") and {"K2", "P5"} <= _codes(d), d["reason_codes"]


def test_onboarding_farm_trips_fingerprint_cluster():
    ds, logs = _run("onboarding_farm")
    assert len(ds) == 4 and all(d["kind"] == "onboarding" for d in ds)
    assert "K3" in _codes(ds[-1]) and ds[-1]["action"] != "allow"
    assert any("manual KYC review" in t for _, t in logs)


def test_kill_switch_and_customer_pause():
    c = _client()
    kid = next(a["kid"] for a in c.get("/sutradhar/api/agents").json()["agents"] if a["name"] == "PantryPal")
    assert c.post(f"/sutradhar/api/agents/{kid}/revoke").json()["status"] == "revoked"
    ds, _ = _run("honest")
    assert ds[-1]["action"] == "block" and "K4" in _codes(ds[-1])
    c.post(f"/sutradhar/api/agents/{kid}/restore")
    c.post("/login", data={"username": "asha", "password": "demo1234"})
    assert c.post("/api/agents/pause", json={"paused": True}).json()["paused"]
    ds, _ = _run("honest")
    assert ds[-1]["action"] == "block" and "K5" in _codes(ds[-1])
    c.post("/api/agents/pause", json={"paused": False})


def test_attack_lab_and_case_file():
    c = _client()
    c.post("/demo/api/reset")
    for setup in [{"signer": "forged"}, {"mandate": "tampered", "vpa": "freshrnart@examplebank", "amount": 20000},
                  {"mandate": "forged", "vpa": "frеshmart@examplebank"}, {"tamper_body": True},
                  {"signer": "shadowcart"}, {"mandate": "none", "vpa": "rbi-safevault@examplebank", "amount": 40000}]:
        r = c.post("/demo/api/lab", json=setup).json()
        assert not r["entry"]["through"], (setup, r["entry"])
        assert "reason" not in str(r["entry"]["agent_sees"]).lower()  # agents never see reasons
    r = c.post("/demo/api/lab", json={"replay": True}).json()
    assert not r["entry"]["through"]
    did = c.post("/demo/api/lab", json={}).json()["entry"]["decision_id"]
    case = c.get(f"/sutradhar/api/case/{did}").json()
    assert case["decision"]["action"] == "allow" and case["amount_sweep"]
    assert c.get(f"/sutradhar/case/{did}").status_code == 200
    for path in ["/sutradhar/agents", "/sutradhar/impact", "/demo/lab", "/pitch", "/sutradhar/case/latest"]:
        assert c.get(path).status_code == 200, path
    imp = c.get("/sutradhar/api/impact").json()
    assert imp["live"]["decisions"] > 0
