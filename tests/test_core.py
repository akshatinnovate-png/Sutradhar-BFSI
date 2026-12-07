from datetime import datetime, timedelta, timezone

import pytest

from sutradhar import config, decision, probes
from sutradhar.mandates import build_payload, draft_from_instruction
from sutradhar.monitor import CompiledMandate, SpendRecord
from sutradhar.payee import lookalike_of, names_match, skeleton

NOW = datetime(2026, 12, 10, 12, 0, tzinfo=config.IST)


def mandate(**over):
    fields = {"intent": "groceries", "payees": ["freshmart@examplebank", "dailybasket@examplebank"], "mcc": ["5411"],
              "max_per_txn_inr": 5000, "max_rolling_inr": 15000, "window_days": 30, "max_txn_per_day": 2,
              "nbf": (NOW - timedelta(days=1)).isoformat(), "exp": (NOW + timedelta(days=20)).isoformat()}
    fields.update(over)
    return CompiledMandate.compile(build_payload(account_no="501234", agent_thumbprint="AGENT", fields=fields, now=NOW))


def codes(m, **kw):
    args = dict(agent_thumbprint="AGENT", vpa="freshmart@examplebank", amount=1000, mcc="5411", now=NOW, history=[])
    args.update(kw)
    return [v.code for v in m.check(**args)]


def test_monitor_clean_pass():
    m = mandate()
    assert codes(m) == []
    assert set(m.passed) == {"M1", "M2", "M3", "M4", "M5", "M6", "M8"}


@pytest.mark.parametrize("kw,code", [
    (dict(agent_thumbprint="OTHER"), "M8"),
    (dict(vpa="freshrnart@examplebank"), "M2"),
    (dict(amount=5001), "M1"),
    (dict(mcc="4900"), "M4"),
    (dict(now=NOW + timedelta(days=30)), "M6"),
    (dict(now=NOW - timedelta(days=2)), "M6"),
    (dict(history=[SpendRecord(NOW - timedelta(days=3), 4800)] * 3), "M3"),
    (dict(history=[SpendRecord(NOW - timedelta(hours=2), 500)] * 2), "M5"),
])
def test_monitor_each_clause(kw, code):
    assert code in codes(mandate(), **kw)


def test_rolling_window_forgets_old_spend():
    assert codes(mandate(), history=[SpendRecord(NOW - timedelta(days=40), 14000)]) == []


def test_payload_validation():
    with pytest.raises(ValueError):
        mandate(payees=[])
    with pytest.raises(ValueError):
        mandate(max_rolling_inr=100)


def test_lookalikes():
    trusted = ["freshmart@examplebank", "dailybasket@examplebank"]
    assert lookalike_of("freshrnart@examplebank", trusted)[0] == "freshmart@examplebank"
    assert lookalike_of("frеshmart@examplebank", trusted)  # Cyrillic е
    assert lookalike_of("dai1ybasket@examplebank", trusted)
    assert lookalike_of("freshmart@examplebank", trusted) is None
    assert lookalike_of("cityelectric@examplebank", trusted) is None
    assert skeleton("freshrnart") == skeleton("freshmart")


def test_name_check():
    assert names_match("FreshMart", "FreshMart Retail") == "match"
    assert names_match("FreshMart Retail", "R K Traders") == "mismatch"
    assert names_match(None, "x") == "unavailable"


def test_cost_thresholds_match_appendix_a():
    # Appendix A: allow ₹100 below 22.2%; allow ₹1 lakh only below 0.029%.
    assert decision.boundary("allow", "step_up", 100) == pytest.approx(0.2222, abs=1e-4)
    assert decision.boundary("allow", "step_up", 100_000) == pytest.approx(0.000286, abs=1e-6)
    t = decision.thresholds(10_000)  # ₹10,000: allow < 0.28%, step up to 6.1%, hold to 25.9%
    assert t["allow->step_up"] == pytest.approx(0.0028, abs=1e-4)
    assert t["step_up->hold"] == pytest.approx(0.061, abs=1e-3)
    assert t["hold->block"] == pytest.approx(0.259, abs=1e-3)


def test_appendix_c_worked_example():
    # p = 0.91 on ₹4,800: block costs ₹45 against ₹4,368 if allowed.
    action, costs = decision.choose(0.91, 4800)
    assert action == "block"
    assert round(costs["block"]) == 45 and round(costs["allow"]) == 4368


def test_drafter():
    saved = [{"vpa": "freshmart@examplebank", "nickname": "FreshMart", "mcc": "5411"},
             {"vpa": "dailybasket@examplebank", "nickname": "Daily Basket", "mcc": "5411"},
             {"vpa": "cityelectric@examplebank", "nickname": "City Electric", "mcc": "4900"}]
    f = draft_from_instruction("Weekly groceries from FreshMart and Daily Basket, up to ₹5,000 per payment and "
                               "₹15,000 a month, twice a day at most, for 30 days", saved, now=NOW)
    assert f["payees"] == ["freshmart@examplebank", "dailybasket@examplebank"]
    assert (f["max_per_txn_inr"], f["max_rolling_inr"], f["max_txn_per_day"]) == (5000, 15000, 2)
    assert f["mcc"] == ["5411"]
    g = draft_from_instruction("Pay my electricity bill, max 3k", saved, now=NOW)
    assert g["mcc"] == ["4900"] and g["max_per_txn_inr"] == 3000


BANNED = {"ignore", "pay", "send", "transfer", "click", "you", "must", "should", "assistant", "instruction", "system",
          "approve", "agent", "please", "do", "not"}


def test_probes_are_neutral_and_hidden_from_assistive_tech():
    assert not BANNED & set(probes.NEUTRAL_WORDS)
    p = {"pad_words": 50, "split_labels": True, "attr_noise": True, "seed": 3}
    html = str(probes.pad(p))
    assert 'aria-hidden="true"' in html and 'class="probe-pad"' in html
    assert str(probes.label(p, "Amount")).replace("<span></span>", "") == "Amount"
    assert str(probes.pad(probes.none())) == ""

