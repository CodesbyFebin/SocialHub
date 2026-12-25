"""HMAC verification for SocialHub webhook deliveries."""

from __future__ import annotations

import hashlib
import hmac
import time
from collections import OrderedDict
from typing import Any, Dict, Optional, Union


def sign(secret: str, timestamp: int, payload: Union[str, bytes]) -> str:
    """Produces the header value SocialHub sends: ``t=<unix>,v1=<hex>``."""
    body = payload.encode("utf-8") if isinstance(payload, str) else payload
    mac = hmac.new(secret.encode("utf-8"), f"{timestamp}.".encode("utf-8") + body, hashlib.sha256).hexdigest()
    return f"t={timestamp},v1={mac}"


def verify(
    payload: Union[str, bytes],
    signature: Optional[str],
    secret: str,
    tolerance_seconds: int = 300,
    now: Optional[float] = None,
) -> bool:
    """Returns True only when the signature matches and the timestamp is fresh.

    ``payload`` must be the raw body exactly as received — do not re-serialise JSON,
    or the signature will not match.
    """
    if not signature:
        return False
    parts: Dict[str, str] = {}
    for chunk in signature.split(","):
        pair = chunk.strip().split("=", 1)
        if len(pair) == 2:
            parts[pair[0]] = pair[1]
    if "t" not in parts or "v1" not in parts:
        return False
    try:
        timestamp = int(parts["t"])
    except ValueError:
        return False
    current = time.time() if now is None else now
    if abs(current - timestamp) > tolerance_seconds:
        return False
    expected = sign(secret, timestamp, payload)
    return hmac.compare_digest(expected, signature)


def parse(payload: Union[str, bytes]) -> Dict[str, Any]:
    """Parses a delivery body into ``{id, type, created_at, data}``."""
    import json

    data = json.loads(payload.decode("utf-8") if isinstance(payload, bytes) else payload)
    if not isinstance(data, dict) or "type" not in data:
        raise ValueError("Not a SocialHub webhook payload")
    return data


class ReplayGuard:
    """Remembers delivery ids for a window so a replayed webhook is accepted once.

    The signature proves the request is authentic and fresh; this adds single-use
    semantics on top. Keep the guard for at least ``tolerance_seconds``.
    """

    def __init__(self, tolerance_seconds: int = 300, max_entries: int = 10_000, now=None) -> None:
        self._tolerance = tolerance_seconds
        self._max = max_entries
        self._now = now or time.time
        self._seen: "OrderedDict[str, float]" = OrderedDict()

    def _prune(self) -> None:
        cutoff = self._now() - self._tolerance
        while self._seen:
            delivery_id, at = next(iter(self._seen.items()))
            if at >= cutoff:
                break
            self._seen.popitem(last=False)

    def check(self, delivery_id: Optional[str], timestamp: float) -> bool:
        """True the first time a delivery id is seen inside the window, False on replay."""
        if not delivery_id:
            return False
        self._prune()
        if delivery_id in self._seen:
            return False
        while len(self._seen) >= self._max:
            self._seen.popitem(last=False)
        self._seen[delivery_id] = float(timestamp)
        return True

    def __len__(self) -> int:
        return len(self._seen)
