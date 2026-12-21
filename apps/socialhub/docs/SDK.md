# SDKs

Two official clients, same surface, no runtime dependencies. Both are tested against a
real local HTTP server, not a mocked transport.

| Package | Path | Install |
|---|---|---|
| `@socialhub/sdk` (TypeScript) | `packages/sdk-ts` | `npm install @socialhub/sdk` (or vendor the folder) |
| `socialhub-sdk` (Python) | `packages/sdk-python` | `pip install ./packages/sdk-python` |

Both wrap the same endpoints; see `docs/API.md` and `/api/v1/openapi.json`.

## TypeScript

```ts
import {SocialHub, verifyWebhook, RateLimitError} from '@socialhub/sdk';

const hub = new SocialHub({
  baseUrl: 'https://social.example.com',
  apiKey: process.env.SOCIALHUB_KEY!,
});

// 1. Which platforms are usable right now?
const providers = await hub.connections.providers();
const ready = providers.filter((p) => p.connection && !p.connection.paused);

// 2. Upload media once (8 MiB max) — the returned URL is signed and expiring.
const media = await hub.media.upload(new Uint8Array(buffer), 'image/png');

// 3. Create a scheduled post; retries are safe thanks to the idempotency key.
const post = await hub.posts.create(
  {
    caption: 'Shipping the pipeline today',
    platforms: ['Twitter', 'LinkedIn'],
    mediaId: media.id,
    scheduledAt: Date.now() + 60 * 60 * 1000,
  },
  {idempotencyKey: 'launch-2026-12'},
);

// 4. Publish immediately and read the per-platform receipts.
const published = await hub.posts.publish(post.id);
for (const target of published.targets) {
  console.log(target.platform, target.status, target.url ?? target.last_error);
}

// 5. Metrics.
const {deliveries} = await hub.analytics.overview();
console.log(deliveries.successRate, deliveries.latencyMs.p95);
```

Error handling:

```ts
try {
  await hub.posts.publish(post.id);
} catch (err) {
  if (err instanceof RateLimitError) await sleep(err.retryAfterMs ?? 1000);
  else if (err.retryable) retryLater(err);
  else throw err; // 4xx: fix the request, do not retry
}
```

Webhook receiver (framework-agnostic):

```ts
if (!(await verifyWebhook({payload: rawBody, signature: req.headers['x-socialhub-signature'], secret}))) {
  return res.status(400).end();
}
const event = JSON.parse(rawBody); // {id, type, created_at, data}
```

## Python

```python
from socialhub import SocialHub

hub = SocialHub("https://social.example.com", api_key=os.environ["SOCIALHUB_KEY"])

media = hub.media.upload(png_bytes, "image/png")
post = hub.posts.create(["Twitter", "LinkedIn"], caption="Ship it", media_id=media.id)
result = hub.posts.publish(post.id)

print(result.status)                       # 'published'
for target in result.targets:
    print(target.platform, target.status, target.url)

overview = hub.analytics.overview()
print(overview.deliveries.successRate)
```

Webhook receiver (Flask example):

```python
from socialhub import webhooks

@app.post("/socialhub/hook")
def hook():
    raw = request.get_data()
    if not webhooks.verify(raw, request.headers.get("X-SocialHub-Signature"), SECRET):
        return "", 400
    event = webhooks.parse(raw)
    ...
    return "", 204
```

Errors map to `AuthenticationError`, `PermissionDeniedError`, `ValidationError`,
`NotFoundError`, `RateLimitError`, `NetworkError` — all subclasses of `SocialHubError`
with `.status`, `.code`, `.details`, `.request_id` and `.retryable`.

## Retry policy (both SDKs)

- `GET`/`HEAD` and any request with an `Idempotency-Key`: retried on 408/429/5xx and
  network errors, exponential backoff with jitter, `Retry-After` honoured.
- `429` on any verb: always retried (the provider rejected before doing work).
- `5xx`/network on an unkeyed write: **not** retried — the write may have landed.
- Defaults: 3 attempts, 30s timeout, 400 ms base backoff.

## Testing the SDKs

```bash
cd packages/sdk-ts && npm test        # 7 tests, node:test, real HTTP server
cd packages/sdk-python && python3 -m unittest discover -s tests   # 7 tests
```
