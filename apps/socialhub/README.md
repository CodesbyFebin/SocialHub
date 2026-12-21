# SocialHub 5.0 — CodesbyFebin

Private social workspace based on the user's latest SocialHub export. The familiar dark feed, Stories, search, Explore, messaging, profile and account-linking controls are retained. Production accounts start empty; a clearly marked, nonpersistent sample preview preserves the supplied example content. There is no email lookup or simulated platform authorization.

## What changed in 5.0 (wired automation)

`main` could verify accounts but never publish, schedule, or be called by anything
outside the browser. 5.0 closes that gap end to end:

- **12 real publish adapters** (`server/providers/`): X, LinkedIn, Facebook, Instagram,
  Threads, YouTube, Telegram, TikTok, Pinterest, Reddit, Discord, WhatsApp — real
  endpoints, real auth headers, real payloads, each verified by contract tests against a
  mock provider server.
- **Durable queue** (`server/queue.ts`): atomic claims, leases, exponential backoff,
  `Retry-After`, per-platform rate buckets, append-only attempt log, and a hard rule
  that ambiguous deliveries become `unknown` instead of being retried.
- **Versioned API** `/api/v1` with scoped API keys, idempotency keys, cursor pagination,
  an OpenAPI 3.1 document at `/api/v1/openapi.json` and a docs page at `/api/v1/docs`.
- **Signed webhooks** (`server/webhooks.ts`): HMAC-SHA256, retries, delivery log,
  SSRF guard, auto-disable on `410 Gone`.
- **Two SDKs**: `packages/sdk-ts` (`@socialhub/sdk`) and `packages/sdk-python`
  (`socialhub-sdk`), both with typed errors and webhook verification.
- **UI**: a new **Automation** panel (queue, publish, accounts, analytics, webhooks,
  API keys) wired to the v1 API, plus a full **landing hero** (`src/Landing.tsx`) that
  replaces the bare sign-in box: brand bar, product tiles, the
  Generate → Monitor rail, a workspace mock and all 22 scheduled Indian languages.
  Everything is CSS and inline SVG — no remote fonts or images, so the CSP is unchanged.

Read the detail: [audit & review](docs/AUDIT.md) · [workflow](docs/WORKFLOW.md) ·
[API](docs/API.md) · [SDKs](docs/SDK.md) · [security](docs/SECURITY.md).

## Quick start

Use Node 24.x (Node 22.13+ supported by configuration; CI tests both):

```sh
npm ci
npm run build
npm start
```

Open http://localhost:3000, create a private account, then create a draft. To load local .env values run `node --env-file=.env --experimental-strip-types server/index.ts`. For frontend development run `npm run dev:api` and `npm run dev` in separate terminals (Vite proxy). Production requires HTTPS PUBLIC_ORIGIN, an externally configured 32-byte base64 TOKEN_VAULT_KEY, and durable storage.

## What's real

- Local private accounts with scrypt password hashing, random opaque HttpOnly session cookies, server-side session storage, origin protection, rate limits and security headers.
- Google OAuth sign-in (requires configured Google credentials); verified Google userinfo, never auto-merges an existing email-only account. Independently consent to YouTube read-only channel identity.
- SQLite database (schema version 1, WAL, ownership and foreign keys). Optimistic revision locking prevents stale workspace writes; failed saves are visible with retry and local export.
- Draft posts / stories, private media upload with file signatures and quotas, real video playback for uploaded videos, comments, saves, likes, reposts, profiles, local message drafts, sample-only stories/groups/people/trends.
- Credential-verified official connector requests, encrypted with AES-256-GCM and bound to account/provider. Provider identity is not supplied by the client.
- Telegram bot text send only after explicit recipient, message, confirmation, and actual provider response. Message IDs stored in event history. No automatic replies.
- JSON account export (metadata and draft content; media downloaded individually from authenticated media endpoints), account deletion, local connector pause/unlink.
- Production build, API tests, Playwright integration tests, CI, Docker and Hostinger instructions.

## Capability matrix

`Auth` is what the server can do once the operator supplies credentials; `Publish` is
implemented in code and covered by a contract test. **No live provider call has been
made from this repository** — that needs real apps, review status and quota.

| Provider | Auth | Publish operation | Target fields | Notes |
|---|---|---|---|---|
| X | OAuth 2.0 + PKCE, refresh, or token import | `POST /2/tweets` (+ `/2/media/upload`) | — | 280 chars |
| LinkedIn | OAuth 2.0, refresh | `POST /rest/posts` (+ image upload) | — | versioned `LinkedIn-Version` header |
| Facebook | OAuth 2.0, or Page token | `/{page-id}/feed`, `/photos`, `/videos` | `pageId` | Page posting only |
| Instagram | OAuth 2.0, or token import | container + `media_publish` | `igUserId` (optional) | media must be publicly fetchable |
| Threads | OAuth 2.0, refresh | container + `threads_publish` | `threadsUserId` (optional) | text/image/video |
| YouTube | Google OAuth, refresh | `videos.insert` multipart upload | `privacyStatus` | video only |
| Telegram | Bot token | `sendMessage`, `sendPhoto`, `sendVideo` | `chatId` | works without server credentials |
| TikTok | OAuth 2.0 + PKCE, refresh | `video/init` + chunked upload | `privacy` | direct post needs an audited app |
| Pinterest | OAuth 2.0, refresh | `POST /v5/pins` | `boardId` | image or video |
| Reddit | OAuth 2.0, refresh | `POST /api/submit` | `subreddit` | self or link post |
| Discord | Bot token | `POST /channels/{id}/messages` | `channelId` | text or file |
| WhatsApp | Cloud API token | `POST /{phone-id}/messages` | `phoneNumberId`, `recipient` | template rules apply |

No platform feed sync, DM aggregation, inbox access or personal Telegram login is
claimed. A target label on a draft does not imply an external connection. "Verify"
calls provider identity, not a full synchronization. Pausing blocks new deliveries;
disconnect removes the local token. Revoke permissions in the provider's settings too.

## Tests

```sh
npm run typecheck
npm test
npm run build
npx playwright install --with-deps chromium
npm run test:browser
npm audit --audit-level=high
```

Provider contract tests use an injected transport inside tests only. Production uses native fetch with fixed HTTPS official endpoints, redirect denial and timeouts. Never edit credentials into code.

## Deploy

See [Hostinger](docs/HOSTINGER.md), [Security](docs/SECURITY.md), and [API](docs/API.md). No deployment or repository publication is assumed.

## Attribution

CodesbyFebin. Original source and four supplied WebP assets came from user-provided SocialHub archives; the sample content is fictional/demo. Confirm rights before public distribution. No license grant is inferred from an uploaded file.
