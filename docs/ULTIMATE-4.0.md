# SocialHub Ultimate 4.0 — CodesbyFebin

## Release architecture
Shared hosting is the target. Run Node 24, a single HTTPS application with startup file `server.mjs`. SocialHub records, connections, private media, pipeline and CODEO/factory metadata now live in one SQLite database (`SOCIALHUB_DATA_DIR/socialhub.sqlite`). The two Fastify apps share authenticated immutable user IDs. Factory tables are namespaced; the existing standalone CODEO application still uses a separate database when run independently. Native media remains in private filesystem directories; database backups alone do not include rendered files.

The 3.0 factory.sqlite is opened read-only on first startup. Only legacy shared users whose immutable IDs still exist in SocialHub are copied; personal standalone users are deliberately not imported. Migration is transactional and idempotent. Preserve the old database until recovery has been confirmed; the legacy file retains its data. Account deletion cascades shared metadata and removes its known media files, but cannot revoke already submitted external posts or erase legacy backups.

## Video Automation
Open the hosted Ultimate workspace, select Video Automation, enter English scene text (1–8 scenes) and choose the ratio, 1–20 seconds per scene. Generate narration from configured OpenAI/Ollama if desired, review it, or supply your own text. For Sarvam choose Malayalam, consent to external processing, and submit. A durable render record compiles bounded declarative CODEO scenes, synthesizes real WAV narration, grows the timeline when feasible, muxes audio, encodes H.264/AAC MP4, probes output and stores SHA-256/contact-sheet proof. No generated images or motion beyond CODEO scene animation are claimed. English caption timing is estimated, not speech alignment. Malayalam narration is supported by Sarvam; Malayalam card/caption shaping is not implemented. Native flite is English only. If provider authorization, duration or codecs fail, render fails, never silently substitutes voice. A restart marks interrupted work failed, not successful; submit a new run after review. A repeated request ID cannot enqueue a duplicate.

## Provider configuration (existing Hostinger plan)
Set in hPanel environment settings, never in public HTML, GitHub source or chat:
- PUBLIC_ORIGIN: your application's HTTPS URL
- SOCIALHUB_DATA_DIR: persistent private path outside the release
- REGISTRATION_OPEN and SOCIALHUB_REGISTRATION_KEY: restrict signup to trusted users
- AUTOMATION_OWNER_ID: exact immutable UUID shown in Automation after sign-in
- SARVAM_API_KEY: real service key; Bulbul v3 / shubh / ml-IN, official REST WAV API
- UPLOAD_POST_API_KEY and UPLOAD_POST_PROFILE: authorized real provider key and profile (link accounts on provider dashboard individually)
- OPENAI_API_KEY plus OPENAI_MODEL or OLLAMA_ORIGIN plus OLLAMA_MODEL: optional real text generation
No new VPS or subscription is necessary for the code, but provider charges, quotas and shared-host resource limitations may apply. Paid provider routes are restricted to the configured immutable owner on shared hosting. No credentials or provider responses are shipped.

## Real publishing
Only completed, SHA-256-verified MP4 files (up to 32 MiB) can be submitted. Select a destination and exact account profile, review caption, audience/disclosure and optional future schedule, and explicitly authorize. The real Upload-Post official multipart endpoint submits one platform per request with a unique request ID, external ID and Idempotency-Key. The provider handles scheduling in UTC; the local worker only reconciles status and never re-uploads automatically. Pending, unknown, failed, manual-draft and provider-confirmed outcomes stay distinct. A public HTTPS post URL and explicit success in a terminal provider result are required before the local status becomes published; the app has not independently confirmed the remote public page. Lost/ambiguous responses are recorded unknown, not retried. Provider job/request IDs are used to reconcile; if scheduled receipt is lost, provider-dashboard reconciliation may be needed. No public posting occurred during local validation.

The documented video endpoint lists YouTube, Instagram, Facebook, X, Telegram, TikTok, LinkedIn, Pinterest, Threads and Discord among its capabilities. Platform account links, permissions, plan quotas, media requirements and destination-specific defaults must be configured on the provider; the UI does not pretend they are connected or guarantee acceptance. Reddit is currently unavailable on that provider's documented video endpoint; WhatsApp remains manual. Native Telegram scheduler in SocialHub is preserved. No Gmail auto-sign-in to social networks. Cancellation/unpublish/edit of provider-side uploads and cross-platform metrics are not implemented in this release. Use the provider dashboard. Accepted schedules can survive app suspension, but local status polling requires an active server.

Official contracts checked:
- https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/rest-api
- https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/how-to/set-the-language
- https://docs.upload-post.com/api/upload-video
- https://docs.upload-post.com/api/upload-status/

## Deployment & acceptance
Back up the private directory and SQLite database consistently while stopped; preserve vault.key. Deploy the ZIP to a dedicated existing Node.js app, use Node 24 and startup server.mjs, install dependencies with npm ci (optional native binary packages may require installation access), then start. ZIP contains prebuilt browser assets. Run npm run build only if rebuilding. Do not use static-only hosting for backend endpoints. Verify /api/health and /factory/api/health, sign in, check migration and create a small video. Confirm credentials are configured privately before a real Sarvam test, and separately authorize a specific destination and test video before posting; inspect the actual platform URL. Keep existing domain/email/DNS settings. Roll back using the stopped pre-upgrade backup, not by running an old release against the new database. The older Docker/VPS profile is retained for backward compatibility, not the verified unified shared deployment.

## Local verification
See verification/ for real FFmpeg MP4 and manifest, browser video and receipt, and test logs. Provider keys were absent locally: Sarvam and Upload-Post implementation contracts are checked, missing-key paths tested; live API calls/scheduled external publication and remote Hostinger deployment are unverified. Browser edition is fully offline (IndexedDB and actual native silent video). It does not contain API keys, access the unified SQLite DB or automate remote publishing.

Tests: npm run typecheck; npm run typecheck --prefix apps/factory; npm run typecheck --prefix apps/socialhub; npm run build; npm test; npm test --prefix apps/factory; npm test --prefix apps/socialhub; npm run test:browser; node tests/ultimate-hosted-browser.mjs.

For an explicitly authorized real Sarvam API smoke test, set VERIFY_REAL_SARVAM=yes (environment variable spelling: VERIFY_REAL_SARVAM) and SARVAM_API_KEY privately, then run `node scripts/verify-sarvam.mjs`. The test makes one actual request, FFprobes the WAV and prints a request ID/duration/digest. Complete hosted pipeline acceptance additionally requires rendering a Malayalam video and reviewing it. The AI storyboard endpoint uses the configured real LLM; malformed output is rejected rather than replaced by synthetic examples.
