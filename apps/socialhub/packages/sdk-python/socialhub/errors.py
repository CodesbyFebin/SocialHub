"""Exception hierarchy for the SocialHub Python SDK."""

from __future__ import annotations

from typing import Any, Dict, Optional


class SocialHubError(Exception):
    """Base error raised for any failed API call."""

    def __init__(
        self,
        status: int,
        code: str,
        message: str,
        details: Any = None,
        request_id: Optional[str] = None,
    ) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.details = details
        self.request_id = request_id

    @property
    def retryable(self) -> bool:
        """True when retrying the same call can plausibly succeed."""
        return self.status == 429 or self.status >= 500

    def __repr__(self) -> str:
        return f"{type(self).__name__}(status={self.status}, code={self.code!r}, message={self.message!r})"


class AuthenticationError(SocialHubError):
    """401 — missing, expired or revoked credentials."""


class PermissionError_(SocialHubError):
    """403 — the key is valid but lacks the required scope."""


class ValidationError(SocialHubError):
    """400/422 — the request was rejected; ``details`` explains each problem."""


class NotFoundError(SocialHubError):
    """404 — the object does not exist or is not yours."""


class RateLimitError(SocialHubError):
    """429 — back off and retry."""


class NetworkError(SocialHubError):
    """The request never produced an HTTP response."""

    def __init__(self, message: str) -> None:
        super().__init__(0, "network_error", message)


def to_error(status: int, payload: Any, request_id: Optional[str] = None) -> SocialHubError:
    error = (payload or {}).get("error") or {}
    code = str(error.get("code") or ("unauthorized" if status == 401 else "http_error"))
    message = str(error.get("message") or f"Request failed with status {status}")
    details = error.get("details")
    rid = error.get("request_id") or request_id
    if status == 401:
        return AuthenticationError(status, code, message, details, rid)
    if status == 403:
        return PermissionError_(status, code, message, details, rid)
    if status == 404:
        return NotFoundError(status, code, message, details, rid)
    if status in (400, 422):
        return ValidationError(status, code, message, details, rid)
    if status == 429:
        return RateLimitError(status, code, message, details, rid)
    return SocialHubError(status, code, message, details, rid)


# Convenient alias that does not shadow the builtin.
PermissionDeniedError = PermissionError_
