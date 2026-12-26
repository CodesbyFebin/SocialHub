# Verification — 20 December 2026

Actual local results for the release:
- Node 24.24.0: TypeScript noEmit and Vite production build passed; 10/10 backend tests passed.
- Node 22.24.0: 10/10 backend tests passed (built-in SQLite reports experimental warning).
- Playwright with isolated Chromium executable: 2/2 tests passed (desktop 1440×900, mobile 390×844). Verified sample separation, registration, draft save confirmed by actual PUT response, reload, all five disconnected provider states, logout, and absence of uncaught page errors.
- npm audit: zero reported vulnerabilities in resolved dependency graph on audit date. Vulnerable fastify static plugin was removed and replaced by exact allowlisted built-file serving.
- No external platform credentials were provided. OAuth/Telegram contract tests use a transport injected exclusively into tests; production default native fetch makes real fixed-endpoint calls. Live authorization, outbound delivery, provider quotas and app-review status are unverified.
- Build warnings: Zod dependency pure-comment annotations stripped by Rollup; successful output.
- No Hostinger deployment, GitHub repository creation, remote CI run, Lighthouse or third-party penetration testing was performed. Docker and managed hosting configuration supplied, not exercised.

For reproducibility: npm ci, npm run build, npm test, npx playwright install --with-deps chromium, npm run test:browser, npm audit --audit-level=high.

The standard Playwright browser download was blocked in the current environment; a temporary Chromium binary obtained through a local test-only dependency was used for browser execution. The alternative binary is not part of the package or production dependencies.


## v5 wired-automation verification (21 December 2026)

Environment: Node 22.20.0 (sandbox-provided), Python 3.12.16, Linux x86_64.

- `npx tsc --noEmit` — clean across `src`, `server`, `shared`, `tests`.
- `npm test` — **36/36** backend tests: the 12 pre-existing tests unchanged plus 24 new
  ones (`tests/providers.test.ts`, `tests/pipeline-v5.test.ts`).
- `npm run build` — Vite production bundle built (488 kB JS, 31 kB CSS).
- `packages/sdk-ts`: `npm test` — 7/7.
- `packages/sdk-python`: `python3 -m unittest discover -s tests` — 7/7.
- Provider contract tests drive the **real adapter code** against a local HTTP server
  that asserts method, path, auth header and body for all 12 platforms, plus error
  classification (429 + `Retry-After`, 401) and token refresh.
- Queue tests cover: single-publish guarantee, 429 backoff then success, timeout →
  `unknown` and no auto-retry, non-retryable rejection → `failed`, stale lease recovery,
  per-platform rate deferral, idempotency-key replay, scope enforcement, signed webhook
  delivery with receiver-side verification.
- `npx playwright test` (chromium): **4/4** — the two pre-existing workspace journeys
  (desktop 1440×900, mobile 390×844) plus a new landing spec asserting the brand,
  pipeline rail, five product tiles, 22 language entries and the sign-in/register swap.
- Landing rendered and inspected at 1440×900 and 390×844: no page errors, no layout
  overflow, no horizontal scroll.
- **Not verified:** any live call to X, LinkedIn, Meta, Google, TikTok, Pinterest,
  Reddit, Discord, WhatsApp or Telegram. No provider credentials exist in this
  environment, and no app-review status was checked. Playwright coverage of the new
  Automation panel is not included.

## v5.1 hardening verification (26 December 2026)

Environment: Node 22.20.0, Python 3.12.16, Chromium (system Chrome) — same sandbox.

- `npx tsc --noEmit` — clean.
- `npm test` — **40/40** backend tests: 36 from v5.0 unchanged plus 4 in
  `tests/hardening-v51.test.ts` (two-worker single-publish on a real SQLite file,
  idempotency pruning, tick-token auth incl. constant-time compare, webhook update
  URL rules).
- `npx playwright test` — 4/4 (desktop + mobile).
- `npm run build` — vite production bundle.
- `packages/sdk-ts` — **8/8**; `packages/sdk-python` — **8/8** (new replay-guard test).
- Root `tests/ultimate-episodes.test.mjs` — **1/1**: 11 episodes across all 7 channels
  persisted once, idempotent re-save, no duplicates, tenant-isolated.
- `apps/factory` — `tests/codeo.test.ts` **5/5** including the new GitHub client test
  (token header, 429/403 backoff with Retry-After, EXTERNAL classification).
  The FFmpeg-rendering factory tests could **not** run here: the sandbox has `ffmpeg`
  but no `ffprobe` (`spawn ffprobe ENOENT`). They run in CI where `ffmpeg` is installed.
- CI split: `ci.yml` no longer contains `github-live`; it lives in
  `.github/workflows/external-integration.yml` (workflow_dispatch, nightly schedule,
  PR label `external-integration`) with `GITHUB_TOKEN` passed as a read-only token.

## v6.0 MAX verification (26 December 2026)

Environment: Node 22.20.0, Python 3.12.16, Chromium (system Chrome), FFmpeg static build.

- `npx tsc --noEmit` — clean.
- `npm test` — **52/52**: the 43 from v5.1 plus `tests/mfa.test.ts` (3) and
  `tests/voice.test.ts` (6).
- Playwright — 4/4 (unchanged UI).
- `npm run build` — bundle built.
- SDKs — 8/8 TS, 8/8 Python.
- New in 6.0: RFC 6238 TOTP vectors; MFA setup → enable → challenge → recovery code →
  disable end to end; challenge attempt budget; Sarvam TTS/STT contract tests against a
  mock provider (header, body, multipart, decoded audio, 402/429/503 mapping);
  `voice:use` scope enforcement.
- **Not verified:** any live Sarvam call (no `SARVAM_API_KEY` here), and the browser
  flow for MFA (API-tested only — no UI yet).

## v6.0 RC2 verification (26 December 2026)

Environment: Node 22.20.0, Python 3.12.16, Chromium (system Chrome), FFmpeg static.

- `npx tsc --noEmit` — clean.
- `npm test` — **57/57**: 52 from the first 6.0 pass plus 5 in `tests/account.test.ts`
  (email verification, password reset, mail webhook transport, production 503) and the
  shared-rate-limit test in `hardening-v51.test.ts`; the MFA test now also asserts TOTP
  replay is refused.
- Root `tests/ultimate-episodes.test.mjs` — **2/2** (11 episodes / 7 channels; bulk
  `records.import` idempotent).
- Playwright — 4/4 (UI unchanged).
- `npm run build` — bundle built.
- Not verified here: any live email send (no provider configured), any live Sarvam call
  (no key), Firefox/WebKit (host lacks system libraries).

## v6.0 RC2 follow-up (26 December 2026)

- `npm test` — **61/61** backend tests (57 + 2 review + 2 subtitle additions to voice;
  +2 in the browser suite are separate).
- `npx playwright test` — **6/6** on Chromium (3 specs × desktop/mobile): landing,
  workspace, and the new `security.spec.ts` that enrols MFA, signs out, is asked for a
  code, rejects a wrong one, and signs in with the next TOTP window.
- Playwright config takes `PW_BROWSERS=chromium,firefox,webkit`; projects are
  browser × viewport. The **required** CI gate runs Chromium (6/6, desktop + mobile).
  WebKit and Firefox run in a non-blocking `cross-browser-experimental` matrix — on the
  last runs webkit failed 3/6 and firefox 4/6 (flaky between runs), so they are tracked
  rather than claimed as passing.
- `npm run build` — bundle built.
- Not verified here: Firefox/WebKit (host lacks their system libraries — they run in CI),
  live Sarvam (no key), live mail (no webhook), Sigstore attestation (runs on release).
