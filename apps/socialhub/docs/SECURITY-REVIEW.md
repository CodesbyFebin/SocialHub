# Security review — v5.1 (December 2026)

Scope: the v5.0 surface that shipped in `4d6a4d8` — `/api/v1`, API keys, webhooks,
the publish queue, media signing and the CI integration test. Method: read the route
table, the auth/CSRF hook, the queue claim logic and the webhook lifecycle; then write
tests that try to break each guarantee.

## Findings and fixes

| # | Severity | Finding | Fix | Test |
|---|---|---|---|---|
| 1 | **High** | `POST /api/v1/internal/tick` could never be called by a scheduler. The global CSRF hook requires `Origin` + `X-SocialHub-Request` on every non-GET `/api/*`, and a cron job sends neither — so the documented external-tick mode returned `403` every time. | The hook now exempts requests carrying `X-SocialHub-Tick`. That header is the endpoint's own credential, and the route never reads cookies, so CSRF does not apply. Cookie-authenticated writes still require `Origin`. | `hardening-v51.test.ts` › *external tick requires the configured token* |
| 2 | **Medium** | The tick token was compared with `!==`. A string compare short-circuits on the first differing byte, which leaks the token prefix by timing. | Constant-time `timingSafeEqual` on equal-length buffers; length mismatch rejected without comparing. | same test: wrong token of the same length is rejected |
| 3 | **Medium** | `PATCH /api/v1/webhooks/:id` validated the URL far more loosely than `POST /api/v1/webhooks`. In production an operator could patch an endpoint to `http://` or to `169.254.169.254` / `10.x` / `192.168.x`, which creation refuses. | `WebhookService.update()` now applies the same protocol and private-address rules as `register()`. | `hardening-v51.test.ts` › *webhook URL rules apply to updates too* |
| 4 | **Medium** | `idempotency_keys` was written on every keyed `POST /posts` and never deleted. A busy account would grow the table indefinitely. | `PublishQueue.tick()` prunes keys older than 24 h (the documented replay window) once per pass. | `hardening-v51.test.ts` › *idempotency responses are pruned after 24h* |
| 5 | **Low** | The queue's final `UPDATE … SET status='published'` was unconditional on the row state. A worker that lost its lease (row already recovered to `unknown`, or cancelled by the owner) could still flip it to `published`. | The update is now `WHERE id=? AND status IN ('publishing','unknown')`; the receipt is still recorded, but a state another actor moved on from is never overwritten. | covered by the queue tests in `pipeline-v5.test.ts` |
| 6 | **Low** | Webhook receivers had timestamp tolerance (5 min) but no single-use semantics: a captured delivery could be replayed inside the window. | `createReplayGuard()` in `@socialhub/sdk` and `ReplayGuard` in `socialhub-sdk`: remembers `X-SocialHub-Delivery` ids for the tolerance window, bounded size, oldest evicted first. | `sdk-ts` test *replay guard accepts a delivery once*; Python `test_replay_guard_accepts_once_and_expires` |

## v6.0 additions (same branch, after the first review)

| # | Severity | Finding | Fix | Test |
|---|---|---|---|---|
| 7 | **High** | **Queue fencing.** The lease was identified only by worker id + timestamp. A worker whose lease expired, was recovered and re-claimed by another worker could still write its late result over the new owner's state. | Every claim now mints a random `lease_token`. All terminal writes (published / failed / retrying / unknown) are fenced on `lease_token = <mine> OR (status='unknown' AND lease_token IS NULL)`; a stale worker gets `stale: true`, its attempt is logged as `stale`, and an event `publish.stale` is emitted. Tokens are cleared on success, retry, cancel and lease recovery. Additive `ALTER TABLE` migration for existing databases. | `hardening-v51.test.ts` › *queue fencing: a worker that lost its lease cannot overwrite the worker that took over* |
| 8 | **High** | **SSRF by DNS.** The webhook guard checked the hostname string, not what it resolves to. `hooks.attacker.example` → `10.0.0.7` passed and the server would POST there. | In production each delivery now resolves the host (`dns.promises.lookup`), refuses if **any** answer is private/loopback/link-local/CGNAT/multicast/doc-range (IPv4 and IPv6, incl. `::ffff:` mapped), then connects to the **checked address** with an IP-pinned `https.request` (SNI/Host still from the URL, socket to the resolved IP). Redirects were already refused. Failure is permanent (delivery `dead`), not retried. | `hardening-v51.test.ts` › *SSRF guard: every private … range is refused* and *a public hostname that resolves to a private address is refused before any request* |

## v6.0 — multi-factor authentication (same branch)

- TOTP (RFC 6238, SHA-1, 6 digits, 30 s, ±1 step) implemented on `node:crypto` with no
  dependency; the RFC test vectors are asserted in `tests/mfa.test.ts`.
- Enrolment is two-step: `/api/auth/mfa/setup` stores a **pending** secret (encrypted
  with the vault, AAD `user:mfa`), `/api/auth/mfa/enable` only activates it after a
  valid code. 8 single-use recovery codes are issued once and stored as SHA-256 hashes.
- Login: `/api/auth/login` verifies the password, then returns
  `{mfa_required: true, challenge}` **without a session cookie**. The challenge is a
  random token stored hashed, valid 5 minutes, with a 5-attempt budget; the session is
  only created by `/api/auth/login/mfa` after a valid TOTP or unused recovery code.
- Recovery codes are burned on use; disable requires a current code and deletes the
  secret, codes and pending challenges.
- `GET /api/auth/me` now reports `mfaEnabled`.

## v6.0 RC2 additions (same branch)

| Finding | Fix | Test |
|---|---|---|
| **TOTP replay**: a valid 6-digit code could be reused inside its 30 s window (and the ±1 step tolerance widened that). | The matched time counter is stored (`mfa_credentials.last_counter`); any code whose counter is ≤ the stored one is refused, across processes and restarts. Enrolment also burns its counter. | `mfa.test.ts` › *replay protection* step: same code with a fresh challenge → 401 |
| **Email verification / password reset** did not exist. | Hashed, single-use, expiring tokens (`auth_tokens`); `/password/forgot` answers identically for unknown addresses; reset revokes every session and burns sibling tokens; verification flips `email_verified`. | `account.test.ts` (4 tests) |
| **Mailer**: a link must not be invented when no transport exists. | `MAIL_WEBHOOK_URL` transport (POST JSON); in production without it the endpoints return `503 not_configured`; dev uses a console outbox and returns the token **only** for that transport. | `account.test.ts` › webhook + production 503 |
| **Rate limiter was in-memory** — per process, reset on restart, so two workers each got the full budget. | Fixed-window counter in SQLite (`rate_counters`, one upsert … RETURNING), shared by every process on the database. | `hardening-v51.test.ts` › *two workers share one budget* |
| **Duplicate `ProviderError` classes** (connectors.ts vs errors.ts): errors thrown by the new modules were not recognised by the app error handler → 500 instead of 403/503. | connectors.ts now re-exports the single class from errors.ts. | account/voice tests assert 503/402 codes |
| **Zod validation errors** surfaced as 500. | The app error handler maps Zod issues to `400`. | password-reset weak password → 400 |
| **`INSERT INTO users VALUES(…)`** broke as soon as `email_verified` was added to `users` (registration returned 409 "already exists"). | Inserts name their columns; tests updated. | 57/57 suite |
| **Bulk migration** needed a safe path for the 11 episodes. | `records.import`: validate all, upsert by natural key, idempotent, duplicate ids inside a payload collapse to the last, quota checked. | `ultimate-episodes.test.mjs` › *records.import* |

## Controls that were already in place and re-verified

- **Tenant isolation**: every v1 query is scoped by a server-derived `user_id`; cross-account
  access returns 404. Covered by the 11-episode test (second account sees zero records)
  and the v5 API tests.
- **API keys**: 256-bit random, `shk_<prefix>_<secret>`, only a SHA-256 hash stored,
  revocable, optional expiry, 9 scopes, session-only creation. A `posts:read` key gets
  `403 insufficient_scope` on publish (tested).
- **CSRF**: cookie writes require `Origin` + `X-SocialHub-Request`; bearer/tick requests
  never rely on cookies, so they are exempt by construction.
- **Token storage**: AES-256-GCM, AAD bound to `user:platform`; a row copied to another
  account cannot be decrypted.
- **SSRF**: webhook URLs must be https in production, literal private IPs and
  `*.internal`/`*.local` are refused, redirects are not followed (`redirect: 'error'`),
  and the request body is the event payload only.
- **Media**: magic-byte validation, 8 MiB/file, 64 MiB/account, signed public links
  expire in 15 minutes and are HMAC-verified with a constant-time compare.
- **Queue**: atomic claim inside `BEGIN IMMEDIATE`; two workers on one database publish
  exactly once (tested on a real SQLite file, two connections).

## Residual risk (stated, not fixed)

1. **Single-node SQLite.** Safe for one writer process and for a second worker on the
   same file; not a distributed queue. Multi-replica needs Postgres/SQS.
2. **In-memory rate limiter.** Per-process token buckets; a multi-instance deployment
   multiplies the effective limit.
3. **DNS rebinding.** Fixed for webhook delivery (resolve → check → pin). The dev/test
   path (`NODE_ENV !== 'production'`) still uses `fetch` without pinning, because tests
   talk to 127.0.0.1; production never takes that branch.
4. **Idempotency race.** Two simultaneous requests with the same key can both miss the
   cache before either inserts. The PK prevents duplicate rows, not duplicate side effects.
   Use one worker or a unique insert-then-check if this matters.
5. **No email verification, password reset or MFA** — unchanged from `main`.
6. **No WAF / bot protection** in front of the API; rely on the platform.
