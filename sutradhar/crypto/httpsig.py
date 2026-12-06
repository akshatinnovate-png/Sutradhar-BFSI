"""HTTP Message Signatures (RFC 9421) in the Web Bot Auth profile, Ed25519 only.

Covered components are fixed per method. Signature parameters carry created, expires,
keyid (JWK thumbprint), alg, nonce and tag="web-bot-auth".
"""
from __future__ import annotations

import base64
import hashlib
import re
import secrets
import time
from dataclasses import dataclass
from typing import Callable

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey

from .. import config
from .keys import verify

MANDATE_HEADER = "sutradhar-mandate"
COMPONENTS_WITH_BODY = ["@method", "@authority", "@path", "content-digest", MANDATE_HEADER]
COMPONENTS_NO_BODY = ["@method", "@authority", "@path"]
TAG = "web-bot-auth"

_INPUT_RE = re.compile(r'^\s*([a-z][a-z0-9_.*-]*)=(\([^)]*\))((?:;[a-z][a-z0-9_.*-]*=(?:"[^"\\]*"|-?\d+))*)\s*$')
_PARAM_RE = re.compile(r';([a-z][a-z0-9_.*-]*)=(?:"([^"\\]*)"|(-?\d+))')
_SIG_RE = re.compile(r'^\s*([a-z][a-z0-9_.*-]*)=:([A-Za-z0-9+/=]*):\s*$')


class SignatureError(ValueError):
    """code is a Sutradhar reason code: S1 invalid, S2 unknown key, S3 window, M7 replay."""

    def __init__(self, code: str, reason: str):
        super().__init__(f"{code}: {reason}")
        self.code = code
        self.reason = reason


@dataclass
class VerifiedSignature:
    keyid: str
    created: int
    expires: int
    nonce: str
    components: list[str]
    signature_agent: str | None


def content_digest(body: bytes) -> str:
    return "sha-256=:" + base64.b64encode(hashlib.sha256(body).digest()).decode() + ":"


def _component_value(name: str, method: str, authority: str, path: str, headers: dict[str, str]) -> str:
    if name == "@method":
        return method.upper()
    if name == "@authority":
        return authority.lower()
    if name == "@path":
        return path
    if name.startswith("@"):
        raise SignatureError("S1", f"unsupported derived component {name}")
    value = headers.get(name)
    if value is None:
        raise SignatureError("S1", f"covered header {name} is missing")
    return value.strip()


def signature_base(
    components: list[str], params_raw: str, method: str, authority: str, path: str, headers: dict[str, str]
) -> bytes:
    lines = [f'"{c}": {_component_value(c, method, authority, path, headers)}' for c in components]
    lines.append(f'"@signature-params": {params_raw}')
    return "\n".join(lines).encode()


def sign_request(
    *,
    method: str,
    authority: str,
    path: str,
    headers: dict[str, str],
    body: bytes | None,
    key: Ed25519PrivateKey,
    keyid: str,
    signature_agent: str | None = None,
    created: int | None = None,
    ttl: int = 60,
    nonce: str | None = None,
    label: str = "sig1",
) -> dict[str, str]:
    """Return the headers to add: Signature-Input, Signature, and Content-Digest when there is a body."""
    hdrs = {k.lower(): v for k, v in headers.items()}
    out: dict[str, str] = {}
    if body is not None:
        hdrs["content-digest"] = out["Content-Digest"] = content_digest(body)
        components = [c for c in COMPONENTS_WITH_BODY if c != MANDATE_HEADER or MANDATE_HEADER in hdrs]
    else:
        components = list(COMPONENTS_NO_BODY)
    created = int(time.time()) if created is None else created
    nonce = nonce or secrets.token_urlsafe(18)
    comp = "(" + " ".join(f'"{c}"' for c in components) + ")"
    params = f'{comp};created={created};expires={created + ttl};keyid="{keyid}";alg="ed25519";nonce="{nonce}";tag="{TAG}"'
    base = signature_base(components, params, method, authority, path, hdrs)
    sig = base64.b64encode(key.sign(base)).decode()
    out["Signature-Input"] = f"{label}={params}"
    out["Signature"] = f"{label}=:{sig}:"
    if signature_agent:
        out["Signature-Agent"] = f'"{signature_agent}"'
    return out


def verify_request(
    *,
    method: str,
    authority: str,
    path: str,
    headers: dict[str, str],
    body: bytes | None,
    resolve_key: Callable[[str], Ed25519PublicKey | None],
    consume_nonce: Callable[[str, int], bool],
    now: int | None = None,
) -> VerifiedSignature:
    """Verify a request. consume_nonce(nonce, expires) returns False if the nonce was already seen."""
    hdrs = {k.lower(): v for k, v in headers.items()}
    now = int(time.time()) if now is None else now
    sig_input = hdrs.get("signature-input")
    sig_header = hdrs.get("signature")
    if not sig_input or not sig_header:
        raise SignatureError("S1", "request is not signed (no Signature-Input / Signature)")
    m = _INPUT_RE.match(sig_input)
    s = _SIG_RE.match(sig_header)
    if not m or not s or m.group(1) != s.group(1):
        raise SignatureError("S1", "malformed Signature-Input or Signature header")
    label, comp_list, params_tail = m.groups()
    components = re.findall(r'"([^"]*)"', comp_list)
    params: dict[str, str | int] = {}
    for name, sval, ival in _PARAM_RE.findall(params_tail):
        params[name] = sval if ival == "" else int(ival)
    if params.get("tag") != TAG:
        raise SignatureError("S1", "signature tag must be web-bot-auth")
    if params.get("alg") not in (None, "ed25519"):
        raise SignatureError("S1", f"alg {params.get('alg')} is not allowed")
    required = COMPONENTS_WITH_BODY if body else COMPONENTS_NO_BODY
    required = [c for c in required if c != MANDATE_HEADER or MANDATE_HEADER in hdrs]
    missing = [c for c in required if c not in components]
    if missing:
        raise SignatureError("S1", f"signature does not cover {', '.join(missing)}")
    if body is not None:
        if hdrs.get("content-digest") != content_digest(body):
            raise SignatureError("S1", "Content-Digest does not match the body")
    keyid, created, expires, nonce = (params.get(k) for k in ("keyid", "created", "expires", "nonce"))
    if not isinstance(keyid, str) or not isinstance(nonce, str) or not isinstance(created, int) or not isinstance(expires, int):
        raise SignatureError("S1", "keyid, nonce, created and expires are all required")
    if created > now + config.SIG_CLOCK_SKEW_S:
        raise SignatureError("S3", "signature was created in the future")
    if expires <= now:
        raise SignatureError("S3", "signature has expired")
    if expires - created > config.SIG_MAX_TTL_S:
        raise SignatureError("S3", f"signature window exceeds {config.SIG_MAX_TTL_S} s")
    pub = resolve_key(keyid)
    if pub is None:
        raise SignatureError("S2", "agent key is not in the key directory")
    params_raw = sig_input[sig_input.index("=") + 1:].strip()
    base = signature_base(components, params_raw, method, authority, path, hdrs)
    if not verify(pub, base64.b64decode(s.group(2)), base):
        raise SignatureError("S1", "agent signature does not verify")
    if not consume_nonce(nonce, expires):
        raise SignatureError("M7", "this exact signed request was already used (replay)")
    agent_hdr = hdrs.get("signature-agent")
    return VerifiedSignature(
        keyid=keyid,
        created=created,
        expires=expires,
        nonce=nonce,
        components=components,
        signature_agent=agent_hdr.strip().strip('"') if agent_hdr else None,
    )
