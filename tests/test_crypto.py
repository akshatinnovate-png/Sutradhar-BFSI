import json
import time

import pytest

from sutradhar.crypto import httpsig, jws, keys


def test_rfc8037_thumbprint_vector():
    jwk = {"kty": "OKP", "crv": "Ed25519", "x": "11qYAYKxCrfVS_7TyWQHOg7hcvPapiMlrwIaaPcHURo"}
    assert keys.thumbprint(jwk) == "kPrK_qmxVWaYVA9wwBF6Iuo3vVzz7TxHCTwXBygrS4k"


@pytest.fixture
def principal_key():
    k = keys.generate()
    return k, keys.thumbprint(keys.public_jwk(k))


def _resolver(k, kid):
    return lambda x: k.public_key() if x == kid else None


def test_jws_round_trip(principal_key):
    k, kid = principal_key
    tok = jws.sign_compact({"a": 1}, k, kid)
    assert jws.verify_compact(tok, _resolver(k, kid)).payload == {"a": 1}


def test_jws_tampered_payload_rejected(principal_key):
    k, kid = principal_key
    h, p, s = jws.sign_compact({"cap": 5000}, k, kid).split(".")
    forged = h + "." + keys.b64u(json.dumps({"cap": 50000}).encode()) + "." + s
    with pytest.raises(jws.JWSError):
        jws.verify_compact(forged, _resolver(k, kid))


def test_jws_alg_none_and_unknown_key_rejected(principal_key):
    k, kid = principal_key
    tok = jws.sign_compact({"a": 1}, k, kid)
    h = keys.b64u(json.dumps({"alg": "none", "typ": jws.MANDATE_TYP, "kid": kid}).encode())
    with pytest.raises(jws.JWSError, match="not allowed"):
        jws.verify_compact(h + "." + tok.split(".")[1] + ".", _resolver(k, kid))
    with pytest.raises(jws.JWSError, match="not registered"):
        jws.verify_compact(tok, lambda x: None)


class Nonces:
    def __init__(self):
        self.seen = set()

    def __call__(self, n, exp):
        if n in self.seen:
            return False
        self.seen.add(n)
        return True


def _signed(key, kid, body=b'{"amount":100}', mandate="m.t.s", **kw):
    headers = {"content-type": "application/json", "sutradhar-mandate": mandate}
    headers.update({k.lower(): v for k, v in httpsig.sign_request(
        method="POST", authority="bank.local", path="/api/agent/payments", headers=headers, body=body, key=key,
        keyid=kid, signature_agent="https://a.example/dir", **kw).items()})
    return headers, body


def _verify(headers, body, key, kid, nonces=None, path="/api/agent/payments", now=None):
    return httpsig.verify_request(method="POST", authority="bank.local", path=path, headers=headers, body=body,
                                  resolve_key=_resolver(key, kid), consume_nonce=nonces or Nonces(), now=now)


def test_httpsig_round_trip_and_replay():
    k = keys.generate()
    kid = keys.thumbprint(keys.public_jwk(k))
    h, b = _signed(k, kid)
    nonces = Nonces()
    v = _verify(h, b, k, kid, nonces)
    assert v.keyid == kid and "sutradhar-mandate" in v.components and v.signature_agent == "https://a.example/dir"
    with pytest.raises(httpsig.SignatureError) as e:
        _verify(h, b, k, kid, nonces)
    assert e.value.code == "M7"


@pytest.mark.parametrize("mutate,code", [
    (lambda h, b: (h, b'{"amount":100000}'), "S1"),                              # body swapped
    (lambda h, b: ({**h, "sutradhar-mandate": "other.mandate.x"}, b), "S1"),     # mandate swapped
    (lambda h, b: ({k: v for k, v in h.items() if k != "signature"}, b), "S1"),  # unsigned
])
def test_httpsig_tampering(mutate, code):
    k = keys.generate()
    kid = keys.thumbprint(keys.public_jwk(k))
    h, b = mutate(*_signed(k, kid))
    with pytest.raises(httpsig.SignatureError) as e:
        _verify(h, b, k, kid)
    assert e.value.code == code


def test_httpsig_wrong_path_expired_and_unknown_key():
    k = keys.generate()
    kid = keys.thumbprint(keys.public_jwk(k))
    h, b = _signed(k, kid)
    with pytest.raises(httpsig.SignatureError, match="does not verify"):
        _verify(h, b, k, kid, path="/api/other")
    h, b = _signed(k, kid, created=int(time.time()) - 600, ttl=60)
    with pytest.raises(httpsig.SignatureError) as e:
        _verify(h, b, k, kid)
    assert e.value.code == "S3"
    other = keys.generate()
    h, b = _signed(other, keys.thumbprint(keys.public_jwk(other)))
    with pytest.raises(httpsig.SignatureError) as e:
        _verify(h, b, k, kid)
    assert e.value.code == "S2"
