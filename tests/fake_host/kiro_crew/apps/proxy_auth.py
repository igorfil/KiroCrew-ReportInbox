"""Stand-in for Kiro Crew's host seam, so the backend can be run outside a gateway.

Implements the v1 check the gateway documents: HMAC-SHA256(secret, "<ts>:<METHOD>:<target>:<sha256(body)>"),
timestamp within 60 s.
"""
from __future__ import annotations

import hashlib
import hmac
import os
import time


def verify_proxy_request(
    header_value: str, *, method: str, target: str, body: bytes, secret: str | None = None, now: float | None = None
) -> bool:
    key = os.environ.get("KIROCREW_PROXY_SECRET", "") if secret is None else secret
    ts, _, sig = header_value.partition(":")
    if not key or not ts.isdigit() or not sig:
        return False
    if abs((time.time() if now is None else now) - int(ts)) > 60:
        return False
    message = f"{ts}:{method}:{target}:{hashlib.sha256(body or b'').hexdigest()}"
    expected = hmac.new(key.encode(), message.encode(), hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected.encode(), sig.encode())
