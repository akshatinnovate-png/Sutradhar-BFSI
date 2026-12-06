"""Ed25519 key helpers: JWK (RFC 8037) import/export and JWK thumbprints (RFC 7638)."""
from __future__ import annotations

import base64
import hashlib
import json
from pathlib import Path

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import (
    Ed25519PrivateKey,
    Ed25519PublicKey,
)

THUMBPRINT_PREFIX = "jwk-thumbprint:"


class KeyError_(ValueError):
    """Raised for malformed keys."""


def b64u(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def b64u_dec(text: str) -> bytes:
    try:
        return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))
    except Exception as exc:  # binascii.Error, ValueError
        raise KeyError_(f"bad base64url: {exc}") from exc


def generate() -> Ed25519PrivateKey:
    return Ed25519PrivateKey.generate()


def public_jwk(key: Ed25519PublicKey | Ed25519PrivateKey) -> dict:
    pub = key.public_key() if isinstance(key, Ed25519PrivateKey) else key
    raw = pub.public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)
    return {"kty": "OKP", "crv": "Ed25519", "x": b64u(raw)}


def load_public_jwk(jwk: dict) -> Ed25519PublicKey:
    if not isinstance(jwk, dict) or jwk.get("kty") != "OKP" or jwk.get("crv") != "Ed25519":
        raise KeyError_("only OKP/Ed25519 JWKs are accepted")
    raw = b64u_dec(str(jwk.get("x", "")))
    if len(raw) != 32:
        raise KeyError_("Ed25519 public key must be 32 bytes")
    return Ed25519PublicKey.from_public_bytes(raw)


def thumbprint(jwk: dict) -> str:
    """RFC 7638 thumbprint over the required members, in lexicographic order."""
    canonical = json.dumps(
        {"crv": jwk["crv"], "kty": jwk["kty"], "x": jwk["x"]},
        separators=(",", ":"),
        sort_keys=True,
    )
    return b64u(hashlib.sha256(canonical.encode()).digest())


def kid_ref(jwk: dict) -> str:
    """The form used inside mandates: 'jwk-thumbprint:<thumbprint>'."""
    return THUMBPRINT_PREFIX + thumbprint(jwk)


def strip_kid_ref(ref: str) -> str:
    return ref[len(THUMBPRINT_PREFIX):] if ref.startswith(THUMBPRINT_PREFIX) else ref


def verify(pub: Ed25519PublicKey, signature: bytes, message: bytes) -> bool:
    try:
        pub.verify(signature, message)
        return True
    except InvalidSignature:
        return False


def save_private(key: Ed25519PrivateKey, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(
        key.private_bytes(
            serialization.Encoding.PEM,
            serialization.PrivateFormat.PKCS8,
            serialization.NoEncryption(),
        )
    )
    path.chmod(0o600)


def load_private(path: Path) -> Ed25519PrivateKey:
    key = serialization.load_pem_private_key(path.read_bytes(), password=None)
    if not isinstance(key, Ed25519PrivateKey):
        raise KeyError_("not an Ed25519 private key")
    return key
