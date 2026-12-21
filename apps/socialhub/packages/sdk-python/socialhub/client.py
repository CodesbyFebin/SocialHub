"""SocialHub API client — standard library only, no runtime dependencies."""

from __future__ import annotations

import json
import random
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from typing import Any, Dict, Iterable, List, Mapping, Optional, Sequence, Union

from . import webhooks as webhooks_module
from .errors import NetworkError, SocialHubError, to_error

__all__ = ["SocialHub", "AttrDict"]


class AttrDict(dict):
    """A dict whose keys are also readable as attributes: ``post.status``."""

    def __getattr__(self, item: str) -> Any:
        try:
            return self[item]
        except KeyError as exc:  # pragma: no cover - defensive
            raise AttributeError(item) from exc

    def __setattr__(self, key: str, value: Any) -> None:
        self[key] = value


def _wrap(value: Any) -> Any:
    if isinstance(value, dict):
        return AttrDict({k: _wrap(v) for k, v in value.items()})
    if isinstance(value, list):
        return [_wrap(v) for v in value]
    return value


class _Transport:
    def __init__(
        self,
        base_url: str,
        api_key: Optional[str],
        timeout: float,
        max_retries: int,
        backoff: float,
        user_agent: str,
    ) -> None:
        if not base_url:
            raise ValueError("SocialHub: base_url is required")
        base = base_url.rstrip("/")
        self.base_url = base if base.endswith("/api/v1") else base + "/api/v1"
        self.api_key = api_key
        self.timeout = timeout
        self.max_retries = max_retries
        self.backoff = backoff
        self.user_agent = user_agent

    def request(
        self,
        method: str,
        path: str,
        body: Any = None,
        query: Optional[Mapping[str, Any]] = None,
        idempotency_key: Optional[str] = None,
        max_retries: Optional[int] = None,
    ) -> Any:
        url = self.base_url + (path if path.startswith("/") else "/" + path)
        if query:
            params = {k: v for k, v in query.items() if v not in (None, "")}
            if params:
                url += "?" + urllib.parse.urlencode(params)

        data = None
        headers = {"accept": "application/json", "user-agent": self.user_agent}
        if self.api_key:
            headers["authorization"] = f"Bearer {self.api_key}"
        if idempotency_key:
            headers["idempotency-key"] = idempotency_key
        if body is not None:
            data = json.dumps(body).encode("utf-8")
            headers["content-type"] = "application/json"

        safe_to_retry = method.upper() in ("GET", "HEAD") or bool(idempotency_key)
        attempts = (max_retries if max_retries is not None else self.max_retries) + 1

        last_error: Optional[SocialHubError] = None
        for attempt in range(1, attempts + 1):
            request = urllib.request.Request(url, data=data, headers=headers, method=method.upper())
            try:
                with urllib.request.urlopen(request, timeout=self.timeout) as response:
                    raw = response.read().decode("utf-8")
                    return _wrap(json.loads(raw)) if raw else None
            except urllib.error.HTTPError as exc:
                raw = exc.read().decode("utf-8", errors="replace")
                try:
                    payload = json.loads(raw) if raw else None
                except json.JSONDecodeError:
                    payload = {"error": {"code": "http_error", "message": raw[:300]}}
                error = to_error(exc.code, payload, exc.headers.get("x-request-id") if exc.headers else None)
                may_retry = exc.code == 429 or safe_to_retry
                if attempt < attempts and may_retry and (exc.code == 429 or exc.code >= 500 or exc.code == 408):
                    retry_after = self._retry_after(exc.headers)
                    last_error = error
                    time.sleep(retry_after if retry_after is not None else self._delay(attempt))
                    continue
                raise error from None
            except urllib.error.URLError as exc:
                last_error = NetworkError(str(exc.reason))
                if attempt < attempts:
                    time.sleep(self._delay(attempt))
                    continue
                raise last_error from None
        raise last_error or NetworkError("Request failed")

    @staticmethod
    def _retry_after(headers: Any) -> Optional[float]:
        if not headers:
            return None
        raw = headers.get("retry-after")
        if not raw:
            return None
        try:
            return max(0.0, float(raw))
        except ValueError:
            return None

    def _delay(self, attempt: int) -> float:
        base = self.backoff * (2 ** (attempt - 1))
        return min(base + random.random() * base * 0.25, 10.0)


class _Resource:
    def __init__(self, transport: _Transport) -> None:
        self._t = transport


class Posts(_Resource):
    def create(
        self,
        platforms: Sequence[str],
        caption: str = "",
        title: Optional[str] = None,
        link: Optional[str] = None,
        media_id: Optional[str] = None,
        targets: Optional[Mapping[str, Mapping[str, str]]] = None,
        scheduled_at: Optional[Union[int, float]] = None,
        publish_now: bool = False,
        idempotency_key: Optional[str] = None,
    ) -> AttrDict:
        payload: Dict[str, Any] = {"platforms": list(platforms), "caption": caption}
        if title is not None:
            payload["title"] = title
        if link is not None:
            payload["link"] = link
        if media_id is not None:
            payload["mediaId"] = media_id
        if targets:
            payload["targets"] = {k: dict(v) for k, v in targets.items()}
        if scheduled_at is not None:
            payload["scheduledAt"] = int(scheduled_at if isinstance(scheduled_at, int) else scheduled_at.timestamp() * 1000)
        if publish_now:
            payload["publishNow"] = True
        return self._t.request("POST", "/posts", body=payload, idempotency_key=idempotency_key or str(uuid.uuid4()))

    def list(
        self,
        status: Optional[Union[str, Iterable[str]]] = None,
        limit: int = 25,
        cursor: Optional[str] = None,
    ) -> Dict[str, Any]:
        if status is not None and not isinstance(status, str):
            status = ",".join(status)
        page = self._t.request("GET", "/posts", query={"status": status, "limit": limit, "cursor": cursor})
        return {"items": page.posts, "next_cursor": page.next_cursor}

    def get(self, post_id: str) -> AttrDict:
        return self._t.request("GET", f"/posts/{urllib.parse.quote(post_id)}")

    def update(self, post_id: str, **patch: Any) -> AttrDict:
        return self._t.request("PATCH", f"/posts/{urllib.parse.quote(post_id)}", body=patch)

    def schedule(self, post_id: str, scheduled_at: Union[int, float]) -> AttrDict:
        at = int(scheduled_at if isinstance(scheduled_at, int) else scheduled_at.timestamp() * 1000)
        return self._t.request("POST", f"/posts/{urllib.parse.quote(post_id)}/schedule", body={"scheduledAt": at})

    def publish(self, post_id: str, wait_for_result: bool = True) -> AttrDict:
        return self._t.request(
            "POST",
            f"/posts/{urllib.parse.quote(post_id)}/publish",
            body={"waitForResult": wait_for_result},
        )

    def cancel(self, post_id: str) -> AttrDict:
        return self._t.request("DELETE", f"/posts/{urllib.parse.quote(post_id)}")


class Connections(_Resource):
    def providers(self) -> List[AttrDict]:
        return self._t.request("GET", "/providers").providers

    def list(self) -> List[AttrDict]:
        return self._t.request("GET", "/connections").connections

    def start_oauth(self, platform: str) -> AttrDict:
        return self._t.request("POST", f"/connections/{platform}/oauth/start")

    def import_token(self, platform: str, token: str) -> AttrDict:
        return self._t.request("POST", f"/connections/{platform}/token", body={"token": token})

    def verify(self, platform: str) -> AttrDict:
        return self._t.request("POST", f"/connections/{platform}/verify")

    def pause(self, platform: str, paused: bool = True) -> AttrDict:
        return self._t.request("PATCH", f"/connections/{platform}", body={"paused": paused})

    def remove(self, platform: str) -> AttrDict:
        return self._t.request("DELETE", f"/connections/{platform}")


class Media(_Resource):
    def upload(self, data: Union[bytes, bytearray], mime: str) -> AttrDict:
        import base64

        return self._t.request("POST", "/media", body={"mime": mime, "data": base64.b64encode(bytes(data)).decode("ascii")})


class Jobs(_Resource):
    def list(self, status: Optional[Union[str, Iterable[str]]] = None, limit: int = 50) -> List[AttrDict]:
        if status is not None and not isinstance(status, str):
            status = ",".join(status)
        return self._t.request("GET", "/jobs", query={"status": status, "limit": limit}).jobs

    def retry(self, job_id: str, force: bool = False) -> AttrDict:
        return self._t.request("POST", f"/jobs/{urllib.parse.quote(job_id)}/retry", body={"force": force})

    def cancel(self, job_id: str) -> AttrDict:
        return self._t.request("POST", f"/jobs/{urllib.parse.quote(job_id)}/cancel")


class Webhooks(_Resource):
    def list(self) -> List[AttrDict]:
        return self._t.request("GET", "/webhooks").webhooks

    def create(self, url: str, events: Optional[Sequence[str]] = None, description: Optional[str] = None) -> AttrDict:
        body: Dict[str, Any] = {"url": url, "events": list(events) if events else ["*"]}
        if description:
            body["description"] = description
        return self._t.request("POST", "/webhooks", body=body)

    def update(self, endpoint_id: str, **patch: Any) -> AttrDict:
        return self._t.request("PATCH", f"/webhooks/{urllib.parse.quote(endpoint_id)}", body=patch)

    def delete(self, endpoint_id: str) -> AttrDict:
        return self._t.request("DELETE", f"/webhooks/{urllib.parse.quote(endpoint_id)}")

    def test(self, endpoint_id: str) -> AttrDict:
        return self._t.request("POST", f"/webhooks/{urllib.parse.quote(endpoint_id)}/test")

    def deliveries(self, endpoint_id: str, limit: int = 50) -> List[AttrDict]:
        return self._t.request(
            "GET", f"/webhooks/{urllib.parse.quote(endpoint_id)}/deliveries", query={"limit": limit}
        ).deliveries

    @staticmethod
    def verify(payload: Union[str, bytes], signature: Optional[str], secret: str, tolerance_seconds: int = 300, now: Optional[float] = None) -> bool:
        return webhooks_module.verify(payload, signature, secret, tolerance_seconds, now)


class Keys(_Resource):
    def list(self) -> List[AttrDict]:
        return self._t.request("GET", "/keys").keys

    def create(self, name: str, scopes: Optional[Sequence[str]] = None, expires_at: Optional[int] = None) -> AttrDict:
        body: Dict[str, Any] = {"name": name}
        if scopes:
            body["scopes"] = list(scopes)
        if expires_at is not None:
            body["expiresAt"] = expires_at
        return self._t.request("POST", "/keys", body=body)

    def revoke(self, key_id: str) -> AttrDict:
        return self._t.request("DELETE", f"/keys/{urllib.parse.quote(key_id)}")


class Analytics(_Resource):
    def overview(self) -> AttrDict:
        return self._t.request("GET", "/analytics/overview")


class SocialHub:
    """Client for the SocialHub v1 API.

    >>> hub = SocialHub("https://social.example.com", api_key="shk_...")
    >>> post = hub.posts.create(["Twitter", "LinkedIn"], caption="Ship it")
    >>> hub.posts.publish(post.id).status
    'published'
    """

    def __init__(
        self,
        base_url: str,
        api_key: Optional[str] = None,
        timeout: float = 30.0,
        max_retries: int = 2,
        backoff: float = 0.4,
        user_agent: str = "socialhub-sdk-python/5.0.0",
    ) -> None:
        self._t = _Transport(base_url, api_key, timeout, max_retries, backoff, user_agent)
        self.posts = Posts(self._t)
        self.connections = Connections(self._t)
        self.media = Media(self._t)
        self.jobs = Jobs(self._t)
        self.webhooks = Webhooks(self._t)
        self.keys = Keys(self._t)
        self.analytics = Analytics(self._t)

    def me(self) -> AttrDict:
        return self._t.request("GET", "/me")

    def events(self, limit: int = 50) -> List[AttrDict]:
        return self._t.request("GET", "/events", query={"limit": limit}).events

    def health(self) -> AttrDict:
        return self._t.request("GET", "/health")

    # convenience passthrough so receivers can verify without importing the submodule
    verify_webhook = staticmethod(webhooks_module.verify)
