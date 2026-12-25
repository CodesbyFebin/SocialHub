"""Official Python SDK for the SocialHub publishing API."""

from . import webhooks
from .client import AttrDict, SocialHub
from .webhooks import ReplayGuard
from .errors import (
    AuthenticationError,
    NetworkError,
    NotFoundError,
    PermissionDeniedError,
    PermissionError_,
    RateLimitError,
    SocialHubError,
    ValidationError,
)

__version__ = "5.0.0"
__all__ = [
    "SocialHub",
    "AttrDict",
    "webhooks",
    "ReplayGuard",
    "SocialHubError",
    "AuthenticationError",
    "PermissionDeniedError",
    "PermissionError_",
    "ValidationError",
    "NotFoundError",
    "RateLimitError",
    "NetworkError",
    "__version__",
]
