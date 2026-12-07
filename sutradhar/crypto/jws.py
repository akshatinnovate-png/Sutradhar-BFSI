"""Compact JWS with alg EdDSA (RFC 7515 + RFC 8037). Only EdDSA is accepted on verify."""
from __future__ import annotations

import json
from dataclasses import dataclass
from typing import Callable

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey

from .keys import KeyError_, b64u, b64u_dec, verify

MANDATE_TYP = "kya-intent-mandate+jws"


class JWSError(ValueError):
    def __init__(self, reason: str):
        super().__init__(reason)
        self.reason = reason


@dataclass
class VerifiedJWS:
    header: dict
    payload: dict


def sign_compact(payload: dict, key: Ed25519PrivateKey, kid: str, typ: str = MANDATE_TYP) -> str:
    header = {"alg": "EdDSA", "typ": typ, "kid": kid}
    h = b64u(json.dumps(header, separators=(",", ":")).encode())
    p = b64u(json.dumps(payload, separators=(",", ":"), ensure_ascii=False).encode())
    sig = key.sign(f"{h}.{p}".encode("ascii"))
    return f"{h}.{p}.{b64u(sig)}"


def decode_unverified(token: str) -> tuple[dict, dict]:
    """Header and payload without checking the signature (for routing and display only)."""
    parts = token.split(".") if isinstance(token, str) else []
    if len(parts) != 3:
        raise JWSError("not a compact JWS")
    try:
        header = json.loads(b64u_dec(parts[0]))
        payload = json.loads(b64u_dec(parts[1]))
    except (KeyError_, ValueError) as exc:
        raise JWSError(f"undecodable JWS: {exc}") from exc
    if not isinstance(header, dict) or not isinstance(payload, dict):
        raise JWSError("JWS header and payload must be JSON objects")
    return header, payload


def verify_compact(
    token: str, resolve_key: Callable[[str], Ed25519PublicKey | None], typ: str | None = MANDATE_TYP
) -> VerifiedJWS:
    header, payload = decode_unverified(token)
    if header.get("alg") != "EdDSA":
        raise JWSError(f"alg {header.get('alg')!r} is not allowed (EdDSA only)")
    if typ is not None and header.get("typ") != typ:
        raise JWSError(f"unexpected typ {header.get('typ')!r}")
    kid = header.get("kid")
    if not isinstance(kid, str) or not kid:
        raise JWSError("missing kid")
    pub = resolve_key(kid)
    if pub is None:
        raise JWSError("signing key is not registered to any principal")
    h, p, s = token.split(".")
    try:
        sig = b64u_dec(s)
    except KeyError_ as exc:
        raise JWSError(str(exc)) from exc
    if not verify(pub, sig, f"{h}.{p}".encode("ascii")):
        raise JWSError("its signature does not verify, so it was altered or forged")
    return VerifiedJWS(header=header, payload=payload)
