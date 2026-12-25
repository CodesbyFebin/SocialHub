"""Tests for the SocialHub Python SDK, run against a real local HTTP server."""

from __future__ import annotations

import json
import threading
import time
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, Dict, List, Optional

import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from socialhub import SocialHub, webhooks  # noqa: E402
from socialhub.webhooks import ReplayGuard  # noqa: E402
from socialhub.errors import (  # noqa: E402
    NotFoundError,
    RateLimitError,
    ValidationError,
)


class _State:
    calls: List[Dict[str, Any]] = []
    rate_limited_once = False


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *args: Any) -> None:  # keep test output clean
        return

    def _body(self) -> Optional[dict]:
        length = int(self.headers.get("content-length") or 0)
        if not length:
            return None
        return json.loads(self.rfile.read(length).decode("utf-8"))

    def _send(self, status: int, payload: Any, headers: Optional[Dict[str, str]] = None) -> None:
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(raw)))
        for key, value in (headers or {}).items():
            self.send_header(key, value)
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self) -> None:  # noqa: N802
        path = self.path.split("?")[0]
        _State.calls.append({"method": "GET", "route": path, "path": self.path, "body": None, "headers": dict(self.headers)})
        post = {"id": "p1", "status": "draft", "caption": "Hi", "targets": [], "created_at": 1, "updated_at": 1}
        if path == "/api/v1/me":
            return self._send(200, {"id": "u1", "email": "a@b.c", "name": "Owner", "auth": {"via": "key", "scopes": ["posts:read"]}})
        if path == "/api/v1/posts":
            return self._send(200, {"posts": [post], "next_cursor": "123"})
        if path == "/api/v1/analytics/overview":
            return self._send(200, {"posts": {"published": 1}, "deliveries": {"attempts": 1, "succeeded": 1, "successRate": 1.0}, "scheduled": 0, "next_delivery_at": None})
        if path == "/api/v1/posts/missing":
            return self._send(404, {"error": {"code": "not_found", "message": "Post not found"}})
        if path == "/api/v1/posts/bad":
            return self._send(422, {"error": {"code": "unpublishable", "message": "X needs text", "details": [{"platform": "Twitter"}]}})
        return self._send(404, {"error": {"code": "not_found", "message": "no route"}})

    def do_POST(self) -> None:  # noqa: N802
        path = self.path.split("?")[0]
        body = self._body()
        _State.calls.append({"method": "POST", "route": path, "path": self.path, "body": body, "headers": dict(self.headers)})
        post = {"id": "p1", "status": "draft", "caption": "Hi", "targets": [], "created_at": 1, "updated_at": 1}
        if path == "/api/v1/posts":
            return self._send(201, post)
        if path == "/api/v1/posts/p1/publish":
            if not _State.rate_limited_once:
                _State.rate_limited_once = True
                return self._send(429, {"error": {"code": "rate_limited", "message": "slow down"}}, {"retry-after": "0"})
            return self._send(200, dict(post, status="published"))
        if path == "/api/v1/webhooks":
            return self._send(201, {"id": "w1", "url": body["url"], "events": body["events"], "secret": "whsec_x", "note": "once"})
        return self._send(404, {"error": {"code": "not_found", "message": "no route"}})


class SocialHubTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = f"http://127.0.0.1:{cls.server.server_address[1]}"

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.shutdown()
        cls.server.server_close()

    def setUp(self) -> None:
        _State.calls = []
        _State.rate_limited_once = False

    def test_bearer_auth_and_json_body(self) -> None:
        hub = SocialHub(self.base, api_key="shk_test")
        post = hub.posts.create(["Twitter", "LinkedIn"], caption="Hi", idempotency_key="fixed-key")
        self.assertEqual(post.id, "p1")
        self.assertEqual(post.status, "draft")
        call = [c for c in _State.calls if c["route"] == "/api/v1/posts"][0]
        self.assertEqual(call["headers"]["Authorization"], "Bearer shk_test")
        self.assertEqual(call["headers"]["Idempotency-Key"], "fixed-key")
        self.assertEqual(call["body"], {"platforms": ["Twitter", "LinkedIn"], "caption": "Hi"})
        self.assertIn("socialhub-sdk-python", call["headers"]["User-Agent"])

    def test_me_and_attribute_access(self) -> None:
        hub = SocialHub(self.base + "/api/v1", api_key="k")
        me = hub.me()
        self.assertEqual(me.name, "Owner")
        self.assertEqual(me.auth.scopes, ["posts:read"])

    def test_429_is_retried_then_succeeds(self) -> None:
        hub = SocialHub(self.base, api_key="k", backoff=0.01)
        published = hub.posts.publish("p1")
        self.assertEqual(published.status, "published")
        self.assertEqual(len([c for c in _State.calls if c["route"].endswith("/publish")]), 2)

    def test_errors_are_typed(self) -> None:
        hub = SocialHub(self.base, api_key="k", max_retries=0)
        with self.assertRaises(ValidationError) as ctx:
            hub.posts.get("bad")
        self.assertEqual(ctx.exception.status, 422)
        self.assertEqual(ctx.exception.code, "unpublishable")
        self.assertEqual(ctx.exception.details, [{"platform": "Twitter"}])
        self.assertFalse(ctx.exception.retryable)

        with self.assertRaises(NotFoundError):
            hub.posts.get("missing")

    def test_rate_limit_error_exposes_retryability(self) -> None:
        hub = SocialHub(self.base, api_key="k", max_retries=0)
        with self.assertRaises(RateLimitError) as ctx:
            hub.posts.publish("p1")
        self.assertTrue(ctx.exception.retryable)

    def test_list_returns_cursor_page(self) -> None:
        hub = SocialHub(self.base, api_key="k")
        page = hub.posts.list(status=["draft", "queued"], limit=5)
        self.assertEqual(len(page["items"]), 1)
        self.assertEqual(page["next_cursor"], "123")
        call = [c for c in _State.calls if c["method"] == "GET"][0]
        self.assertIn("status=draft%2Cqueued", call["path"])
        self.assertIn("limit=5", call["path"])

    def test_webhook_create_and_verify(self) -> None:
        hub = SocialHub(self.base, api_key="k")
        hook = hub.webhooks.create("https://example.com/hook", events=["publish.*"])
        self.assertEqual(hook.secret, "whsec_x")

        secret = "whsec_local"
        body = json.dumps({"id": "evt_1", "type": "publish.succeeded", "created_at": int(time.time()), "data": {}})
        header = webhooks.sign(secret, int(time.time()), body)
        self.assertTrue(hub.verify_webhook(body, header, secret))
        self.assertTrue(webhooks.verify(body.encode("utf-8"), header, secret))
        self.assertFalse(webhooks.verify(body, header, "wrong"))
        self.assertFalse(webhooks.verify(body + " ", header, secret))
        self.assertFalse(webhooks.verify(body, None, secret))
        self.assertFalse(webhooks.verify(body, header, secret, tolerance_seconds=1, now=time.time() + 3600))
        self.assertEqual(webhooks.parse(body)["type"], "publish.succeeded")


    def test_replay_guard_accepts_once_and_expires(self) -> None:
        clock = [1_000_000.0]
        t = 1_000_000
        guard = ReplayGuard(tolerance_seconds=300, max_entries=3, now=lambda: clock[0])
        self.assertTrue(guard.check("d1", t))
        self.assertFalse(guard.check("d1", t), "replayed id must be rejected")
        self.assertFalse(guard.check("", t), "missing id must be rejected")
        self.assertTrue(guard.check("d2", t))
        guard.check("d3", t)
        guard.check("d4", t)
        self.assertLessEqual(len(guard), 3, "map stays bounded")
        clock[0] += 400
        self.assertTrue(guard.check("d4", t + 400), "id is forgotten after the window")

if __name__ == "__main__":
    unittest.main()
