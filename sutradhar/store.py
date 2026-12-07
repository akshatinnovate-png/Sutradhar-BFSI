"""SQLite-backed state: the bank's ledger plus Sutradhar's feature store (principal
profiles, payee fan-in, nonce store, agent key directory, mandates, decisions)."""
from __future__ import annotations

import hashlib
import json
import os
import secrets
import sqlite3
import threading
import time
from pathlib import Path

from . import config
from .crypto.keys import load_public_jwk, thumbprint

SCHEMA = """
CREATE TABLE IF NOT EXISTS principals (
  id TEXT PRIMARY KEY, username TEXT UNIQUE, pw_hash TEXT, display_name TEXT,
  account_no TEXT UNIQUE, balance REAL, kind TEXT DEFAULT 'customer', meta TEXT, created_at REAL);
CREATE TABLE IF NOT EXISTS devices (
  kid TEXT PRIMARY KEY, principal_id TEXT, jwk TEXT, label TEXT, created_at REAL, revoked INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS agents (
  kid TEXT PRIMARY KEY, name TEXT, operator TEXT, agent_type TEXT, jwk TEXT,
  directory_url TEXT, description TEXT, created_at REAL);
CREATE TABLE IF NOT EXISTS payees (
  vpa TEXT PRIMARY KEY, registered_name TEXT, mcc TEXT, created_at REAL);
CREATE TABLE IF NOT EXISTS principal_payees (
  principal_id TEXT, vpa TEXT, nickname TEXT, added_at REAL, PRIMARY KEY (principal_id, vpa));
CREATE TABLE IF NOT EXISTS pending_mandates (
  jti TEXT PRIMARY KEY, principal_id TEXT, payload TEXT, created_at REAL);
CREATE TABLE IF NOT EXISTS mandates (
  jti TEXT PRIMARY KEY, principal_id TEXT, agent_kid TEXT, jws TEXT, payload TEXT,
  device_kid TEXT, created_at REAL, revoked INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS nonces (nonce TEXT PRIMARY KEY, kind TEXT, expires REAL);
CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY, principal_id TEXT, channel TEXT, agent_kid TEXT, mandate_jti TEXT,
  vpa TEXT, payee_hash TEXT, amount REAL, mcc TEXT, memo TEXT, status TEXT,
  decision_id TEXT, created_at REAL, updated_at REAL);
CREATE INDEX IF NOT EXISTS tx_principal ON transactions(principal_id, created_at);
CREATE INDEX IF NOT EXISTS tx_payee ON transactions(payee_hash, created_at);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY, principal_id TEXT, kind TEXT, meta TEXT, created_at REAL);
CREATE TABLE IF NOT EXISTS events (session_id TEXT, seq INTEGER, body TEXT);
CREATE INDEX IF NOT EXISTS ev_session ON events(session_id, seq);
CREATE TABLE IF NOT EXISTS decisions (
  id TEXT PRIMARY KEY, session_id TEXT, txn_id TEXT, body TEXT, created_at REAL);
CREATE TABLE IF NOT EXISTS agent_ledger (
  agent_kid TEXT, principal_id TEXT, decision_id TEXT, action TEXT, violation INTEGER, payee_hash TEXT, ts REAL);
CREATE INDEX IF NOT EXISTS ledger_kid ON agent_ledger(agent_kid, ts);
CREATE TABLE IF NOT EXISTS agent_status (agent_kid TEXT PRIMARY KEY, status TEXT, reason TEXT, ts REAL);
CREATE TABLE IF NOT EXISTS fingerprints (fp TEXT, session_id TEXT, principal_id TEXT, kind TEXT, ts REAL);
CREATE INDEX IF NOT EXISTS fp_idx ON fingerprints(fp, ts);
CREATE TABLE IF NOT EXISTS approvals (
  id TEXT PRIMARY KEY, txn_id TEXT, principal_id TEXT, challenge TEXT, status TEXT,
  created_at REAL, resolved_at REAL);
"""

ACTIVE_TX = ("completed", "pending_step_up", "held")


def new_id(prefix: str) -> str:
    return f"{prefix}-{secrets.token_hex(5)}"


def hash_password(password: str, salt: bytes | None = None) -> str:
    salt = salt or os.urandom(16)
    dk = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)
    return salt.hex() + ":" + dk.hex()


def check_password(password: str, stored: str) -> bool:
    salt, dk = stored.split(":")
    return secrets.compare_digest(hash_password(password, bytes.fromhex(salt)), stored)


UPI_DOMAIN = "examplebank"
P2P_MCC = "P2P"  # payee category for a person rather than a merchant


def upi_id(username: str) -> str:
    return f"{username.strip().lower()}@{UPI_DOMAIN}"


class Store:
    def __init__(self, path: Path | str = config.DB_PATH):
        path = Path(path)
        path.parent.mkdir(parents=True, exist_ok=True)
        self.db = sqlite3.connect(path, check_same_thread=False, isolation_level=None)
        self.db.row_factory = sqlite3.Row
        self.db.execute("PRAGMA journal_mode=WAL")
        self.db.executescript(SCHEMA)
        self.lock = threading.RLock()

    # -- helpers -------------------------------------------------------------
    def _one(self, sql: str, *args) -> dict | None:
        with self.lock:
            row = self.db.execute(sql, args).fetchone()
        return dict(row) if row else None

    def _all(self, sql: str, *args) -> list[dict]:
        with self.lock:
            return [dict(r) for r in self.db.execute(sql, args).fetchall()]

    def _exec(self, sql: str, *args) -> None:
        with self.lock:
            self.db.execute(sql, args)

    # -- principals ----------------------------------------------------------
    def create_principal(self, username: str, password: str, display_name: str, balance: float,
                         kind: str = "customer", meta: dict | None = None) -> dict:
        pid = new_id("p")
        account_no = "50" + "".join(secrets.choice("0123456789") for _ in range(12))
        self._exec("INSERT INTO principals VALUES (?,?,?,?,?,?,?,?,?)", pid, username,
                   hash_password(password), display_name, account_no, balance, kind,
                   json.dumps(meta or {}), time.time())
        if kind == "customer":  # a UPI ID of their own, so other customers can pay them
            self.add_payee(upi_id(username), display_name, P2P_MCC)
        return self.principal(pid)

    def principal(self, pid: str) -> dict | None:
        return self._one("SELECT * FROM principals WHERE id=?", pid)

    def principal_by_username(self, username: str) -> dict | None:
        return self._one("SELECT * FROM principals WHERE username=?", username.strip().lower())

    def principal_by_vpa(self, vpa: str) -> dict | None:
        """The customer a UPI ID belongs to, or None for merchants and unknown IDs."""
        vpa = vpa.strip().lower()
        reg = self.payee(vpa)
        if not reg or reg["mcc"] != P2P_MCC or not vpa.endswith("@" + UPI_DOMAIN):
            return None
        p = self.principal_by_username(vpa.rsplit("@", 1)[0])
        return p if p and p["kind"] == "customer" else None

    def incoming_for(self, pid: str, limit: int = 50) -> list[dict]:
        """Completed payments other customers sent to this customer."""
        p = self.principal(pid)
        if not p:
            return []
        return self._all("SELECT t.*, s.display_name AS from_name FROM transactions t JOIN principals s ON s.id = t.principal_id "
                         "WHERE t.vpa=? AND t.status='completed' AND t.principal_id != ? ORDER BY t.updated_at DESC LIMIT ?",
                         upi_id(p["username"]), pid, limit)

    def adjust_balance(self, pid: str, delta: float) -> None:
        self._exec("UPDATE principals SET balance = balance + ? WHERE id=?", delta, pid)

    # -- devices (principal signing keys, F7) ---------------------------------
    def add_device(self, principal_id: str, jwk: dict, label: str) -> str:
        load_public_jwk(jwk)  # validates
        kid = thumbprint(jwk)
        self._exec("INSERT OR REPLACE INTO devices VALUES (?,?,?,?,?,0)", kid, principal_id,
                   json.dumps(jwk), label, time.time())
        return kid

    def device(self, kid: str) -> dict | None:
        d = self._one("SELECT * FROM devices WHERE kid=? AND revoked=0", kid)
        if d:
            d["jwk"] = json.loads(d["jwk"])
        return d

    def devices_for(self, principal_id: str) -> list[dict]:
        return self._all("SELECT kid,label,created_at FROM devices WHERE principal_id=? AND revoked=0 ORDER BY created_at", principal_id)

    # -- agent key directory (F6) --------------------------------------------
    def add_agent(self, name: str, operator: str, agent_type: str, jwk: dict, directory_url: str,
                  description: str = "") -> str:
        load_public_jwk(jwk)
        kid = thumbprint(jwk)
        self._exec("INSERT OR REPLACE INTO agents VALUES (?,?,?,?,?,?,?,?)", kid, name, operator,
                   agent_type, json.dumps(jwk), directory_url, description, time.time())
        return kid

    def agent(self, kid: str) -> dict | None:
        a = self._one("SELECT * FROM agents WHERE kid=?", kid)
        if a:
            a["jwk"] = json.loads(a["jwk"])
        return a

    def agents(self) -> list[dict]:
        return self._all("SELECT kid,name,operator,agent_type,directory_url,description FROM agents ORDER BY name")

    # -- payee registry and principal payees ---------------------------------
    def add_payee(self, vpa: str, registered_name: str, mcc: str) -> None:
        self._exec("INSERT OR IGNORE INTO payees VALUES (?,?,?,?)", vpa.lower(), registered_name, mcc, time.time())

    def payee(self, vpa: str) -> dict | None:
        return self._one("SELECT * FROM payees WHERE vpa=?", vpa.strip().lower())

    def add_principal_payee(self, pid: str, vpa: str, nickname: str, at: float | None = None) -> None:
        self._exec("INSERT OR IGNORE INTO principal_payees VALUES (?,?,?,?)", pid, vpa.lower(), nickname,
                   time.time() if at is None else at)

    def principal_payees(self, pid: str) -> list[dict]:
        return self._all(
            "SELECT pp.vpa, pp.nickname, pp.added_at, p.registered_name, p.mcc FROM principal_payees pp "
            "LEFT JOIN payees p ON p.vpa = pp.vpa WHERE pp.principal_id=? ORDER BY pp.nickname", pid)

    def principal_payee(self, pid: str, vpa: str) -> dict | None:
        return self._one("SELECT * FROM principal_payees WHERE principal_id=? AND vpa=?", pid, vpa.lower())

    # -- mandates ------------------------------------------------------------
    def put_pending_mandate(self, jti: str, pid: str, payload: dict) -> None:
        self._exec("INSERT OR REPLACE INTO pending_mandates VALUES (?,?,?,?)", jti, pid, json.dumps(payload), time.time())

    def pop_pending_mandate(self, jti: str, pid: str) -> dict | None:
        row = self._one("SELECT * FROM pending_mandates WHERE jti=? AND principal_id=?", jti, pid)
        if row:
            self._exec("DELETE FROM pending_mandates WHERE jti=?", jti)
            return json.loads(row["payload"])
        return None

    def save_mandate(self, jti: str, pid: str, agent_kid: str, jws: str, payload: dict, device_kid: str) -> None:
        self._exec("INSERT INTO mandates VALUES (?,?,?,?,?,?,?,0)", jti, pid, agent_kid, jws,
                   json.dumps(payload), device_kid, time.time())

    def mandate(self, jti: str) -> dict | None:
        m = self._one("SELECT * FROM mandates WHERE jti=?", jti)
        if m:
            m["payload"] = json.loads(m["payload"])
        return m

    def mandates_for_principal(self, pid: str) -> list[dict]:
        rows = self._all("SELECT * FROM mandates WHERE principal_id=? ORDER BY created_at DESC", pid)
        for r in rows:
            r["payload"] = json.loads(r["payload"])
        return rows

    def mandates_for_agent(self, agent_kid: str) -> list[dict]:
        rows = self._all("SELECT jti, principal_id, jws, created_at FROM mandates WHERE agent_kid=? AND revoked=0 ORDER BY created_at DESC", agent_kid)
        return rows

    def revoke_mandate(self, jti: str, pid: str) -> None:
        self._exec("UPDATE mandates SET revoked=1 WHERE jti=? AND principal_id=?", jti, pid)

    def mandate_spend(self, jti: str) -> list[tuple[float, float]]:
        return [(r["created_at"], r["amount"]) for r in self._all(
            f"SELECT created_at, amount FROM transactions WHERE mandate_jti=? AND status IN {ACTIVE_TX}", jti)]

    # -- nonces (replay protection) -------------------------------------------
    def consume_nonce(self, nonce: str, kind: str, expires: float) -> bool:
        with self.lock:
            self.db.execute("DELETE FROM nonces WHERE expires < ?", (time.time() - 3600,))
            cur = self.db.execute("INSERT OR IGNORE INTO nonces VALUES (?,?,?)", (f"{kind}:{nonce}", kind, expires))
            return cur.rowcount == 1

    # -- transactions --------------------------------------------------------
    def create_txn(self, *, principal_id: str, channel: str, vpa: str, amount: float, mcc: str | None,
                   memo: str = "", agent_kid: str | None = None, mandate_jti: str | None = None,
                   status: str = "scoring", created_at: float | None = None) -> str:
        from .payee import hash_id
        tid = new_id("t")
        ts = created_at or time.time()
        self._exec("INSERT INTO transactions VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)", tid, principal_id, channel,
                   agent_kid, mandate_jti, vpa.lower(), hash_id(vpa), amount, mcc, memo, status, None, ts, ts)
        return tid

    def txn(self, tid: str) -> dict | None:
        return self._one("SELECT * FROM transactions WHERE id=?", tid)

    def set_txn(self, tid: str, status: str, decision_id: str | None = None) -> None:
        if decision_id:
            self._exec("UPDATE transactions SET status=?, decision_id=?, updated_at=? WHERE id=?", status, decision_id, time.time(), tid)
        else:
            self._exec("UPDATE transactions SET status=?, updated_at=? WHERE id=?", status, time.time(), tid)

    def complete_txn(self, tid: str) -> dict | None:
        """Move the money. Returns the receiving customer when the payee is one of ours."""
        t = self.txn(tid)
        if t and t["status"] != "completed":
            self.set_txn(tid, "completed")
            self.adjust_balance(t["principal_id"], -t["amount"])
            to = self.principal_by_vpa(t["vpa"])
            if to and to["id"] != t["principal_id"]:
                self.adjust_balance(to["id"], t["amount"])
                return to
        return None

    def txns_for(self, pid: str, limit: int = 50) -> list[dict]:
        return self._all("SELECT * FROM transactions WHERE principal_id=? ORDER BY created_at DESC LIMIT ?", pid, limit)

    def history(self, pid: str, exclude: str | None = None) -> list[dict]:
        return self._all("SELECT vpa, amount, mcc, created_at FROM transactions WHERE principal_id=? AND status='completed' AND id != ?",
                         pid, exclude or "")

    def fan_in(self, vpa: str, since: float, exclude_principal: str) -> int:
        from .payee import hash_id
        row = self._one(
            f"SELECT COUNT(DISTINCT principal_id) AS n FROM transactions WHERE payee_hash=? AND created_at>=? "
            f"AND principal_id != ? AND status IN {ACTIVE_TX + ('blocked',)}", hash_id(vpa), since, exclude_principal)
        return int(row["n"]) if row else 0

    # -- sessions and events -------------------------------------------------
    def create_session(self, sid: str, principal_id: str | None, kind: str, meta: dict) -> None:
        self._exec("INSERT OR REPLACE INTO sessions VALUES (?,?,?,?,?)", sid, principal_id, kind, json.dumps(meta), time.time())

    def session(self, sid: str) -> dict | None:
        s = self._one("SELECT * FROM sessions WHERE id=?", sid)
        if s:
            s["meta"] = json.loads(s["meta"])
        return s

    def update_session_meta(self, sid: str, **changes) -> None:
        s = self.session(sid)
        if s:
            s["meta"].update(changes)
            self._exec("UPDATE sessions SET meta=? WHERE id=?", json.dumps(s["meta"]), sid)

    def add_events(self, sid: str, events: list[dict]) -> int:
        with self.lock:
            row = self.db.execute("SELECT COALESCE(MAX(seq), -1) FROM events WHERE session_id=?", (sid,)).fetchone()
            start = row[0] + 1
            self.db.executemany("INSERT INTO events VALUES (?,?,?)",
                                [(sid, start + i, json.dumps(e, separators=(",", ":"))) for i, e in enumerate(events)])
        return len(events)

    def events(self, sid: str, limit: int = 2000) -> list[dict]:
        rows = self._all("SELECT body FROM (SELECT seq, body FROM events WHERE session_id=? ORDER BY seq DESC LIMIT ?) ORDER BY seq", sid, limit)
        return [json.loads(r["body"]) for r in rows]

    # -- decisions -----------------------------------------------------------
    def save_decision(self, did: str, sid: str | None, tid: str | None, body: dict) -> None:
        self._exec("INSERT INTO decisions VALUES (?,?,?,?,?)", did, sid, tid, json.dumps(body, ensure_ascii=False), time.time())

    def decision(self, did: str) -> dict | None:
        d = self._one("SELECT body FROM decisions WHERE id=?", did)
        return json.loads(d["body"]) if d else None

    def recent_decisions(self, limit: int = 50) -> list[dict]:
        return [json.loads(r["body"]) for r in self._all("SELECT body FROM decisions ORDER BY created_at DESC LIMIT ?", limit)]

    # -- step-up approvals ---------------------------------------------------
    def create_approval(self, txn_id: str, principal_id: str) -> dict:
        aid = new_id("ap")
        challenge = secrets.token_urlsafe(24)
        self._exec("INSERT INTO approvals VALUES (?,?,?,?,?,?,NULL)", aid, txn_id, principal_id, challenge, "pending", time.time())
        return self.approval(aid)

    def approval(self, aid: str) -> dict | None:
        return self._one("SELECT * FROM approvals WHERE id=?", aid)

    def approval_for_txn(self, tid: str) -> dict | None:
        return self._one("SELECT * FROM approvals WHERE txn_id=? ORDER BY created_at DESC", tid)

    def pending_approvals(self, pid: str) -> list[dict]:
        return self._all("SELECT a.*, t.vpa, t.amount, t.channel, t.agent_kid, t.memo, t.decision_id FROM approvals a "
                         "JOIN transactions t ON t.id=a.txn_id WHERE a.principal_id=? AND a.status='pending' "
                         "ORDER BY a.created_at DESC", pid)

    def resolve_approval(self, aid: str, status: str) -> None:
        self._exec("UPDATE approvals SET status=?, resolved_at=? WHERE id=?", status, time.time(), aid)

    def held_txns(self) -> list[dict]:
        return self._all("SELECT t.*, p.display_name FROM transactions t JOIN principals p ON p.id=t.principal_id "
                         "WHERE t.status='held' ORDER BY t.created_at DESC")


    # -- reputation ledger (F9), kill switch, fingerprints (F16) ----------------
    def ledger_add(self, agent_kid, principal_id, decision_id, action, violation, vpa, ts=None):
        from .payee import hash_id
        self._exec("INSERT INTO agent_ledger VALUES (?,?,?,?,?,?,?)", agent_kid, principal_id, decision_id, action,
                   int(violation), hash_id(vpa), ts or time.time())

    def agent_stats(self, agent_kid, since=None):
        since = since or time.time() - 86400
        r = self._one("SELECT COUNT(*) n, SUM(action='block') blocks, SUM(violation) violations, "
                      "COUNT(DISTINCT principal_id) principals, "
                      "COUNT(DISTINCT CASE WHEN violation=1 THEN principal_id END) violation_principals "
                      "FROM agent_ledger WHERE agent_kid=? AND ts>=?", agent_kid, since)
        r = {k: int(v or 0) for k, v in r.items()}
        r["violation_rate"] = round(r["violations"] / r["n"], 3) if r["n"] else 0.0
        return r

    def key_principals_same_payee(self, agent_kid, vpa, since, exclude_principal):
        from .payee import hash_id
        r = self._one("SELECT COUNT(DISTINCT principal_id) n FROM agent_ledger WHERE agent_kid=? AND payee_hash=? "
                      "AND ts>=? AND principal_id != ?", agent_kid, hash_id(vpa), since, exclude_principal)
        return int(r["n"]) if r else 0

    def agent_status(self, agent_kid):
        r = self._one("SELECT * FROM agent_status WHERE agent_kid=?", agent_kid)
        return r or {"agent_kid": agent_kid, "status": "active", "reason": None, "ts": None}

    def set_agent_status(self, agent_kid, status, reason=""):
        self._exec("INSERT OR REPLACE INTO agent_status VALUES (?,?,?,?)", agent_kid, status, reason, time.time())

    def add_fingerprint(self, fp, session_id, principal_id, kind, ts=None):
        self._exec("INSERT INTO fingerprints VALUES (?,?,?,?,?)", fp, session_id, principal_id, kind, ts or time.time())

    def fp_principals(self, fp, since, exclude_principal, kind=None):
        q = "SELECT COUNT(DISTINCT principal_id) n FROM fingerprints WHERE fp=? AND ts>=? AND principal_id != ?"
        args = [fp, since, exclude_principal or ""]
        if kind:
            q += " AND kind=?"
            args.append(kind)
        r = self._one(q, *args)
        return int(r["n"]) if r else 0

    def fp_sessions(self, fp, since, kind):
        r = self._one("SELECT COUNT(DISTINCT session_id) n FROM fingerprints WHERE fp=? AND ts>=? AND kind=?", fp, since, kind)
        return int(r["n"]) if r else 0

    def set_principal_meta(self, pid, **changes):
        p = self.principal(pid)
        meta = json.loads(p["meta"] or "{}")
        meta.update(changes)
        self._exec("UPDATE principals SET meta=? WHERE id=?", json.dumps(meta), pid)

    def principal_meta(self, pid):
        p = self.principal(pid)
        return json.loads(p["meta"] or "{}") if p else {}
