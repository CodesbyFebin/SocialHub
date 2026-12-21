# The SocialHub workflow, end to end

One post, many platforms, one audit trail. This page describes what actually happens
in the code, including the failure paths.

```
draft ──approve/schedule──▶ queued ──claim──▶ publishing ──▶ published
  │                            ▲                  │
  │                            └──retry (safe)───┤
  └──cancel──▶ cancelled        failed/blocked   └──ambiguous──▶ unknown (manual only)
```

## 1. A draft is private

`POST /api/v1/posts` writes one `posts` row and one `post_targets` row per platform,
status `pending`. Nothing leaves the server. Media is stored in SQLite with a magic-byte
check (PNG/JPEG/WebP/MP4/WebM), an 8 MiB per-file cap and a 64 MiB per-user quota.

The request is validated **per platform before anything is stored**:

- is the adapter configured on this server (`missing` env list)?
- does the caption fit that platform's `maxChars`?
- does the platform accept media at all?
- are the platform-specific target fields present (`chatId`, `pageId`, `boardId`,
  `subreddit`, `channelId`, `phoneNumberId`+`recipient`, `igUserId`…)?
- if scheduling: is the account connected and not paused?

A failure returns `422 unpublishable` with one entry per problem:

```json
{"error":{"code":"unpublishable","message":"Some platforms cannot accept this post",
 "details":[{"platform":"Twitter","field":"caption","message":"Maximum 280 characters"}]}}
```

## 2. Scheduling and approval

`POST /posts/{id}/schedule` (or `publishNow`) moves targets to `queued` and sets
`scheduled_at` / `next_attempt_at`. `approved_at` records who decided and when.

An `Idempotency-Key` header makes creation safe to retry: the same key replays the
original response, a different body with the same key returns `409`.

## 3. The worker claims work atomically

Every tick (`server/queue.ts` → `tick()`):

1. **Recover leases.** Any target stuck in `publishing` past `lease_until` becomes
   `unknown` — never `queued`. A crashed worker may already have published.
2. **Select due.** `status='queued' AND next_attempt_at<=now`, oldest first, bounded.
3. **Rate limit.** A per-platform token bucket (`SOCIALHUB_RATE_*`) defers rather than
   hammers.
4. **Claim.** `UPDATE … SET status='publishing', lease_until=?, attempts=attempts+1
   WHERE id=? AND status='queued'` inside `BEGIN IMMEDIATE`. `changes===1` is the only
   way to own a delivery, so two workers can never publish the same target twice.
5. **Deliver.** Resolve a fresh token (refreshing within 60s of expiry, single-flight
   per account), attach media, call the adapter.
6. **Record.** Success writes `provider_post_id`, `provider_url`, `receipt_json`,
   `published_at`, and appends to `publish_attempts`.

## 4. Failure is classified, not guessed

| Provider result | Retried? | Final state | Why |
|---|---|---|---|
| `429` / `5xx` / connect error before send | yes, exponential backoff + jitter, honouring `Retry-After` | `queued` → `published` or `failed` after `max_attempts` | the provider rejected before doing work |
| `401` / `403` / not configured | no | `blocked` | the operator must reconnect |
| `400` / `422` (bad target, caption too long) | no | `failed` | retrying changes nothing |
| Timeout or connection reset after the request left | **no** | `unknown` | the post may exist; a retry could duplicate it |

`POST /jobs/{id}/retry` re-queues `failed`/`blocked`. For `unknown` it refuses unless
`{"force": true}` is sent — that is the operator accepting duplicate risk after
checking the platform.

## 5. Events and webhooks

Every state change emits a domain event, written to `events` (audit log) and fanned out
to active webhook endpoints:

```
post.created  post.updated  post.scheduled  post.cancelled  post.published  post.failed
publish.queued  publish.succeeded  publish.failed  publish.retrying  publish.unknown
connection.connected  connection.refreshed  connection.revoked  connection.paused
webhook.test
```

Deliveries carry:

```
POST /your/endpoint
X-SocialHub-Event: publish.succeeded
X-SocialHub-Delivery: 8f1c…
X-SocialHub-Signature: t=1766342400,v1=<hex hmac-sha256(secret, "t.body")>
```

Retries: up to 5, exponential from 30s, `Retry-After` respected. `410 Gone` disables the
endpoint automatically. A 4xx (other than 408/429) is treated as permanent.

Verification is one call in either SDK:

```ts
import {verifyWebhook} from '@socialhub/sdk';
app.post('/hook', async (req, res) => {
  if (!(await verifyWebhook({payload: req.rawBody, signature: req.get('X-SocialHub-Signature'), secret}))) return res.sendStatus(400);
  res.sendStatus(204);
});
```

## 6. Analytics

`GET /api/v1/analytics/overview` returns post counts by status, deliveries by
platform/status, attempts, success rate and p50/p95 delivery latency computed from
`publish_attempts`. No synthetic numbers: an empty workspace reports zeros.

## 7. Operating it

- Worker runs in-process (`SOCIALHUB_WORKER_ENABLED=true`, default). For cron-driven
  hosts set it to `false` and call `POST /api/v1/internal/tick` with
  `X-SocialHub-Tick: $SOCIALHUB_TICK_TOKEN` every minute.
- `GET /api/v1/openapi.json` is the machine-readable contract; `/api/v1/docs` is the
  human page.
- The legacy Telegram pipeline (`/api/pipeline`, `/api/connections/Telegram/send`)
  still exists and is unchanged; the new queue supersedes it for every platform,
  Telegram included.
