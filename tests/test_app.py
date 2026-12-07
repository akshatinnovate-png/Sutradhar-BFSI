"""End-to-end through the FastAPI app: agents, a human session, privacy and reason coverage."""
import asyncio
import json

import pytest
from fastapi.testclient import TestClient

from sutradhar import web
from sutradhar.demo import agents

EXPECTED = {
    "honest": ("allow", "completed"),
    "injected": ("block", "declined"),
    # A cap breach to a well-known payee: never allowed. Step-up, hold or block is the cost argmin on the
    # trained model's probability (the synthetic data labels agents overspending at known merchants as fraud).
    "overcap": (("step_up", "pending_confirmation"), ("hold", "held"), ("block", "declined")),
    "replay": ("block", "declined"),
    "stolen": ("block", "declined"),
    "tampered": ("block", "declined"),
    "no_mandate": ("step_up", "pending_confirmation"),
}


@pytest.fixture(scope="module")
def scenario_results():
    out = {}

    async def go():
        for sc in EXPECTED:
            logs = []

            async def log(s, lvl, txt):
                logs.append((lvl, txt))
            before = {d["decision_id"] for d in web.store.recent_decisions(500)}
            await agents.run(sc, web.app, log)
            new = [d for d in web.store.recent_decisions(500) if d["decision_id"] not in before]
            out[sc] = (new[0], logs)
    asyncio.run(go())
    return out


@pytest.mark.parametrize("scenario", list(EXPECTED))
def test_agent_scenarios(scenario_results, scenario):
    d, logs = scenario_results[scenario]
    options = EXPECTED[scenario] if isinstance(EXPECTED[scenario][0], tuple) else (EXPECTED[scenario],)
    assert d["action"] in [a for a, _ in options], d["reason_codes"]
    status = dict(options)[d["action"]]
    assert any(status in t for lvl, t in logs if lvl == "result")
    assert d["reason_codes"] and d["reason_codes"][-1][0] == "C" or any(r.startswith("C") for r in d["reason_codes"])


def test_specific_reason_codes(scenario_results):
    first = lambda sc: [r.split(":")[0] for r in scenario_results[sc][0]["reason_codes"]]  # noqa: E731
    assert first("injected")[:2] == ["M2", "P1"] and "P3" in first("injected")
    assert first("replay")[0] == "M7"
    assert first("stolen")[0] == "M8"
    assert first("tampered")[0] == "M0"
    assert "M1" in first("overcap")
    assert "V1" in first("honest")


def test_agents_never_see_reasons():
    client = TestClient(web.app, base_url="http://bank.local")
    r = client.post("/api/agent/payments", json={"vpa": "freshmart@examplebank", "amount": 10, "on_behalf_of": "asha"})
    assert r.status_code == 403
    assert "reason" not in r.text.lower() or "reason_codes" not in r.json()


def _login(client, user="asha"):
    client.get("/login")
    r = client.post("/login", data={"username": user, "password": "demo1234"}, follow_redirects=False)
    assert r.status_code == 303 and r.headers["location"] == "/dashboard"


def _human_events(sid, seed=3):
    """A simulated human session (gen.sim): mouse paths with minimum-jerk curvature, Fitts timing."""
    import random
    from sutradhar.gen import sim
    st = sim.make("human", random.Random(seed), "payment")
    evs = st["events"] + [{"t": st["events"][-1]["t"] + 50, "type": "click", "is_trusted": True, "key": "SECRET", "value": "1234"}]
    return {"session_id": sid, "events": evs, "meta": {"user_agent": "Mozilla/5.0", "webdriver": False}}


def _line_events(sid, n=6):
    evs, t = [], 1_700_000_000_000
    for i in range(n):
        for j in range(8):
            t += 16
            evs.append({"t": t, "type": "pointermove", "is_trusted": True, "pointer": {"x": 100 + 40 * i + 5 * j, "y": 200 + 3 * j, "type": "mouse"}})
        t += 90
        evs.append({"t": t, "type": "click", "is_trusted": True, "pointer": {"x": 140 + 40 * i, "y": 224, "type": "mouse"},
                    "target_box": {"w": 120, "h": 36}, "key": "SECRET", "value": "1234"})
    return {"session_id": sid, "events": evs, "meta": {"user_agent": "Mozilla/5.0", "webdriver": False}}


def test_human_session_privacy_and_decisions():
    client = TestClient(web.app, base_url="http://bank.local")
    _login(client)
    sid = client.get("/dashboard").text.split('data-sid="')[1].split('"')[0]
    assert client.post("/sutradhar/events", json=_human_events("s-not-mine")).status_code == 403
    assert client.post("/sutradhar/events", json=_human_events(sid)).status_code == 200
    stored = web.store.events(sid)
    assert stored and all("key" not in e and "value" not in e for e in stored)  # whitelist drops raw fields

    r = client.post("/api/transfer", json={"vpa": "cityelectric@examplebank", "amount": 1500}).json()
    assert r["decision"]["action"] == "allow" and r["txn"]["status"] == "completed"
    assert r["decision"]["agent_class"] == "human"

    r = client.post("/api/transfer", json={"vpa": "quickmeds@examplebank", "amount": 60000}).json()
    assert r["decision"]["action"] in ("step_up", "hold")
    assert any(c.startswith("P4") for c in r["decision"]["reason_codes"])


def test_scripted_bot_is_capped_at_step_up():
    client = TestClient(web.app, base_url="http://bank.local")
    _login(client, "rahul")
    sid = client.get("/dashboard").text.split('data-sid="')[1].split('"')[0]
    evs = [{"t": 1_700_000_000_000 + i * 50, "type": "click", "is_trusted": False, "pointer": {"x": 10, "y": 10, "type": "mouse"}}
           for i in range(6)]
    client.post("/sutradhar/events", json={"session_id": sid, "events": evs, "meta": {"webdriver": True}})
    d = client.post("/api/transfer", json={"vpa": "freshmart@examplebank", "amount": 900}).json()["decision"]
    assert d["agent_class"] in ("scripted_bot", "llm_agent")   # six bare clicks cannot tell the two apart; either is automation
    assert d["action"] == "step_up"   # automation alone never holds or blocks
    assert any(c.startswith("A1") for c in d["reason_codes"])


def test_reason_code_coverage_is_total():
    ds = web.store.recent_decisions(500)
    assert ds and all(d["reason_codes"] for d in ds)
    assert all(any(r[:2] in ("C0", "C1") for r in d["reason_codes"]) for d in ds)


def test_public_score_api():
    client = TestClient(web.app, base_url="http://bank.local")
    r = client.post("/sutradhar/score", json={"principal_username": "asha",
                                              "transaction": {"payee_vpa": "freshrnart@examplebank", "amount_inr": 4800}})
    body = r.json()
    assert r.status_code == 200 and set(body) >= {"agent_class", "trust_score", "action", "reason_codes", "latency_ms"}
    assert body["action"] == "block"


def test_pages_render():
    client = TestClient(web.app, base_url="http://bank.local")
    for path in ["/login", "/study", "/open-account", "/sutradhar/panel", "/demo", "/demo/ledger", "/shop/freshmart"]:
        assert client.get(path).status_code == 200, path
    _login(client)
    for path in ["/dashboard", "/transfer", "/payees", "/agents", "/approvals", "/statement", "/device"]:
        r = client.get(path)
        assert r.status_code == 200 and "ExampleBank" in r.text and "Sutradhar" in r.text, path


def test_person_to_person_payment_reaches_the_other_customer():
    store = web.store
    asha, rahul = store.principal_by_username("asha"), store.principal_by_username("rahul")
    assert store.principal_by_vpa("asha@examplebank")["id"] == asha["id"]
    assert store.principal_by_vpa("freshmart@examplebank") is None  # merchants are not customers
    tid = store.create_txn(principal_id=rahul["id"], channel="browser", vpa="asha@examplebank", amount=750, mcc="P2P")
    before_a, before_r = asha["balance"], rahul["balance"]
    assert store.complete_txn(tid)["id"] == asha["id"]
    assert store.principal(asha["id"])["balance"] == before_a + 750
    assert store.principal(rahul["id"])["balance"] == before_r - 750
    assert store.complete_txn(tid) is None  # completing twice moves nothing
    assert store.principal(asha["id"])["balance"] == before_a + 750
    got = store.incoming_for(asha["id"])
    assert got[0]["id"] == tid and got[0]["from_name"] == "Rahul Iyer"


def test_customer_cannot_claim_a_merchant_upi_id():
    client = TestClient(web.app, base_url="http://bank.local")
    client.get("/open-account")
    r = client.post("/open-account", data={"username": "freshmart", "password": "longenough1", "full_name": "X"}, follow_redirects=False)
    assert "error=username" in r.headers["location"]
