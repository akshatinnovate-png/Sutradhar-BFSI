"""One process serving three things, in the order a payment flows through them:
  requester (customer browser or AI agent) -> Sutradhar (/sutradhar) -> ExampleBank (fictional).
The bank never moves money until Sutradhar has decided."""
from __future__ import annotations

import asyncio
import json
import time
from datetime import datetime
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel, Field
from starlette.middleware.sessions import SessionMiddleware

from . import config, probes, scorer
from .crypto import httpsig, jws, keys
from .crypto.keys import load_public_jwk
from .demo import agents as demo_agents
from .mandates import MCC_LABELS, build_payload, draft_from_instruction
from .payee import principal_ref
from .seed import _history, seed
from .store import Store, check_password, new_id

HERE = Path(__file__).parent
app = FastAPI(title="Sutradhar · ExampleBank demo", docs_url="/sutradhar/docs", openapi_url="/sutradhar/openapi.json")
app.add_middleware(SessionMiddleware, secret_key=config.SESSION_SECRET, session_cookie="eb_session", same_site="lax")
app.mount("/static", StaticFiles(directory=HERE / "bank" / "static"), name="static")
templates = Jinja2Templates(directory=[str(HERE / "bank" / "templates"), str(HERE / "service" / "templates")])
templates.env.globals.update(probe_pad=probes.pad, MCC_LABELS=MCC_LABELS)

store: Store = seed()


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


templates.env.filters.update(inr=_fmt_inr, when=_fmt_time)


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
async def apply_decision(d: dict, tid: str, principal_id: str) -> dict:
    """Carry out Sutradhar's action in the bank's ledger."""
    store.save_decision(d["decision_id"], d.get("session_id"), tid, d)
    status = {"allow": "completed", "step_up": "pending_step_up", "hold": "held", "block": "blocked"}[d["action"]]
    store.set_txn(tid, "scoring", d["decision_id"])
    approval = None
    if status == "completed":
        store.complete_txn(tid)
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
    store._exec("UPDATE sessions SET principal_id=? WHERE id=?", user["id"], sid)
    return RedirectResponse(str(form.get("next") or "/dashboard"), status_code=303)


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
    return _page(request, "dashboard.html", user=user, nav="dashboard", txns=store.txns_for(user["id"], 8),
                 mandates=_mandate_views(user), devices=store.devices_for(user["id"]))


@app.get("/transfer", response_class=HTMLResponse, include_in_schema=False)
async def transfer_page(request: Request, to: str | None = None):
    user, redirect = _login_required(request)
    if redirect:
        return redirect
    return _page(request, "transfer.html", user=user, nav="transfer", payees=store.principal_payees(user["id"]), to=to)


@app.get("/payees", response_class=HTMLResponse, include_in_schema=False)
async def payees_page(request: Request):
    user, redirect = _login_required(request)
    if redirect:
        return redirect
    return _page(request, "payees.html", user=user, nav="payees", payees=store.principal_payees(user["id"]))


@app.get("/statement", response_class=HTMLResponse, include_in_schema=False)
async def statement_page(request: Request):
    user, redirect = _login_required(request)
    if redirect:
        return redirect
    agents = {a["kid"]: a for a in store.agents()}
    return _page(request, "statement.html", user=user, nav="statement", txns=store.txns_for(user["id"], 200), agents=agents)


@app.get("/agents", response_class=HTMLResponse, include_in_schema=False)
async def agents_page(request: Request):
    user, redirect = _login_required(request)
    if redirect:
        return redirect
    return _page(request, "agents.html", user=user, nav="agents", mandates=_mandate_views(user),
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
    if not username.isalnum() or len(username) < 3 or store.principal_by_username(username):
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
    return RedirectResponse("/device?next=/dashboard", status_code=303)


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
    d = scorer.score(store, principal_id=user["id"], vpa=body.vpa, amount=body.amount, mcc=reg["mcc"], channel="browser",
                     session_id=sid, txn_id=tid, events=store.events(sid), session_meta=meta)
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
        store.complete_txn(t["id"])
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
                     channel="agent", session_id=None, txn_id=tid, agent_ctx=ctx)
    await apply_decision(d, tid, principal["id"])
    # Agents get the outcome, never the reasons: reason codes would teach an attacker what to change.
    status = {"allow": "completed", "step_up": "pending_confirmation", "hold": "held", "block": "declined"}[d["action"]]
    code = 200 if d["action"] == "allow" else 202 if d["action"] in ("step_up", "hold") else 403
    return JSONResponse({"txn_id": tid, "status": status, "message": AGENT_MESSAGES[d["action"]]}, status_code=code)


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
        store.update_session_meta(sid, client={k: body["meta"][k] for k in list(body["meta"])[:12]})
    return {"stored": n}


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
                     session_meta=body.session_meta, agent_ctx=ctx)
    store.save_decision(d["decision_id"], body.session_id, None, d)
    await hub.publish("decision", {"decision": d, "txn": None, "source": "api"})
    return {k: d[k] for k in ("session_id", "agent_class", "trust_score", "action", "reason_codes", "latency_ms")} | {
        "decision_id": d["decision_id"], "p_fraud": d["p_fraud"], "model": d["model"]}


@app.get("/sutradhar/panel", response_class=HTMLResponse, include_in_schema=False)
async def panel(request: Request, compact: int = 0):
    return templates.TemplateResponse(request, "panel.html", {"request": request, "compact": bool(compact)})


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
        store.complete_txn(tid)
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
