# SocialHub Ultimate 3.0 — audit, integration and verification
CodesbyFebin • 21 December 2026

## Scope and provenance
Merged the user-provided Monopoly First Shorts Factory archive (4) into a separate /ultimate/ workspace without replacing the earlier authenticated SocialHub home or Factory. Archive (3) is superseded by (4); all its supplied media are present in (4). Retained the existing independently deployed CODEO project untouched, original backend, its connectors and queue, and the previous standalone V2 HTML as standalone/legacy-v2.html. V4's original user-supplied artwork is resized/compressed for delivery; 12 unique assets are retained, exact duplicates removed. No public licensing grant is inferred.

## Audit findings and actions
| Finding | Action |
|---|---|
| Missing app runner, package manifests and asset resolution | React 19, TypeScript, Vite, Tailwind build; reproducible root npm lock; imported container-only paths rewritten; bundled original image assets |
| Missing actions backend | Replaced with genuine IndexedDB records in standalone and account-scoped SQLite records via /api/ultimate/records in hosted build |
| Shared data across viewers | Hosted records require existing HttpOnly-session identity; SQL owner key and foreign key; CSRF origin and request-header validation, bounded records and quotas |
| Unrestricted collection names and record shapes | Shared validation allowlists collections, IDs, supported platforms, dates, scenes and receipts; stable natural keys; rejects user-declared provider success |
| False positive render/audio QA | Render dimensions and loudness remain unverified until actual media checks; package checks clearly separate from media and provider verification |
| Workflow export appeared runnable | Marked inactive, unconfigured n8n architecture blueprint; no external workflow submission or fabricated provider result |
| Template generation represented as AI | Story template studio remains deterministic; browser NLP uses TF-IDF vectors and iterative TextRank, authentic hosted OpenAI/Ollama request requires configured provider and explicit consent |
| Time zone ambiguity in reminders | IST (+05:30) parsed explicitly; scheduled items become due while pipeline view is open; manual posted state is a user record only |
| Native recording lacked failure handling/receipts | Recorder lock, visibility cancellation, encoder failure handling, release capture tracks, validate container, reject partial output, SHA-256 receipt, 720x1280/1280x720/720x720 |
| Video lost on refresh | Offline blobs in IndexedDB, quota and remove action; hosted browser clips explicitly session-only; server CODEO separately supports durable verified output |
| Backup limited subset | Validated stable-ID restore for episodes, channels, drafts, projects, receipts. Binary video exports remain separate. |
| External font/network dependency | Removed Google Fonts request; all scripts, styles and used art are embedded in single HTML file |
| Shared host renderer needed unsupported FFmpeg drawtext | Preserved previous real native Canvas-generated scene PNGs + FFmpeg motion/video and bundled licensed fonts; root shared-hosting profile plus factory dependency lock |
| Legacy live deploy at risk | Deliver additive /ultimate/ route and source package, no live deployment, DNS or provider changes |

## Local verification
- Node 24.24.0; TypeScript checks for original SocialHub, Factory and Ultimate. All three builds plus offline bundling passed.
- Original SocialHub backend: **12 passing** (test-only injected connector contracts do not establish live API behavior).
- Factory backend: **9 passing** (real scene PNG, frame motion, FFmpeg MP4, contact sheet, landscape/square, private media and persistence).
- Root shared hosting and new records tests: **3 passing** (single listener, registration invite, session bridge, real render/private import/manual scheduling; request/schema validation, cross-account denial, CSRF and idempotence).
- Browser offline: real local file load; five template episodes saved twice, count remains five; draft save, IST due transition; local NLP; invalid CODEO JSON rejected, real valid scene saved, MP4 encoded; ffprobe and SHA-256 validated; video and draft survived reload; backup export and reimport; platform/media/365-year planner; mobile layout; zero http/https requests or JS errors.
- Browser hosted (localhost actual combined server): unauthorized route redirected; authenticated SQLite save and reload; disabled unconfigured online AI; no CSP or JavaScript errors.
- Actual browser evidence: see verification receipt (video verification from ffprobe and SHA-256). Native recorder timing is approximate: intended 2 seconds, actual container duration 2.306833s. Browser capture is silent. No exact frame/duration guarantee.
- CI workflow includes Node, FFmpeg, tests, build and browser test, artifact. Remote CI results are separate from locally verified results.

## Remaining scope and acceptance
No live credentials or verified model/remote provider authorization were supplied for this run; OpenAI/Ollama live generation, external account authorization and publishing are **not** claimed verified. The original hosted Telegram text worker remains opt-in with explicit authorization; other automatic posting is not implemented. The 12 destinations are planning and manual-posting lanes. n8n is an inactive reference blueprint, not a production scheduler. Original imported API request examples must be checked against official platform documentation and configured/approved by operators before any live use. An external setup declaration does not represent authorization.

The V4 browser media workspace uses supplied images only; for custom image uploads and attaching local rendered video to drafts use the preserved V2 standalone or the separate authenticated hosted Factory. V4 hosted records and the old home/Factory data use separate schemas, all bound to the same account; full cross-workspace record sync is not implemented. Hosted browser video exports don't persist across browser reload; server-rendered factory video does. Offline file:// IndexedDB is browser/profile/path dependent; backups and file downloads are necessary. Privacy: the existing separate Factory data volume requires explicit operator deletion on SocialHub account deletion; new Ultimate records cascade with SocialHub account deletion. No host-specific live test, migration from prototype external records store, remote CI, or backups of actual production databases was performed. True public API compliance and fresh npm advisory scans remain deployment gates.

## Shared hosting
Node app on an existing Node-capable Hostinger plan, not static shared-only web hosting: install dependencies using npm ci, build npm run build, server entry server.mjs, Node 24 preferred. Use a new dedicated hostname or back up existing dedicated service before replacing, persistent private data path outside the release, TLS, secrets in environment. Never install or purchase a new plan without approval. See SHARED-HOSTING.md. Docker is an optional VPS profile, not required for shared hosting. No Docker runtime validation was run here.
