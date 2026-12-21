# SocialHub Ultimate 5.0 — archive audit, merge and acceptance
**CodesbyFebin** · 2026-12-21

## Inputs and scope
- Baseline: Ultimate 4.0, GitHub commit 6916b75715ab53bb45465397031db644a7ed9cb0 (PR #2).
- Incoming: Socialhub+All+One+Social (7).tar.gz. Inspected seven regular files, no path traversal, no symlinks. App.tsx has 2,360 lines and 24 navigation views. Four WebP assets match the baseline imagery; the baseline versions are resized/compressed (128×128 comparison mean absolute RGB differences below 1.6/255 per channel). Retained optimized images instead of duplicating 2.7 MB of original source imagery. Source archive SHA-256: 2f72518575044dae8adfb894ad667085620fed10d7ba24ac48155248811f86cd. This is a React frontend export, not a self-contained backend or production repository. The .clippy manifest is not a runnable dependency manifest.
- Existing home, SocialHub authenticated account/connection controls, factory, CODEO, Story Studio, 365-day ledger, browser renderer, private publishing pipeline, and 4.0 unified database remain. New Operations Studio merges the distinct workflow concepts into the existing UI rather than installing the unsafe demo implementation. Standalone legacy-v2 remains in the package.

## Findings and remediation
| Severity | Finding in incoming archive | 5.0 remediation |
|---|---|---|
| Critical | Seeded Connected demo accounts, fabricated live URLs/acknowledgements, togglable demo-provider status | Do not import seed operational records; 16 planning destinations distinct from actual authenticated connections. Existing 4.0 real Upload-Post and native Telegram adapter remain credential-gated. |
| Critical | Prototype posts to relative actions endpoint, no runnable server; API key/vault state serialized with arbitrary workspace object | Route all operations through authenticated existing owner-scoped SQLite or local IndexedDB. Strict per-collection schema; no tokens/secret fields accepted. |
| High | Untrusted import shallow-spreads arbitrary data and seeds missing arrays; can preserve fake provider state | Typed rows, bounded input, strict enums, URL and date validation, quotas; CSV imports start as private drafts. User-imported metrics explicitly marked; backups do not recreate executed decisions. |
| High | Timer/state changes claim render/export, fake progress, estimated speaker and silence labels | Actual private source video upload + FFmpeg trim/crop/optional captions/audio, real codec-probed manifest. Offline source clip recorded using Canvas + MediaRecorder (silent). Transcript ranking uses transparent text heuristic and only explicit timestamps; no invented diarization or retention. |
| High | Agent approval merely assigned an invented receipt and hash | Immutable owner-scoped proposals; approved create-draft, schedule-approved-draft, draft-reply actions execute atomically in SQLite/IndexedDB and persist actual resulting record IDs. Repeated approve returns existing result; no external actions. |
| High | Approval states mutable independently of content, false publication claims | State-transition validation, content edits reset review, no automatic real publishing without an explicit video approval. |
| High | Fake inbox replies, moderation, automated runs and scheduled watchers | Manual message import, actual local triage, keyword-rule evaluation produces real approval proposals; external reply sending, auto-moderation and event ingestion are not claimed. |
| Medium | Seeded views/revenue, retention curve and hash-generated virality | Starts empty. Import user observations, compute actual sums and views-weighted retention, separate currencies. Scores are text heuristics only. No provider verification inferred. |
| Medium | Persistent character appearances increment without an episode relationship | Create character profiles and link actual editorial drafts; appearance indicator is count of linked drafts, not a generated video identity guarantee. |
| Medium | Asset rights and expiry metadata misrepresented as verified | User-declared asset rights register, expiry warning, no licensing verification claim. |
| Medium | Release/CI and database sync checklists could imply success without execution | Real runtime health checks, actual private database read, local backup/restore, real repository and Actions links. Provider live tests and Hostinger deployment remain externally gated. |
| Medium | Previous 4.0 publishing ledger omitted explicit audience/AI disclosure | Additive approval_json column migration, store made-for-kids, synthetic-media, approval timestamp; no credentials; terminal receipts are not automatically downgraded. |
| Medium | Fetching every operations collection after each action would exceed normal request limit | Single authenticated batch-list endpoint, also implemented offline; owner separation tested. |

## All 24 archive views: merge map
| Incoming view | 5.0 destination and actual operation |
|---|---|
| Command Center | Operations Studio: derived brand counters and access to factory |
| Agentic Pipeline | Existing Content pipeline & real Video Automation; Operations approval gateway |
| Unified DB Sync | Operations DB Sync & Release; shared SQLite (hosted), IndexedDB (offline), validated backups |
| Publishing Engine | 4.0 Video Automation, real authorized Upload-Post submission/status, native Telegram; completed clip renders can now be selected too |
| Malayalam Voice | 4.0 Sarvam credentials/consent-gated engine; no mock TTS |
| Finished Video | Actual FFmpeg/MediaRecorder exports and manifests |
| Clip Factory | Real source clip range/crop, transcript ranking with explicit timestamp evidence |
| Character Engine | Persistent owner/brand profiles and draft linkage |
| Agent Gateway | Actual local review-gated execution; no deployed remote MCP claim |
| Release & CI | Actual runtime health checks and repository/Actions links |
| Content Factory | Existing Factory Channels / Story Template Studio plus editorial templates |
| Shorts Factory · 1825 | Existing 365-day plan and 5-channel ledger |
| AI Factory | Existing real configured LLM + local extractive text analysis |
| CODEO Studio | Existing browser and server CODEO render/verification |
| Video Polish | Clip aspect ratio, captions, trim, audio preservation in hosted mode |
| Composer | Multi-brand editorial fields, channel limits, character references and private drafts |
| Calendar & 365 | Real calendar/date/time review, CSV import; existing ledger |
| Approvals | Actual state transitions + pending/rejected/executed proposals |
| Unified Inbox | Manual source message import, priority, assignment, reply drafts and resolution |
| Analytics & Learn | User-imported post metrics and transparent aggregates |
| Channels (16) | 16-platform planning catalogue without fake connection state; existing actual account settings |
| Automations & API | Inbox keyword-to-proposal evaluator, original API+n8n blueprint; no fake webhook execution |
| Ledger & System | Existing publication ledger, new approval records/DB checks and backups |
| Media & Templates | Persistent rights register and templates, actual factory media uploads |

## Deployment
Existing Node.js-capable Hostinger shared profile; Node 24 recommended, one listener server.mjs, persistent private data outside release, HTTPS PUBLIC_ORIGIN, npm ci. See SHARED-HOSTING.md and ULTIMATE-4.0.md. Back up private directory/SQLite consistently before upgrading. New ops_* records are additive in ultimate_records, and publication approval column is migrated on startup. 3.0/4.0 records remain. Account deletion cascades operations rows. Do not configure secrets in HTML or source.

## Acceptance and limits
- New source archive is a UI prototype with seed data, not actual user workspace records. The seeded operational claims were intentionally excluded. Original interface styling and mock-only implementations were not copied wholesale; new operations UI is additive rather than a pixel-identical second implementation.
- Planning catalog inclusion does not verify API capability or authorization. Existing real provider architecture remains subject to authorization. External AI/Sarvam/publishing requires real credentials and consent. No live posting or new Hostinger deployment has been performed here.
- Remote MCP transport, externally synchronized inboxes/analytics, webhook and RSS/GitHub watchers, remote scheduling beyond existing verified contracts, automatic face tracking/multi-speaker diarization, automatic speech transcription, actual character likeness/voice consistency, and Malayalam caption font shaping are not implemented or verified. They were prototype claims, not working services in the archive. Manual workflows remain and never fabricate external results.
- Operations scheduler stores local editorial dates in IST; it does not send posts. Real provider publication remains in Video Automation. Offline clip rendering is deliberately silent; hosted FFmpeg preserves original audio if requested.
- Backup import reopens editorial drafts for review and skips historical executed/rejected requests rather than forge decisions; server database backup retains those decisions and all actual stored rows. User-imported metrics are not independent provider receipts.
- Browser client chunk is larger than 500 kB because standalone includes self-contained source/assets; Vite warns, build succeeds. No CDN dependency. 
- See verification/ for actual test outputs and FFprobe/SHA-256 clip receipts. Remote CI must be checked on the new branch; test results are not live provider evidence.
