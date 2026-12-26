# SocialHub API

Two surfaces exist:

| Surface | Prefix | Auth | Use it for |
|---|---|---|---|
| **v1 (current)** | `/api/v1` | Session cookie **or** `Authorization: Bearer shk_…` | Automation, SDKs, integrations |
| Legacy | `/api` | Session cookie + `Origin` header | The existing web UI only |

The machine-readable contract is always `GET /api/v1/openapi.json` (OpenAPI 3.1).
A human page is served at `GET /api/v1/docs`.

## Authentication

**API key** (recommended for anything automated):

```bash
curl -H "Authorization: Bearer shk_ab12cd34_…" https://social.example.com/api/v1/me
```

Keys are created in the web UI (Automation → API keys) or via
`POST /api/v1/keys` from a session. The plaintext is shown once; only a SHA-256 hash is
stored. Scopes:

```
posts:read  posts:write  publish  connections:read  connections:write
media:write  webhooks:manage  keys:manage  analytics:read  voice:use
```

A request without the required scope returns `403 insufficient_scope`.

**Session cookie** — used by the browser. Cookie-authenticated writes must also send
`Origin` and `X-SocialHub-Request: 1`; bearer requests skip that check so
server-to-server clients work.

## Account & sign-in (session routes)

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/register` · `/auth/login` | Create account / sign in. With MFA on, login returns `{mfa_required, challenge}` and **no cookie** |
| POST | `/auth/login/mfa` | `{challenge, code}` → session (TOTP or unused recovery code) |
| GET/POST | `/auth/mfa` · `/auth/mfa/setup` · `/auth/mfa/enable` · `/auth/mfa/disable` | TOTP enrolment (secret + `otpauth://`), activation with a code → 8 recovery codes, disable with a code |
| POST | `/auth/email/verify/request` · `/auth/email/verify` | Email verification link (24 h, single use) |
| POST | `/auth/password/forgot` · `/auth/password/reset` | Password recovery. `forgot` always answers `{ok:true}`; reset kills every session |
| GET | `/auth/email` · `/auth/me` | `verified`, `emailVerified`, `mfaEnabled` |

Mail is delivered through `MAIL_WEBHOOK_URL` (POST `{to, subject, text}`). Without it,
production answers `503` rather than pretending to send; in dev the link is logged.

## Errors

```json
{"error": {"code": "unpublishable", "message": "Some platforms cannot accept this post",
           "details": [{"platform": "Twitter", "field": "caption", "message": "Maximum 280 characters"}],
           "request_id": "req-…"}}
```

| Status | Meaning |
|---|---|
| 400 / 422 | Invalid request, or per-platform validation failed (`details`) |
| 401 | No/invalid credentials |
| 403 | Missing scope, or a state/ownership check failed |
| 404 | Not found, or not yours |
| 409 | Conflict — idempotency reuse, already published, unconfirmed delivery |
| 429 | Rate limited (`Retry-After` on provider limits) |
| 502 / 503 | Provider or configuration problem; `code` says which |

## Endpoints

### Posts

| Method | Path | Purpose |
|---|---|---|
| POST | `/posts` | Create draft / scheduled / immediate post (`Idempotency-Key` supported) |
| GET | `/posts?status=&limit=&cursor=` | List, newest first |
| GET | `/posts/{id}` | Post with every platform delivery |
| PATCH | `/posts/{id}` | Edit a draft |
| POST | `/posts/{id}/schedule` | `{"scheduledAt": <epoch ms>}` |
| POST | `/posts/{id}/publish` | Publish now (`{"waitForResult": true}` by default; `{"autoApprove": true}` only proceeds when the preflight reviewer returns `approve`) |
| POST | `/posts/{id}/preflight` | Deterministic approval review: `{verdict: approve\|review\|block, findings[]}` |
| DELETE | `/posts/{id}` | Cancel |

```bash
curl -X POST https://social.example.com/api/v1/posts \
  -H "Authorization: Bearer $KEY" -H "Idempotency-Key: launch-2026-12" \
  -H 'content-type: application/json' \
  -d '{"caption":"Shipping the pipeline today","platforms":["Twitter","LinkedIn","Telegram"],
       "targets":{"Telegram":{"chatId":"-1001234567890"}}}'
```

### Deliveries

| Method | Path | Purpose |
|---|---|---|
| GET | `/jobs?status=queued,failed` | Inspect the queue |
| POST | `/jobs/{id}/retry` | Retry; `{"force":true}` required for `unknown` |
| POST | `/jobs/{id}/cancel` | Cancel before it starts |

### Connections

| Method | Path | Purpose |
|---|---|---|
| GET | `/providers` | Adapters, config state, scopes, limits, target fields |
| GET | `/connections` | Connected accounts |
| POST | `/connections/{platform}/oauth/start` | Returns the provider consent URL (session only) |
| POST | `/connections/{platform}/token` | Import a token and verify its identity |
| POST | `/connections/{platform}/verify` | Re-check identity, refresh if needed |
| PATCH | `/connections/{platform}` | `{"paused": true}` |
| DELETE | `/connections/{platform}` | Disconnect and block queued deliveries |

Platforms: `Instagram, YouTube, Facebook, Twitter, Telegram, TikTok, LinkedIn, Pinterest, Threads, Reddit, WhatsApp, Discord`.

### Media

| Method | Path | Purpose |
|---|---|---|
| POST | `/media` | `{"mime":"image/png","data":"<base64>"}` → `{id,url}` |
| GET | `/media/{id}` | Authenticated download |
| GET | `/media/public/{token}` | HMAC-signed, 15-minute link for URL-pull platforms |

### Voice (Sarvam speech)

| Method | Path | Purpose |
|---|---|---|
| GET | `/voice` | Whether `SARVAM_API_KEY` is set, languages, limits, models |
| POST | `/voice/speech` | Text → speech (Bulbul, `ml-IN` default, ≤ 2500 chars) → base64 audio |
| POST | `/voice/transcribe` | Speech → text (Saaras `saaras:v4`, ≤ 30 s audio) |
| POST | `/voice/subtitles` | Speech → SRT + timestamped segments (`timestamp_granularity=segment`) |

Scope `voice:use`. Errors: `402` quota exhausted, `429` rate limited, `503 not_configured`
when the key is missing. `SARVAM_API_BASE` overrides the endpoint (tests/proxy).

```bash
curl -X POST $ORIGIN/api/v1/voice/speech -H "Authorization: Bearer $KEY" \
  -H 'content-type: application/json' -d '{"text":"നമസ്കാരം","pace":0.95}'
```

### Webhooks, keys, analytics

| Method | Path | Purpose |
|---|---|---|
| GET/POST | `/webhooks` | List / create (`secret` returned once) |
| PATCH/DELETE | `/webhooks/{id}` | Update / remove |
| POST | `/webhooks/{id}/test` | Send a signed test event |
| GET | `/webhooks/{id}/deliveries` | Delivery log |
| GET/POST | `/keys` | List / create API keys |
| DELETE | `/keys/{id}` | Revoke |
| GET | `/analytics/overview` | Counts, success rate, latency percentiles |
| GET | `/events` | Audit log |
| POST | `/internal/tick` | Run one worker pass (`X-SocialHub-Tick` token) |

## Pagination

`GET /posts` returns `{"posts": [...], "next_cursor": "<created_at>" | null}`.
Pass `cursor` back to page. Page size is capped at 100.

## Rate limits

The server applies a global per-IP limit plus a per-platform delivery bucket
(`SOCIALHUB_RATE_*`). Provider `429`s are retried with backoff and `Retry-After`.
