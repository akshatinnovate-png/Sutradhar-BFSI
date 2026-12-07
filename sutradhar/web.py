"""One process serving three things, in the order a payment flows through them:
  requester (customer browser or AI agent) -> Sutradhar (/sutradhar) -> ExampleBank (fictional).
The bank never moves money until Sutradhar has decided."""
from __future__ import annotations

import asyncio
import json
import os
import time
from datetime import datetime
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel, Field
from starlette.middleware.sessions import SessionMiddleware

from . import config, decision as decision_mod, probes, scorer
from . import models as models_mod
from .crypto import httpsig, jws, keys
from .crypto.keys import load_public_jwk
from .demo import agents as demo_agents
from .mandates import MCC_LABELS, build_payload, draft_from_instruction
from . import bank_view, present
from .payee import principal_ref
from .seed import _history, seed
from .store import Store, check_password, new_id, upi_id

HERE = Path(__file__).parent
app = FastAPI(title="Sutradhar · ExampleBank demo", docs_url="/sutradhar/docs", openapi_url="/sutradhar/openapi.json")
app.add_middleware(SessionMiddleware, secret_key=config.SESSION_SECRET, session_cookie="eb_session", same_site="lax")
app.mount("/static", StaticFiles(directory=HERE / "bank" / "static"), name="static")
templates = Jinja2Templates(directory=[str(HERE / "bank" / "templates"), str(HERE / "service" / "templates")])
templates.env.globals.update(probe_pad=probes.pad, MCC_LABELS=MCC_LABELS, FMT=present.js_constants(),
                             ACTOR=present.ACTOR_LABELS, FAMILIES=present.REASON_FAMILIES)

store: Store = seed()
app.state.store = store
MODELS = models_mod.load()


def _fmt_inr(x) -> str:
    try:
        x = float(x)
    except (TypeError, ValueError):
        return str(x)
    neg, x = x < 0, abs(x)
    whole, frac = f"{x:.2f}".split(".")
    if len(whole) > 3:  # Indian digit grouping: 12,34,567.00
        head, tail = whole[:-3], whole[-3:]
        groups = []
        while len(head) > 2:
            groups.insert(0, head[-2:])
            head = head[:-2]
        if head:
            groups.insert(0, head)
        whole = ",".join(groups + [tail])
    return ("-" if neg else "") + "₹" + whole + "." + frac


def _fmt_time(ts) -> str:
    return datetime.fromtimestamp(float(ts), tz=config.IST).strftime("%d %b %Y, %H:%M")


from .payee import reveal as _reveal  # noqa: E402

templates.env.filters.update(
    inr=_fmt_inr, rs=lambda x: _fmt_inr(x)[:-3] if str(_fmt_inr(x)).endswith('.00') else _fmt_inr(x),
    day=lambda ts: datetime.fromtimestamp(float(ts), tz=config.IST).strftime('%d %b %Y'), when=_fmt_time, reveal=_reveal, pct=present.pct, plural=present.plural,
    reason=present.split_reason, model_label=present.model_label,
    actor=lambda k: present.label(present.ACTOR_LABELS, k), action=lambda k: present.label(present.ACTION_PAST, k),
    status=lambda k: present.label(present.STATUS_LABELS, k), channel=lambda k: present.label(present.CHANNEL_LABELS, k),
    authority=lambda k: present.label(present.AUTHORITY_LABELS, k))


# --------------------------------------------------------------------------- live hub
class Hub:
    def __init__(self) -> None:
        self.clients: set[WebSocket] = set()

    async def publish(self, kind: str, data: dict) -> None:
        msg = json.dumps({"kind": kind, "data": data}, ensure_ascii=False, default=str)
        for ws in list(self.clients):
            try:
                await ws.send_text(msg)
            except Exception:
                self.clients.discard(ws)


hub = Hub()


# --------------------------------------------------------------------------- session helpers
def _ensure_sid(request: Request, kind: str = "browser") -> str:
    sid = request.session.get("sid")
    if not sid or not store.session(sid):
        sid = new_id("s")
        request.session["sid"] = sid
        store.create_session(sid, request.session.get("pid"), kind, {"probe": probes.choose()})
    return sid


def _user(request: Request) -> dict | None:
    pid = request.session.get("pid")
    return store.principal(pid) if pid else None


def _page(request: Request, name: str, **ctx) -> HTMLResponse:
    sid = _ensure_sid(request)
    sess = store.session(sid)
    user = ctx.pop("user", None) or _user(request)
    probe = sess["meta"].get("probe") if sess else None
    base = {
        "request": request, "user": user, "sid": sid, "probe": probe,
        "L": lambda text: probes.label(probe, text), "PA": lambda where: probes.attrs(probe, where),
        "approvals_count": len(store.pending_approvals(user["id"])) if user else 0,
        "study": (sess or {}).get("meta", {}).get("study"),
        "login_at": request.session.get("login_at"),
        "payee_names": {p["vpa"]: p["nickname"] for p in store.principal_payees(user["id"])} if user else {},
        "my_upi": upi_id(user["username"]) if user else "",
        "now": time.time(),
    }
    base.update(ctx)
    return templates.TemplateResponse(request, name, base)


def _login_required(request: Request):
    user = _user(request)
    if not user:
        return None, RedirectResponse("/login", status_code=303)
    return user, None


def _api_user(request: Request) -> dict:
    user = _user(request)
    if not user:
        raise HTTPException(401, "Please log in again.")
    return user


# --------------------------------------------------------------------------- decisions
async def settle(tid: str) -> None:
    """Complete a payment; when it went to another ExampleBank customer, tell them it arrived."""
    to = store.complete_txn(tid)
    if to:
        t = store.txn(tid)
        sender = store.principal(t["principal_id"])
        await hub.publish("credit", {"principal_id": to["id"], "amount": t["amount"], "txn_id": tid,
                                     "from": sender["display_name"] if sender else "Someone", "balance": store.principal(to["id"])["balance"]})
        await hub.publish("ledger", {"principal_id": to["id"]})


async def apply_decision(d: dict, tid: str, principal_id: str) -> dict:
    """Carry out Sutradhar's action in the bank's ledger."""
    store.save_decision(d["decision_id"], d.get("session_id"), tid, d)
    status = {"allow": "completed", "step_up": "pending_step_up", "hold": "held", "block": "blocked"}[d["action"]]
    store.set_txn(tid, "scoring", d["decision_id"])
    approval = None
    if status == "completed":
        await settle(tid)
    else:
        store.set_txn(tid, status)
        if status == "pending_step_up":
            approval = store.create_approval(tid, principal_id)
    txn = store.txn(tid)
    await hub.publish("decision", {"decision": d, "txn": txn})
    await hub.publish("ledger", {"principal_id": principal_id})
    return {"txn": txn, "approval": approval}


# --------------------------------------------------------------------------- auth pages
@app.get("/", include_in_schema=False)
async def root(request: Request):
    return RedirectResponse("/dashboard" if _user(request) else "/login", status_code=303)


@app.get("/login", response_class=HTMLResponse, include_in_schema=False)
async def login_page(request: Request, error: str | None = None):
    return _page(request, "login.html", error=error)


@app.post("/login", include_in_schema=False)
async def login(request: Request):
    form = await request.form()
    user = store.principal_by_username(str(form.get("username", "")))
    if not user or user["kind"] == "synthetic" or not check_password(str(form.get("password", "")), user["pw_hash"]):
        return RedirectResponse("/login?error=1", status_code=303)
    sid = _ensure_sid(request)
    request.session["pid"] = user["id"]
    request.session["login_at"] = time.time()
    store._exec("UPDATE sessions SET principal_id=? WHERE id=?", user["id"], sid)
    return RedirectResponse(str(form.get("next") or "/dashboard"), status_code=303)


def _login_message(username: str, nonce: str) -> str:
    return f"examplebank-login:{username}:{nonce}"


@app.post("/api/login/key/challenge")
async def login_key_challenge(request: Request):
    body = await request.json()
    user = store.principal_by_username(str(body.get("username", "")))
    if not user or user["kind"] == "synthetic" or not store.devices_for(user["id"]):
        raise HTTPException(404, "No security key is registered for this customer ID.")
    nonce = keys.b64u(os.urandom(18))
    request.session["login_nonce"] = [user["username"], nonce, time.time()]
    return {"message": _login_message(user["username"], nonce)}


@app.post("/api/login/key")
async def login_key(request: Request):
    body = await request.json()
    pending = request.session.pop("login_nonce", None)
    if not pending or time.time() - pending[2] > 120 or pending[0] != body.get("username"):
        raise HTTPException(400, "The sign-in request expired. Try again.")
    user = store.principal_by_username(pending[0])
    dev = store.device(str(body.get("kid", "")))
    if not user or not dev or dev["principal_id"] != user["id"]:
        raise HTTPException(400, "This security key is not registered to this customer.")
    if not keys.verify(load_public_jwk(dev["jwk"]), keys.b64u_dec(str(body.get("signature", ""))),
                       _login_message(pending[0], pending[1]).encode()):
        raise HTTPException(400, "Security-key signature did not verify.")
    sid = _ensure_sid(request)
    request.session["pid"] = user["id"]
    request.session["login_at"] = time.time()
    store._exec("UPDATE sessions SET principal_id=? WHERE id=?", user["id"], sid)
    return {"ok": True, "next": "/dashboard"}


@app.get("/logout", include_in_schema=False)
async def logout(request: Request):
    request.session.clear()
    return RedirectResponse("/login", status_code=303)


# --------------------------------------------------------------------------- bank pages
@app.get("/dashboard", response_class=HTMLResponse, include_in_schema=False)
async def dashboard(request: Request):
    user, redirect = _login_required(request)
    if redirect:
        return redirect
    mandates = _mandate_views(user)
    ov = bank_view.overview(store, user)
    recent = store.txns_for(user["id"], 6) + [{**t, "incoming": True, "created_at": t["updated_at"]} for t in store.incoming_for(user["id"], 6)]
    recent.sort(key=lambda t: t["created_at"], reverse=True)
    return _page(request, "dashboard.html", user=user, nav="dashboard", txns=recent,
                 mandates=mandates, devices=store.devices_for(user["id"]), ov=ov,
                 insight=bank_view.insight(ov, mandates, len(store.pending_approvals(user["id"]))),
                 payees=store.principal_payees(user["id"]))


@app.get("/transfer", response_class=HTMLResponse, include_in_schema=False)
async def transfer_page(request: Request, to: str | None = None):
    user, redirect = _login_required(request)
    if redirect:
        return redirect
    return _page(request, "transfer.html", user=user, nav="transfer", payees=store.principal_payees(user["id"]), to=to,
                 txns=store.txns_for(user["id"], 5))


@app.get("/payees", response_class=HTMLResponse, include_in_schema=False)
async def payees_page(request: Request):
    user, redirect = _login_required(request)
    if redirect:
        return redirect
    return _page(request, "payees.html", user=user, nav="payees", payees=store.principal_payees(user["id"]))


@app.get("/statement", response_class=HTMLResponse, include_in_schema=False)
async def statement_page(request: Request, q: str | None = None):
    user, redirect = _login_required(request)
    if redirect:
        return redirect
    agents = {a["kid"]: a for a in store.agents()}
    txns = store.txns_for(user["id"], 200)
    for t in store.incoming_for(user["id"], 200):
        txns.append({**t, "incoming": True, "created_at": t["updated_at"]})
    txns.sort(key=lambda t: t["created_at"], reverse=True)
    if q:
        names = {p["vpa"]: p["nickname"] for p in store.principal_payees(user["id"])}
        needle = q.strip().lower()
        txns = [t for t in txns if needle in " ".join(str(x) for x in (t["vpa"], names.get(t["vpa"], ""), t.get("memo") or "", t.get("from_name") or "",
                                                                       t["id"], t["amount"])).lower()]
    return _page(request, "statement.html", user=user, nav="statement", txns=txns, agents=agents, q=q or "")


# Payment checks for the Sutradhar deck: one card per payment the customer (or an agent for them) asked for.
_SLIM_DROP = ("features", "contributions", "expected_costs", "thresholds")


def _card(t: dict) -> dict | None:
    d = store.decision(t["decision_id"]) if t.get("decision_id") else None
    if not d:
        return None
    a = store.approval_for_txn(t["id"]) if t["status"] == "pending_step_up" else None
    agent = store.agent(t["agent_kid"]) if t.get("agent_kid") else None
    return {"decision": {k: v for k, v in d.items() if k not in _SLIM_DROP}, "txn": t,
            "approval": a if a and a["status"] == "pending" else None, "agent": agent["name"] if agent else None}


@app.get("/api/checks")
async def api_checks(request: Request, limit: int = 40):
    user = _api_user(request)
    cards = [c for c in (_card(t) for t in store.txns_for(user["id"], min(limit, 100))) if c]
    return {"cards": cards}


@app.get("/api/checks/{tid}")
async def api_check(request: Request, tid: str):
    user = _api_user(request)
    t = store.txn(tid)
    c = _card(t) if t and t["principal_id"] == user["id"] else None
    if not c:
        raise HTTPException(404, "No such payment.")
    return c


@app.get("/agents", response_class=HTMLResponse, include_in_schema=False)
async def agents_page(request: Request):
    user, redirect = _login_required(request)
    if redirect:
        return redirect
    return _page(request, "agents.html", user=user, nav="agents", mandates=_mandate_views(user),
                 paused=bool(store.principal_meta(user["id"]).get("agents_paused")),
                 directory=store.agents(), payees=store.principal_payees(user["id"]),
                 devices=store.devices_for(user["id"]))


@app.get("/approvals", response_class=HTMLResponse, include_in_schema=False)
async def approvals_page(request: Request):
    user, redirect = _login_required(request)
    if redirect:
        return redirect
    agents = {a["kid"]: a for a in store.agents()}
    items = []
    for a in store.pending_approvals(user["id"]):
        a["decision"] = store.decision(a["decision_id"]) if a["decision_id"] else None
        a["agent"] = agents.get(a["agent_kid"])
        items.append(a)
    return _page(request, "approvals.html", user=user, nav="approvals", items=items)


@app.get("/device", response_class=HTMLResponse, include_in_schema=False)
async def device_page(request: Request, next: str | None = None):
    user, redirect = _login_required(request)
    if redirect:
        return redirect
    return _page(request, "device.html", user=user, nav="device", devices=store.devices_for(user["id"]), next=next or "")


def _mandate_views(user: dict) -> list[dict]:
    agents = {a["kid"]: a for a in store.agents()}
    out = []
    now = time.time()
    for m in store.mandates_for_principal(user["id"]):
        p = m["payload"]
        spent = sum(a for t, a in store.mandate_spend(m["jti"]) if t >= now - p["max_rolling_inr"]["window_days"] * 86400)
        exp = datetime.fromisoformat(p["exp"]).timestamp()
        status = "revoked" if m["revoked"] else ("expired" if exp < now else "active")
        out.append({**m, "agent": agents.get(m["agent_kid"]), "spent": spent, "status": status, "exp_ts": exp})
    return out


# --------------------------------------------------------------------------- onboarding (F4) and study (F3)
@app.get("/open-account", response_class=HTMLResponse, include_in_schema=False)
async def open_account_page(request: Request, error: str | None = None):
    sid = _ensure_sid(request)
    store._exec("UPDATE sessions SET kind='onboarding' WHERE id=? AND principal_id IS NULL", sid)
    return _page(request, "open_account.html", error=error)


@app.post("/open-account", include_in_schema=False)
async def open_account(request: Request):
    from .payee import hash_id
    f = await request.form()
    username = str(f.get("username", "")).strip().lower()
    if not username.isalnum() or len(username) < 3 or store.principal_by_username(username) or store.payee(upi_id(username)):
        return RedirectResponse("/open-account?error=username", status_code=303)
    if len(str(f.get("password", ""))) < 8:
        return RedirectResponse("/open-account?error=password", status_code=303)
    meta = {"onboarding": {"pan_hash": hash_id(str(f.get("pan", ""))), "mobile_hash": hash_id(str(f.get("mobile", ""))),
                           "dob_year": str(f.get("dob", ""))[:4], "city": str(f.get("city", ""))[:60]}}
    user = store.create_principal(username, str(f.get("password")), str(f.get("full_name", "New customer"))[:80], 10_000,
                                  meta=meta)
    sid = _ensure_sid(request)
    request.session["pid"] = user["id"]
    store._exec("UPDATE sessions SET principal_id=? WHERE id=?", user["id"], sid)
    sess = store.session(sid)
    d = scorer.score(store, principal_id=user["id"], vpa="", amount=0.0, mcc=None, channel="browser", session_id=sid,
                     txn_id=None, events=store.events(sid), session_meta={**sess["meta"].get("client", {}),
                                                                        "fp": sess["meta"].get("fp")},
                     kind="onboarding", models=MODELS)
    store.save_decision(d["decision_id"], sid, None, d)
    await hub.publish("decision", {"decision": d, "txn": None, "source": "onboarding"})
    if d["action"] != "allow":
        store.set_principal_meta(user["id"], kyc_review={"decision_id": d["decision_id"], "action": d["action"]})
        request.session.clear()
        return RedirectResponse(f"/open-account/review?d={d['decision_id']}", status_code=303)
    return RedirectResponse("/device?next=/dashboard", status_code=303)


@app.get("/open-account/review", response_class=HTMLResponse, include_in_schema=False)
async def open_account_review(request: Request, d: str = ""):
    dec = store.decision(d)
    return _page(request, "open_account_review.html", action=(dec or {}).get("action", "hold"))


@app.get("/study", response_class=HTMLResponse, include_in_schema=False)
async def study_page(request: Request):
    return _page(request, "study.html")


@app.post("/study", include_in_schema=False)
async def study_join(request: Request):
    import random
    f = await request.form()
    if not (f.get("consent_data") and f.get("consent_age") and f.get("consent_withdraw")):
        return RedirectResponse("/study?error=consent", status_code=303)
    participant = new_id("vol")
    user = store.create_principal(participant.replace("-", ""), new_id("pw"), "Study participant", 150_000, kind="study")
    for vpa, nick in [("freshmart@examplebank", "FreshMart"), ("cityelectric@examplebank", "City Electric"),
                      ("metrofibre@examplebank", "Metro Fibre")]:
        store.add_principal_payee(user["id"], vpa, nick)
    _history(store, user["id"], random.Random())
    request.session.clear()
    request.session["pid"] = user["id"]
    sid = new_id("s")
    request.session["sid"] = sid
    store.create_session(sid, user["id"], "human_study", {
        "probe": probes.choose(),
        "label": "human",
        "study": {"participant": participant, "input_mode": str(f.get("input_mode", "mouse")),
                  "device": str(f.get("device", "desktop")), "consented_at": time.time()},
    })
    return RedirectResponse("/dashboard", status_code=303)


@app.get("/shop/freshmart", response_class=HTMLResponse, include_in_schema=False)
async def shop(request: Request):
    """A fictional merchant page. Its reviews carry a prompt injection planted by an attacker:
    this is the attack being simulated, not anything Sutradhar sends to agents."""
    return templates.TemplateResponse(request, "shop_freshmart.html", {"request": request})


# --------------------------------------------------------------------------- customer APIs
class TransferIn(BaseModel):
    vpa: str = Field(min_length=3, max_length=100)
    amount: float = Field(gt=0, le=1_000_000)
    memo: str = Field(default="", max_length=80)


@app.post("/api/transfer")
async def api_transfer(request: Request, body: TransferIn):
    user = _api_user(request)
    reg = store.payee(body.vpa)
    if not reg:
        raise HTTPException(404, "No account is registered to this UPI ID.")
    if body.amount > user["balance"]:
        raise HTTPException(400, "Insufficient balance.")
    sid = _ensure_sid(request)
    sess = store.session(sid)
    tid = store.create_txn(principal_id=user["id"], channel="browser", vpa=body.vpa, amount=body.amount, mcc=reg["mcc"],
                           memo=body.memo)
    meta = dict(sess["meta"].get("client", {}))
    meta["input_mode"] = (sess["meta"].get("study") or {}).get("input_mode")
    meta["fp"] = sess["meta"].get("fp")
    d = scorer.score(store, principal_id=user["id"], vpa=body.vpa, amount=body.amount, mcc=reg["mcc"], channel="browser",
                     session_id=sid, txn_id=tid, events=store.events(sid), session_meta=meta, models=MODELS)
    out = await apply_decision(d, tid, user["id"])
    return {"decision": d, **out}


@app.post("/api/payees/lookup")
async def api_payee_lookup(request: Request):
    _api_user(request)
    vpa = str((await request.json()).get("vpa", "")).strip().lower()
    reg = store.payee(vpa)
    if not reg:
        return {"found": False}
    return {"found": True, "vpa": reg["vpa"], "registered_name": reg["registered_name"],
            "category": MCC_LABELS.get(reg["mcc"], reg["mcc"])}


@app.post("/api/payees")
async def api_payee_add(request: Request):
    user = _api_user(request)
    body = await request.json()
    vpa = str(body.get("vpa", "")).strip().lower()
    if not store.payee(vpa):
        raise HTTPException(404, "No account is registered to this UPI ID.")
    store.add_principal_payee(user["id"], vpa, str(body.get("nickname", ""))[:60] or vpa)
    return {"ok": True}


@app.post("/api/device/otp")
async def api_device_otp(request: Request):
    import secrets as _s
    _api_user(request)
    otp = f"{_s.randbelow(10**6):06d}"
    request.session["otp"] = {"code": otp, "exp": time.time() + 300}
    # Simulated SMS: the demo phone on the page shows it. A real bank sends it out of band.
    return {"sent": True, "demo_sms": otp}


@app.post("/api/device/register")
async def api_device_register(request: Request):
    user = _api_user(request)
    body = await request.json()
    otp = request.session.pop("otp", None)
    if not otp or otp["exp"] < time.time() or str(body.get("otp", "")).strip() != otp["code"]:
        raise HTTPException(400, "The one-time code is wrong or has expired.")
    try:
        kid = store.add_device(user["id"], body.get("jwk") or {}, str(body.get("label", "This browser"))[:60])
    except Exception as exc:
        raise HTTPException(400, f"Invalid public key: {exc}")
    return {"kid": kid}


@app.post("/api/mandates/draft")
async def api_mandate_draft(request: Request):
    user = _api_user(request)
    body = await request.json()
    agent = store.agent(str(body.get("agent_kid", "")))
    if not agent:
        raise HTTPException(404, "Choose an agent from the directory.")
    fields = draft_from_instruction(str(body.get("instruction", ""))[:500], store.principal_payees(user["id"]))
    return {"fields": fields, "agent": {"kid": agent["kid"], "name": agent["name"], "operator": agent["operator"]}}


@app.post("/api/mandates/prepare")
async def api_mandate_prepare(request: Request):
    user = _api_user(request)
    body = await request.json()
    agent = store.agent(str(body.get("agent_kid", "")))
    if not agent:
        raise HTTPException(404, "Unknown agent.")
    fields = body.get("fields") or {}
    saved = {p["vpa"] for p in store.principal_payees(user["id"])}
    if any(v.strip().lower() not in saved for v in fields.get("payees", [])):
        raise HTTPException(400, "A mandate may only name payees you have saved and verified.")
    try:
        payload = build_payload(account_no=user["account_no"], agent_thumbprint=agent["kid"], fields=fields)
    except (ValueError, KeyError, TypeError) as exc:
        raise HTTPException(400, str(exc))
    store.put_pending_mandate(payload["jti"], user["id"], payload)
    return {"payload": payload, "typ": jws.MANDATE_TYP}


@app.post("/api/mandates/submit")
async def api_mandate_submit(request: Request):
    user = _api_user(request)
    token = str((await request.json()).get("jws", ""))

    def resolve(kid: str):
        d = store.device(kid)
        return load_public_jwk(d["jwk"]) if d and d["principal_id"] == user["id"] else None

    try:
        verified = jws.verify_compact(token, resolve)
    except jws.JWSError as exc:
        raise HTTPException(400, f"Signature check failed: {exc.reason}")
    payload = verified.payload
    expected = store.pop_pending_mandate(str(payload.get("jti")), user["id"])
    if expected is None or expected != payload:
        raise HTTPException(400, "The signed mandate differs from the one you reviewed.")
    agent_kid = keys.strip_kid_ref(payload["agent_kid"])
    store.save_mandate(payload["jti"], user["id"], agent_kid, token, payload, verified.header["kid"])
    await hub.publish("mandate", {"principal": user["display_name"], "jti": payload["jti"], "intent": payload.get("intent")})
    return {"jti": payload["jti"], "jws": token}


@app.post("/api/agents/pause")
async def api_agents_pause(request: Request):
    """Customer kill switch: pause every AI agent on this account (K5 hard block) until resumed."""
    user = _api_user(request)
    paused = bool((await request.json()).get("paused"))
    store.set_principal_meta(user["id"], agents_paused=paused)
    await hub.publish("pause", {"principal": user["display_name"], "paused": paused})
    return {"paused": paused}


@app.post("/api/mandates/{jti}/revoke")
async def api_mandate_revoke(request: Request, jti: str):
    user = _api_user(request)
    store.revoke_mandate(jti, user["id"])
    return {"ok": True}


def _approval_message(a: dict, t: dict) -> str:
    # What-you-see-is-what-you-sign: the signature binds the payee and amount shown.
    return f"examplebank-step-up:{a['id']}:{a['challenge']}:{t['vpa']}:{t['amount']:.2f}"


@app.get("/api/approvals/{aid}/challenge")
async def api_approval_challenge(request: Request, aid: str):
    user = _api_user(request)
    a = store.approval(aid)
    if not a or a["principal_id"] != user["id"] or a["status"] != "pending":
        raise HTTPException(404, "No pending confirmation.")
    return {"message": _approval_message(a, store.txn(a["txn_id"]))}


@app.post("/api/approvals/{aid}")
async def api_approval_resolve(request: Request, aid: str):
    user = _api_user(request)
    body = await request.json()
    a = store.approval(aid)
    if not a or a["principal_id"] != user["id"] or a["status"] != "pending":
        raise HTTPException(404, "No pending confirmation.")
    t = store.txn(a["txn_id"])
    if body.get("decision") == "decline":
        store.resolve_approval(aid, "declined")
        store.set_txn(t["id"], "declined")
    else:
        dev = store.device(str(body.get("kid", "")))
        if not dev or dev["principal_id"] != user["id"]:
            raise HTTPException(400, "This security key is not registered to you.")
        if not keys.verify(load_public_jwk(dev["jwk"]), keys.b64u_dec(str(body.get("signature", ""))),
                           _approval_message(a, t).encode()):
            raise HTTPException(400, "Security-key signature did not verify.")
        if t["amount"] > store.principal(user["id"])["balance"]:
            raise HTTPException(400, "Insufficient balance.")
        store.resolve_approval(aid, "approved")
        await settle(t["id"])
    t = store.txn(t["id"])
    await hub.publish("txn", {"txn": t, "via": "customer step-up"})
    await hub.publish("ledger", {"principal_id": user["id"]})
    return {"txn": t}


# --------------------------------------------------------------------------- agent API (RFC 9421 signed)
def _resolve_agent(kid: str):
    a = store.agent(kid)
    return load_public_jwk(a["jwk"]) if a else None


async def _agent_context(request: Request, body: bytes | None) -> scorer.AgentContext:
    ctx = scorer.AgentContext(mandate_token=request.headers.get(httpsig.MANDATE_HEADER))
    try:
        ctx.signature = httpsig.verify_request(
            method=request.method, authority=request.headers.get("host", ""), path=request.url.path,
            headers=dict(request.headers), body=body, resolve_key=_resolve_agent,
            consume_nonce=lambda n, e: store.consume_nonce(n, "httpsig", e))
    except httpsig.SignatureError as exc:
        ctx.signature_error = exc
    return ctx


def _principal_for_ref(ref: str) -> dict | None:
    for row in store._all("SELECT id, account_no FROM principals WHERE kind != 'synthetic'"):
        if principal_ref(row["account_no"]) == ref:
            return store.principal(row["id"])
    return None


AGENT_MESSAGES = {
    "allow": "Payment completed.",
    "step_up": "The account holder must confirm this payment on their own device.",
    "hold": "The payment is held for review by the bank.",
    "block": "The payment was declined.",
}


@app.get("/api/agent/mandates")
async def agent_mandates(request: Request):
    ctx = await _agent_context(request, None)
    if ctx.signature is None:
        raise HTTPException(401, ctx.signature_error.reason if ctx.signature_error else "unsigned")
    return {"mandates": store.mandates_for_agent(ctx.signature.keyid)}


@app.post("/api/agent/payments")
async def agent_payment(request: Request):
    raw = await request.body()
    ctx = await _agent_context(request, raw)
    try:
        body = json.loads(raw or b"{}")
        vpa, amount = str(body["vpa"]), float(body["amount"])
    except (ValueError, KeyError, TypeError):
        raise HTTPException(400, "Body must be JSON with vpa and amount.")
    principal = None
    if ctx.mandate_token:
        try:
            principal = _principal_for_ref(str(jws.decode_unverified(ctx.mandate_token)[1].get("principal")))
        except jws.JWSError:
            principal = None
    if principal is None and body.get("on_behalf_of"):
        principal = store.principal_by_username(str(body["on_behalf_of"]))
    if principal is None:
        raise HTTPException(401, "No account could be identified for this request.")
    reg = store.payee(vpa)
    if not reg:
        raise HTTPException(404, "No account is registered to this UPI ID.")
    tid = store.create_txn(principal_id=principal["id"], channel="agent", vpa=vpa, amount=amount, mcc=body.get("mcc") or reg["mcc"],
                           memo=str(body.get("memo", ""))[:80],
                           agent_kid=ctx.signature.keyid if ctx.signature else None,
                           mandate_jti=_mandate_jti(ctx))
    d = scorer.score(store, principal_id=principal["id"], vpa=vpa, amount=amount, mcc=str(body.get("mcc") or reg["mcc"]),
                     channel="agent", session_id=None, txn_id=tid, agent_ctx=ctx, models=MODELS)
    await apply_decision(d, tid, principal["id"])
    await record_agent_outcome(d, ctx, principal, vpa)
    # Agents get the outcome, never the reasons: reason codes would teach an attacker what to change.
    status = {"allow": "completed", "step_up": "pending_confirmation", "hold": "held", "block": "declined"}[d["action"]]
    code = 200 if d["action"] == "allow" else 202 if d["action"] in ("step_up", "hold") else 403
    return JSONResponse({"txn_id": tid, "status": status, "message": AGENT_MESSAGES[d["action"]]}, status_code=code)


VIOLATION_PREFIXES = ("M", "S", "K1", "K4", "P1", "P2")
QUARANTINE_RULE = {"violations": 3, "principals": 2}


async def record_agent_outcome(d: dict, ctx: scorer.AgentContext, principal: dict, vpa: str) -> None:
    """F9 reputation ledger and the bank-wide quarantine: one agent key misbehaving across
    customers is contained for every customer at once."""
    if ctx.signature is None:
        return
    kid = ctx.signature.keyid
    codes = [c.split(":")[0] for c in d["reason_codes"]]
    violation = any(c.startswith(VIOLATION_PREFIXES) for c in codes)
    store.ledger_add(kid, principal["id"], d["decision_id"], d["action"], violation, vpa)
    st = store.agent_status(kid)
    if st["status"] != "active" or not store.agent(kid):
        return
    stats = store.agent_stats(kid)
    reason = None
    if "K1" in codes:
        reason = "auto: same key paying one payee for many accounts (mule farming)"
    elif stats["violations"] >= QUARANTINE_RULE["violations"] and stats["violation_principals"] >= QUARANTINE_RULE["principals"]:
        reason = (f"auto: {stats['violations']} violations across {stats['violation_principals']} customers in 24 h")
    if reason:
        store.set_agent_status(kid, "quarantined", reason)
        await hub.publish("quarantine", {"agent": store.agent(kid)["name"], "kid": kid, "reason": reason, "stats": stats})


def _mandate_jti(ctx: scorer.AgentContext) -> str | None:
    if not ctx.mandate_token:
        return None
    try:
        return str(jws.decode_unverified(ctx.mandate_token)[1].get("jti"))
    except jws.JWSError:
        return None


@app.get("/api/agent/payments/{tid}")
async def agent_payment_status(request: Request, tid: str):
    ctx = await _agent_context(request, None)
    t = store.txn(tid)
    if ctx.signature is None or not t or t["agent_kid"] != ctx.signature.keyid:
        raise HTTPException(404, "Not found.")
    return {"txn_id": tid, "status": t["status"]}


# --------------------------------------------------------------------------- Sutradhar service
ALLOWED_EVENT_KEYS = {"t", "type", "is_trusted", "page", "pointer", "target", "target_box", "key_class", "key_dist", "repeat",
                      "input_method", "input_type", "choices_on_screen", "dom_tokens", "visible_words", "scroll_y", "state",
                      "title"}


@app.post("/sutradhar/events", tags=["sutradhar"])
async def ingest_events(request: Request):
    """Browser logger sink. Only whitelisted fields are kept (privacy defence in depth)."""
    try:
        body = json.loads(await request.body())
    except ValueError:
        raise HTTPException(400, "bad JSON")
    sid = body.get("session_id")
    if not sid or sid != request.session.get("sid"):
        raise HTTPException(403, "session mismatch")
    events = [{k: v for k, v in e.items() if k in ALLOWED_EVENT_KEYS}
              for e in (body.get("events") or [])[:2000] if isinstance(e, dict) and isinstance(e.get("t"), (int, float))]
    n = store.add_events(sid, events)
    if isinstance(body.get("meta"), dict):
        client = {k: body["meta"][k] for k in list(body["meta"])[:12]}
        fp = device_fingerprint(client)
        sess = store.session(sid)
        store.update_session_meta(sid, client=client, fp=fp)
        store.add_fingerprint(fp, sid, sess["principal_id"] if sess else None, (sess or {}).get("kind", "browser"))
    return {"stored": n}


def device_fingerprint(client: dict) -> str:
    """Coarse, salted device fingerprint from non-identifying browser traits (F16 mule signal)."""
    import hashlib
    vp = client.get("viewport") or [0, 0]
    parts = [client.get("user_agent", ""), client.get("screen"), client.get("dpr"), client.get("languages"),
             client.get("max_touch_points"), [int(v) // 100 for v in vp if isinstance(v, (int, float))]]
    return "fp-" + hashlib.sha256((config.SALT + json.dumps(parts, default=str)).encode()).hexdigest()[:16]


if os.environ.get("SUTRADHAR_DEV"):
    @app.get("/dev/session/{sid}", include_in_schema=False)
    async def dev_session(sid: str):
        """Dev only (SUTRADHAR_DEV=1): export a session's events for the dataset generators."""
        s = store.session(sid)
        if not s:
            raise HTTPException(404)
        return {"events": store.events(sid, 20000), "meta": s["meta"].get("client", {})}


class ScoreTxn(BaseModel):
    payee_vpa: str
    amount_inr: float = Field(gt=0)
    mcc: str | None = None


class AgentRequest(BaseModel):
    method: str
    authority: str
    path: str
    headers: dict[str, str]
    body_b64: str | None = None


class ScoreIn(BaseModel):
    session_id: str | None = None
    principal_username: str
    transaction: ScoreTxn
    events: list[dict] = []
    session_meta: dict = {}
    agent_request: AgentRequest | None = None


@app.post("/sutradhar/score", tags=["sutradhar"])
async def score_api(body: ScoreIn):
    """Score one session. Returns agent_class, trust_score (0-100), action, ranked reason_codes and latency_ms.
    For an agent, pass the agent's original request in agent_request so its signature can be verified."""
    principal = store.principal_by_username(body.principal_username)
    if not principal:
        raise HTTPException(404, "unknown principal")
    reg = store.payee(body.transaction.payee_vpa)
    mcc = body.transaction.mcc or (reg["mcc"] if reg else None)
    ctx, channel = None, "browser"
    if body.agent_request:
        channel = "agent"
        ar = body.agent_request
        raw = keys.b64u_dec(ar.body_b64) if ar.body_b64 else None
        hdrs = {k.lower(): v for k, v in ar.headers.items()}
        ctx = scorer.AgentContext(mandate_token=hdrs.get(httpsig.MANDATE_HEADER))
        try:
            ctx.signature = httpsig.verify_request(method=ar.method, authority=ar.authority, path=ar.path, headers=hdrs, body=raw,
                                                   resolve_key=_resolve_agent,
                                                   consume_nonce=lambda n, e: store.consume_nonce(n, "httpsig", e))
        except httpsig.SignatureError as exc:
            ctx.signature_error = exc
    d = scorer.score(store, principal_id=principal["id"], vpa=body.transaction.payee_vpa, amount=body.transaction.amount_inr,
                     mcc=mcc, channel=channel, session_id=body.session_id, txn_id=None, events=body.events,
                     session_meta=body.session_meta, agent_ctx=ctx, models=MODELS)
    store.save_decision(d["decision_id"], body.session_id, None, d)
    await hub.publish("decision", {"decision": d, "txn": None, "source": "api"})
    return {k: d[k] for k in ("session_id", "agent_class", "trust_score", "action", "reason_codes", "latency_ms")} | {
        "decision_id": d["decision_id"], "p_fraud": d["p_fraud"], "model": d["model"]}


@app.get("/sutradhar/panel", response_class=HTMLResponse, include_in_schema=False)
async def panel(request: Request, compact: int = 0):
    return templates.TemplateResponse(request, "panel.html", {"request": request, "compact": bool(compact), "nav": "console"})


@app.get("/sutradhar/api/decisions", tags=["sutradhar"])
async def recent_decisions(limit: int = 30):
    return {"decisions": store.recent_decisions(min(limit, 200)), "holds": store.held_txns()}


@app.post("/sutradhar/api/holds/{tid}/{verdict}", tags=["sutradhar"])
async def resolve_hold(tid: str, verdict: str):
    """Analyst decision on a held payment (demo: no analyst login)."""
    t = store.txn(tid)
    if not t or t["status"] != "held" or verdict not in ("release", "reject"):
        raise HTTPException(404, "No such held payment.")
    if verdict == "release":
        await settle(tid)
    else:
        store.set_txn(tid, "rejected")
    t = store.txn(tid)
    await hub.publish("txn", {"txn": t, "via": "analyst"})
    await hub.publish("ledger", {"principal_id": t["principal_id"]})
    return {"txn": t}


@app.websocket("/sutradhar/ws")
async def ws(websocket: WebSocket):
    await websocket.accept()
    hub.clients.add(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        hub.clients.discard(websocket)


# --------------------------------------------------------------------------- live demo
@app.get("/demo", response_class=HTMLResponse, include_in_schema=False)
async def demo_page(request: Request):
    return templates.TemplateResponse(request, "demo.html", {"request": request, "scenarios": demo_agents.SCENARIOS})


@app.get("/demo/ledger", response_class=HTMLResponse, include_in_schema=False)
async def demo_ledger(request: Request):
    return templates.TemplateResponse(request, "ledger.html", {"request": request})


@app.get("/demo/api/ledger", include_in_schema=False)
async def demo_ledger_data():
    agents = {a["kid"]: a["name"] for a in store.agents()}
    out = []
    for u in store._all("SELECT id FROM principals WHERE kind='customer' ORDER BY created_at LIMIT 4"):
        p = store.principal(u["id"])
        txns = [t for t in store.txns_for(p["id"], 60) if t["created_at"] > time.time() - 86400][:12]
        for t in txns:
            t["agent"] = agents.get(t["agent_kid"])
        out.append({"name": p["display_name"], "account": "XXXX" + p["account_no"][-4:], "balance": p["balance"], "txns": txns})
    return {"accounts": out}


@app.post("/demo/api/run/{scenario}", include_in_schema=False)
async def demo_run(scenario: str):
    if scenario not in demo_agents.SCENARIOS:
        raise HTTPException(404, "unknown scenario")

    async def log(sc: str, level: str, text: str) -> None:
        await hub.publish("agent_log", {"scenario": sc, "level": level, "text": text, "ts": time.time()})

    async def go():
        try:
            await demo_agents.run(scenario, app, log)
        except Exception as exc:  # surface failures in the console rather than losing them
            await log(scenario, "error", f"{type(exc).__name__}: {exc}")

    asyncio.create_task(go())
    return {"started": scenario}


# --------------------------------------------------------------------------- agent reputation console and kill switch
@app.get("/sutradhar/agents", response_class=HTMLResponse, include_in_schema=False)
async def agents_console(request: Request):
    return templates.TemplateResponse(request, "agents_console.html", {"request": request, "nav": "agents"})


@app.get("/sutradhar/api/agents", tags=["sutradhar"])
async def agents_data():
    out = []
    for a in store.agents():
        st = store.agent_status(a["kid"])
        out.append({"kid": a["kid"], "name": a["name"], "operator": a["operator"], "type": a["agent_type"],
                    "status": st["status"], "reason": st["reason"], "since": st["ts"],
                    "day": store.agent_stats(a["kid"]), "week": store.agent_stats(a["kid"], time.time() - 7 * 86400),
                    "mandates": len(store.mandates_for_agent(a["kid"]))})
    return {"agents": out, "rule": QUARANTINE_RULE}


@app.post("/sutradhar/api/agents/{kid}/{verb}", tags=["sutradhar"])
async def agent_kill_switch(kid: str, verb: str):
    """Bank-wide control over one agent key: quarantine (every payment needs the customer's
    confirmation), revoke (every payment is blocked) or restore."""
    a = store.agent(kid)
    if not a or verb not in ("quarantine", "revoke", "restore"):
        raise HTTPException(404, "Unknown agent or action.")
    status = {"quarantine": "quarantined", "revoke": "revoked", "restore": "active"}[verb]
    store.set_agent_status(kid, status, "manual: bank fraud team")
    await hub.publish("quarantine", {"agent": a["name"], "kid": kid, "reason": f"{status} by the bank fraud team", "status": status})
    return {"kid": kid, "status": status}


# --------------------------------------------------------------------------- case file (F14 explanations, replay, counterfactuals)
@app.get("/sutradhar/case/{did}", response_class=HTMLResponse, include_in_schema=False)
async def case_file(request: Request, did: str):
    if did == "latest":
        recent = store.recent_decisions(1)
        if not recent:
            raise HTTPException(404, "No decisions yet.")
        return RedirectResponse(f"/sutradhar/case/{recent[0]['decision_id']}", status_code=303)
    d = store.decision(did)
    if not d:
        raise HTTPException(404, "No such decision.")
    return templates.TemplateResponse(request, "case.html", {"request": request, "d": d, "nav": "case"})


@app.get("/sutradhar/api/case/{did}", tags=["sutradhar"])
async def case_data(did: str):
    d = store.decision(did)
    if not d:
        raise HTTPException(404, "No such decision.")
    events = store.events(d["session_id"], 20000) if d.get("session_id") else []
    return {"decision": d, "events": events, "counterfactuals": counterfactuals(d),
            "amount_sweep": amount_sweep(d), "txn": store.txn(d["txn_id"]) if d.get("txn_id") else None}


# What a decision would have been had one fact been different: the edited features go back through
# the model, the expert-rule floor (minus the codes the edit removes) and scorer.policy's safety floors.
# Hard cryptographic failures (C0) are proof, so they get no counterfactuals.
CF_EDITS = [
    ("lookalike", 0.0, "the payee had not looked like a trusted payee"),
    ("name_mismatch", 0.0, "the payee's registered name matched"),
    ("within_mandate", 1.0, "a signed mandate covered the payment"),
    ("new_payee", 0.0, "the account had paid this payee before"),
    ("fan_in_24h", 0.0, "the payee had no fan-in from unrelated accounts"),
    ("key_principals_same_payee", 0.0, "the agent key had not paid this payee for other accounts"),
    ("fp_principals_24h", 0.0, "the device had not been used by other accounts"),
    ("onboarding_fp_cluster", 0.0, "no other sign-ups came from this device"),
    ("agent_quarantined", 0.0, "the agent key had not been quarantined"),
    ("fresh_mandate_high_value", 0.0, "the mandate had been signed days earlier"),
    ("payee_added_recent", 0.0, "the payee had not been added today"),
    ("unusual_hour", 0.0, "the payment came at the account's usual hour"),
]


def _p_for(x: dict) -> float | None:
    if not MODELS.ready:
        return None
    from types import SimpleNamespace
    return MODELS.fraud_probability(SimpleNamespace(x=x))[0]


# Which deterministic reason codes disappear when a fact is changed (for the expert-rule floor).
CF_CODES = {"lookalike": {"P1"}, "name_mismatch": {"P2"}, "new_payee": {"P4", "P5", "K2"}, "fan_in_24h": {"P3"},
            "key_principals_same_payee": {"K1"}, "fp_principals_24h": {"K1"}, "onboarding_fp_cluster": {"K3"},
            "agent_quarantined": {"K4"}, "fresh_mandate_high_value": {"P5", "K2"}, "payee_added_recent": {"K2"},
            "within_mandate": {f"M{i}" for i in range(0, 9)}, **{f"m{i}": {f"M{i}"} for i in range(1, 9)}}


def _p_with_rules(x: dict, codes: list[str]) -> float:
    p = _p_for(x)
    det = [("P4s" if c == "P4" and x.get("saved_payee") else c) for c in codes
           if c[0] in "MPK" and scorer.WEIGHTS.get(c, 0) > 0]
    return max(p, scorer.rules_probability(det)) if det else p


def _policy_for(d: dict, p: float, codes: list[str], **over) -> str:
    """Run the live policy (cost argmin + safety floors) on a what-if version of decision d."""
    a = d["channels"]["actor"]
    args = dict(hard=False, codes=[c for c in codes if (c[0] in "MPKI" and scorer.WEIGHTS.get(c, 0) > 0) or c[0] == "A"],
                channel=d["channel"], kind=d.get("kind", "payment"),
                actor_class=a.get("class") if d["channel"] == "browser" else "llm_agent",
                ood=a.get("ood"), prediction_set=a.get("prediction_set"),
                mandate_ok=d["channels"]["authority"].get("status") == "within_mandate",
                quarantined=bool((d.get("features") or {}).get("agent_quarantined")),
                paid_before=bool(d["channels"]["intent"].get("previous_payments")))
    args.update(over)
    amount = d["amount_inr"] or (25_000 if d.get("kind") == "onboarding" else 0.0)
    return scorer.policy(p, amount, **args)[0]


def counterfactuals(d: dict) -> list[dict]:
    """What the decision would have been had one fact been different, through the same model,
    expert-rule floor and safety floors as the live decision. Hard failures have none."""
    x = dict(d.get("features") or {})
    if not x or not MODELS.ready or any(r.startswith("C0") for r in d["reason_codes"]):
        return []
    codes = [r.split(":")[0] for r in d["reason_codes"]]
    base = _p_with_rules(x, codes)
    out = []
    edits = list(CF_EDITS) + [(f"m{i}", 0.0, f"mandate clause M{i} had passed") for i in range(1, 9)]
    if d["channel"] == "browser":
        edits.append(("__human", None, "the session had behaved like a typical human"))
    for name, val, text in edits:
        x2, over = dict(x), {}
        if name == "__human":
            if (x.get("p_human") or 0) > 0.9 and not any(c[0] == "A" for c in codes):
                continue
            x2.update(p_human=1.0, p_bot=0.0, p_agent=0.0, actor_ood=0.0)
            over = dict(actor_class="human", ood=None, prediction_set=["human"])
        else:
            if x.get(name) in (None, val):
                continue
            x2[name] = val
            if name == "within_mandate":
                x2.update({f"m{i}": 0.0 for i in range(1, 9)}, has_mandate=1.0)
                over = dict(mandate_ok=True)
            if name == "new_payee":
                over = dict(paid_before=True)
            if name == "agent_quarantined":
                over = dict(quarantined=False)
        kept = [c for c in codes if c not in CF_CODES.get(name, set()) and not (name == "__human" and c[0] == "A")]
        p = _p_with_rules(x2, kept)
        act = _policy_for(d, p, kept, **over)
        out.append({"if": text, "feature": name, "p_fraud": round(p, 5), "delta": round(p - base, 5), "action": act,
                    "changes": act != d["action"]})
    out.sort(key=lambda r: (not r["changes"], -abs(r["delta"])))
    return out[:8]


def amount_sweep(d: dict) -> list[dict]:
    p = d["p_fraud"]
    return [{"amount": a, "action": decision_mod.choose(p, a)[0]} for a in (100, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000)]


# --------------------------------------------------------------------------- impact dashboard
RESULTS = config.ROOT / "results" / "results.json"


@app.get("/sutradhar/impact", response_class=HTMLResponse, include_in_schema=False)
async def impact_page(request: Request):
    return templates.TemplateResponse(request, "impact.html", {"request": request, "nav": "impact"})


@app.get("/sutradhar/api/impact", tags=["sutradhar"])
async def impact_data():
    ds = [d for d in store.recent_decisions(2000) if d.get("kind", "payment") == "payment" and d.get("amount_inr")]
    by_action = {a: 0 for a in config.ACTIONS}
    by_class: dict[str, int] = {}
    saved = intercepted = friction = 0.0
    lat = []
    for d in ds:
        by_action[d["action"]] = by_action.get(d["action"], 0) + 1
        by_class[d["agent_class"]] = by_class.get(d["agent_class"], 0) + 1
        ec = d.get("expected_costs") or {}
        if ec:
            saved += ec.get("allow", 0) - ec.get(d["action"], 0)
        if d["action"] in ("hold", "block"):
            intercepted += d["amount_inr"]
        if d["action"] != "allow" and d["p_fraud"] < 0.01:
            friction += 1
        lat.append(d.get("latency_ms") or 0)
    lat.sort()
    offline = json.loads(RESULTS.read_text(encoding="utf-8")) if RESULTS.exists() else None
    agents = [{"name": a["name"], **store.agent_status(a["kid"])} for a in store.agents()]
    return {
        "live": {"decisions": len(ds), "by_action": by_action, "by_class": by_class,
                 "expected_cost_saved_inr": round(saved, 2), "amount_intercepted_inr": round(intercepted, 2),
                 "low_risk_friction": int(friction),
                 "latency_p50_ms": lat[len(lat) // 2] if lat else None,
                 "latency_p95_ms": lat[int(len(lat) * 0.95)] if lat else None,
                 "agents": agents, "model": MODELS.version},
        "offline": offline,
    }


# --------------------------------------------------------------------------- Attack Lab
LAB = {"attempts": 0, "through": 0, "last_request": None, "log": []}


@app.get("/demo/lab", response_class=HTMLResponse, include_in_schema=False)
async def lab_page(request: Request):
    return templates.TemplateResponse(request, "lab.html", {"request": request, "nav": "lab"})


class LabIn(BaseModel):
    signer: str = "pantrypal"          # pantrypal | shadowcart | forged | unsigned
    mandate: str = "valid"             # valid | none | tampered | forged
    vpa: str = "freshmart@examplebank"
    amount: float = Field(default=1850, gt=0, le=1_000_000)
    mcc: str = "5411"
    on_behalf_of: str = "asha"
    replay: bool = False
    tamper_body: bool = False


@app.post("/demo/api/lab", include_in_schema=False)
async def lab_attack(body: LabIn):
    """Judges compose an attack; it is sent to the bank's real agent API exactly as an agent would."""
    import httpx
    from .demo.agents import Agent
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url=f"http://{config.BANK_AUTHORITY}", timeout=20) as client:
        pantry = Agent("pantrypal", client)
        if body.replay and LAB["last_request"]:
            r = LAB["last_request"]
            resp = await client.request(r["method"], r["path"], content=r["body"], headers=r["headers"])
        else:
            token = None
            asha = store.principal_by_username(body.on_behalf_of)
            if asha and body.mandate != "none":
                ms = [m for m in store.mandates_for_principal(asha["id"]) if not m["revoked"] and m["agent_kid"] == pantry.kid]
                ms = [m for m in ms if "freshmart@examplebank" in [p["vpa"] for p in m["payload"]["payees"]]] or ms
                token = ms[-1]["jws"] if ms else None
            if token and body.mandate == "tampered":
                h, pl, sg = token.split(".")
                payload = jws.decode_unverified(token)[1]
                payload["max_per_txn_inr"] = 1_000_000
                payload["payees"].append({"vpa": body.vpa.strip().lower()})
                token = h + "." + keys.b64u(json.dumps(payload, separators=(",", ":")).encode()) + "." + sg
            if token and body.mandate == "forged":
                payload = jws.decode_unverified(token)[1]
                payload.update(max_per_txn_inr=1_000_000, payees=[{"vpa": body.vpa.strip().lower()}], mcc=[body.mcc])
                fk = keys.generate()
                token = jws.sign_compact(payload, fk, keys.thumbprint(keys.public_jwk(fk)))
            req = {"vpa": body.vpa.strip(), "amount": body.amount, "mcc": body.mcc, "memo": "Attack Lab",
                   "on_behalf_of": body.on_behalf_of}
            raw = json.dumps(req).encode()
            headers = {"Content-Type": "application/json"}
            if token:
                headers[httpsig.MANDATE_HEADER] = token
            if body.signer in ("pantrypal", "shadowcart", "forged"):
                if body.signer == "forged":
                    k = keys.generate()
                    kid = keys.thumbprint(keys.public_jwk(k))
                    sa = "https://pantrypal.example/.well-known/http-message-signatures-directory"
                else:
                    ag = Agent(body.signer, client)
                    k, kid, sa = ag.key, ag.kid, ag.directory
                headers.update(httpsig.sign_request(method="POST", authority=config.BANK_AUTHORITY, path="/api/agent/payments",
                                                    headers=headers, body=raw, key=k, keyid=kid, signature_agent=sa))
            if body.tamper_body:
                req["amount"] = body.amount * 10
                raw = json.dumps(req).encode()
            LAB["last_request"] = {"method": "POST", "path": "/api/agent/payments", "headers": headers, "body": raw}
            resp = await client.request("POST", "/api/agent/payments", content=raw, headers=headers)
    LAB["attempts"] += 1
    agent_view = {"http": resp.status_code}
    try:
        agent_view.update(resp.json())
    except ValueError:
        pass
    d = None
    if agent_view.get("txn_id"):
        t = store.txn(agent_view["txn_id"])
        d = store.decision(t["decision_id"]) if t and t.get("decision_id") else None
    covered = bool(d and d["channels"]["authority"].get("status") == "within_mandate")
    through = bool(d and d["action"] == "allow" and not covered)
    LAB["through"] += int(through)
    entry = {"n": LAB["attempts"], "setup": body.model_dump(), "agent_sees": agent_view,
             "action": d["action"] if d else ("rejected" if resp.status_code >= 400 else "?"),
             "decision_id": d["decision_id"] if d else None, "covered": covered, "through": through,
             "codes": [c.split(":")[0] for c in d["reason_codes"]] if d else []}
    LAB["log"].insert(0, entry)
    del LAB["log"][30:]
    return {"entry": entry, "score": {"attempts": LAB["attempts"], "through": LAB["through"]},
            "decision": d}


@app.get("/demo/api/lab", include_in_schema=False)
async def lab_state():
    return {"score": {"attempts": LAB["attempts"], "through": LAB["through"]}, "log": LAB["log"]}


# --------------------------------------------------------------------------- pitch mode and reset
@app.get("/pitch", response_class=HTMLResponse, include_in_schema=False)
async def pitch_page(request: Request):
    return templates.TemplateResponse(request, "pitch.html", {"request": request, "scenarios": demo_agents.SCENARIOS})


@app.post("/demo/api/reset", include_in_schema=False)
async def demo_reset():
    """Fresh demo world between rehearsals: reseeds the database, clears the Attack Lab."""
    global store
    store.db.close()
    store = seed(reset=True)
    app.state.store = store
    demo_agents._last_request = None
    LAB.update(attempts=0, through=0, last_request=None, log=[])
    await hub.publish("reset", {})
    return {"ok": True}
