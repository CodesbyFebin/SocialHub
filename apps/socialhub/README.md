# SocialHub 2.0 — CodesbyFebin

Private social workspace based on the user's latest SocialHub export. The familiar dark feed, Stories, search, Explore, messaging, profile and account-linking controls are retained. Production accounts start empty; a clearly marked, nonpersistent sample preview preserves the supplied example content. There is no email lookup or simulated platform authorization.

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

| Provider | Authorization in this release | Implemented operation | Live proof |
|---|---|---|---|
| Google | Web OAuth authorization-code + PKCE, verified email | SocialHub login | Credentials required |
| YouTube | Independent Google OAuth consent, youtube.readonly, refresh | Owned channel identity | Credentials/channel required |
| Instagram | Import app-issued professional-account access token | Identity check | Meta approval/token required |
| Facebook | Import app-issued user/Page access token | Identity check | Meta approval/token required |
| X | Web OAuth with PKCE and refresh, or import user-context token | Identity check | X app access/token required |
| Telegram | Bot token | getMe, explicitly confirmed sendMessage | Bot/chat credentials required |

No platform feed sync, DM aggregation, publish-to-all, personal Telegram login, external moderation, analytics, multi-account-per-provider, or background scheduler is claimed. A target label on a draft does not imply an external connection. "Verify now" calls provider identity, not a full synchronization. Pausing blocks supported requests; disconnect removes the local token. Revoke permissions in the provider's account settings as needed. For Google/YouTube, reconsent if renewal fails.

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
