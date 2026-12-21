# Audit & review — SocialHub (December 2026)

Scope: `apps/socialhub` at `main` (commit `50a8b70`), plus the two exported frontend
archives supplied with the request. Method: read every server module, route table and
test, then run the suite (`npm ci`, `tsc --noEmit`, `npm test`, `npm run build`) on
Node 22.20.0.

Baseline before this change: 12/12 backend tests passed, typecheck clean, build clean.
So the findings below are not "the build is broken" — they are gaps between what the
product claims and what the code does.

## What the product claimed vs. what it did

| # | Severity | Finding | Evidence in `main` | Status in this change |
|---|---|---|---|---|
| 1 | **Critical** | No platform could actually publish. Every adapter ended at identity verification; `providerMeta` literally said "No publishing … implemented". | `server/connectors.ts` — 5 platforms implemented, all identity-only; 7 marked `planned`. | Fixed: 12 real publish adapters (`server/providers/*`). |
| 2 | **Critical** | No scheduler. Only Telegram text could be scheduled, via a separate pipeline with its own tables and states; nothing else could ever be delivered. | `server/pipeline.ts` — `approve` restricts to `platform==='Telegram' && !has_media`. | Fixed: durable `post_targets` queue with claims, leases, backoff (`server/queue.ts`). |
| 3 | **Critical** | No API. 40 routes existed, all session-cookie-only, unversioned, undocumented, unusable by any external system. | `server/app.ts` route table; `docs/API.md` (40 lines, no schemas). | Fixed: `/api/v1` + OpenAPI 3.1 + scoped API keys. |
| 4 | **High** | No SDK, so "automation" meant manual clicking. | No `packages/` directory. | Fixed: `@socialhub/sdk` (TS) and `socialhub-sdk` (Python), both tested over HTTP. |
| 5 | **High** | No outbound events. A caller could not learn that a publish succeeded or failed without polling. | No webhook code anywhere. | Fixed: signed webhooks, retries, delivery log, SSRF guard (`server/webhooks.ts`). |
| 6 | **High** | Media could never reach providers that pull by URL (Instagram, Pinterest, TikTok, Threads, WhatsApp media). | `/api/media/:id` is authenticated and `no-store`; adapters had no public URL. | Fixed: HMAC-signed, 15-minute public media URLs (`server/media.ts`). |
| 7 | **High** | OAuth was hardcoded to Google and X. Adding a platform meant editing `app.ts`. | `app.post('/api/oauth/google/start')`, `/api/oauth/x/start`. | Fixed: one generic PKCE engine driven by adapter metadata (`server/oauth2.ts`). |
| 8 | **Medium** | Retry semantics were all-or-nothing: one ambiguous send froze a job as `uncertain` with no operator path. | `pipeline.ts` `transition(...,'uncertain')` with no retry endpoint. | Fixed: typed error taxonomy, retry only when safe, explicit `force` for unconfirmed deliveries. |
| 9 | **Medium** | No idempotency. A double-clicked "publish" created two posts; a retried HTTP call could double-publish. | No `Idempotency-Key` handling. | Fixed: `idempotency_keys` table + header support on `POST /posts`. |
| 10 | **Medium** | No per-provider rate limiting; a loop could burn an entire daily quota in seconds. | None. | Fixed: per-platform token bucket + `Retry-After` handling. |
| 11 | **Medium** | No delivery receipts or audit trail per platform — only a JSON blob on the pipeline row. | `pipeline_jobs.receipt`. | Fixed: `publish_attempts` (append-only) + `receipt_json` per target. |
| 12 | **Medium** | Credentials could not be scoped: one session cookie = full power, forever. | Sessions only. | Fixed: API keys with 9 scopes, hashed at rest, revocable, expiring. |
| 13 | **Low** | CSRF hook would have blocked any server-to-server client even after an API existed. | `onRequest` hook requires `Origin` on every non-GET. | Fixed: bearer requests bypass the browser CSRF check; cookies still require it. |
| 14 | **Low** | `validMedia` lived in `app.ts`, so any new media path had to duplicate or import the HTTP layer. | `app.ts:261`. | Fixed: moved to `server/media.ts`, re-exported for compatibility. |
| 15 | **Low** | Provider error messages were flattened to "Provider rejected the request", hiding the real cause. | `connectors.ts` `jsonRequest`. | Fixed: provider's own message, code and `Retry-After` surface to the operator. |

## Architecture review of the parts that were already good

Kept as-is, deliberately:

- **Token vault**: AES-256-GCM with AAD bound to `user:platform`. The new
  `ConnectionService` uses the same scheme, so existing connections keep working.
- **Tenant isolation**: every query is scoped by a server-derived `user_id`. The new
  tables follow the same rule, including `post_targets` and `publish_attempts`.
- **Workspace revision CAS**: unchanged; drafts still save with optimistic concurrency.
- **Honest failure**: the old pipeline refused to fabricate success on ambiguity. The
  new queue keeps that rule — a timed-out publish becomes `unknown` and is never
  auto-retried, because the provider may already have accepted it.
- **No third-party CDN, no inline scripts**: the CSP stays tight; the new docs page is
  server-rendered with no external assets.

## Residual risk (not fixed here, and not pretended to be)

1. **No live provider traffic has been executed.** No credentials exist in this
   environment. Every adapter is verified against a mock provider server that asserts
   method, path, auth header and body shape — that is a contract test, not a live
   acceptance test. Each platform's app review, scopes and quota are still the
   operator's responsibility.
2. **Single-node SQLite.** The queue is safe for one writer process (conditional
   claims inside `BEGIN IMMEDIATE`), and safe against a second worker process on the
   same file, but it is not a distributed queue. Multi-replica deployments need
   Postgres/SQS and a re-review of the claim logic.
3. **Instagram/TikTok/Pinterest require a publicly reachable origin** for media. On
   localhost those platforms will reject the URL; the signed link is correct, the
   network is not.
4. **Webhook egress is allowlist-by-DNS, not by resolved IP.** Literal private IPs and
   `*.internal` / `*.local` are blocked; a DNS name resolving to a private address is
   not. Production should add resolution-time checks or an egress proxy.
5. **No email verification, password reset or MFA.** Unchanged from `main`; still a
   production gate.
6. **Browser E2E for the new panel is not in CI yet.** The panel is typechecked and
   bundled; Playwright coverage for it is the next step.

## How this was verified

```
cd apps/socialhub
npm ci
npx tsc --noEmit          # clean
npm test                  # 12 legacy + 24 new backend tests
npm run build             # vite production bundle
cd packages/sdk-ts   && npm test    # 7 tests
cd packages/sdk-python && python3 -m unittest discover -s tests   # 7 tests
```

Counts are from the run recorded in `docs/VERIFICATION.md`.
