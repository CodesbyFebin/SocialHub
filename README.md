# SocialHub — CodesbyFebin

**One workspace. Every authorized platform. One content factory.**

SocialHub's north star is a consent-first content production and distribution pipeline: generate → edit → render → approve → schedule → publish → monitor. A single public origin connects the social workspace and AI Shorts & Video Factory using the same SocialHub session and immutable account ID. No automatic account matching or simulated provider success.

## Standalone HTML5 edition

[Download SocialHub 2.0 + CODEO Studio (single HTML file)](https://raw.githubusercontent.com/CodesbyFebin/SocialHub/main/standalone/index.html). Save the file and open it locally in a recent Chrome or Edge browser. No installation, server or network connection is required at runtime.

The standalone edition includes the 12-platform draft workspace, extractive TF-IDF/TextRank script analysis, CODEO JSON scene editing, Canvas/MediaRecorder video rendering (MP4 when supported, WebM otherwise), local reminders and IndexedDB persistence. Video exports include SHA-256 receipts. Browser recording is silent and may differ from the planned duration; keep the tab visible while recording. Browser storage is device/profile specific. JSON backups do not include rendered video bytes; download those separately.

This is a separate offline edition, not a replacement for the authenticated hosted app. It does not perform OAuth, LLM generation, background scheduling or external platform publishing. Marking a post as sent is a local manual record only.

## Current release

- [CODEO Studio](docs/CODEO-INTEGRATION.md): dedicated authenticated code-to-video section, public GitHub repo scan with a persisted source snapshot, editable scene code, true FFmpeg motion clips, scene SRT, verified contact sheet, private draft handoff. The independent CODEO project is unchanged.

- `/` SocialHub 2.0: private drafts, media, account connections and official provider identity checks. Telegram text sending only when explicitly confirmed and a real bot/chat is authorized.
- `/factory/` AI Shorts & Video Factory 2.0: local extractive NLP, genuine optional OpenAI or private Ollama text generation, FFmpeg rendering and offline English voiceover; private drafts, planner, clip editing and verified output.
- Single login in the combined deployment. Factory verifies the SocialHub session server-side for each protected request; shared-mode registration/login endpoints are rejected. No cross-provider credential sharing.
- A direct authenticated handoff imports verified MP4 files (up to 8 MiB) into private SocialHub drafts with a platform label; no external post is sent. The 12-platform pipeline supports review, local scheduling and manual posting reminders. An opt-in server worker delivers only explicitly approved Telegram text, with durable status, pause/cancel controls and provider receipts; it is disabled by default. Automatic publishing to the other platforms remains a roadmap milestone.

See [capability matrix](docs/PLATFORMS.md), [content pipeline](docs/PIPELINE.md) and [VPS acceptance gates](docs/VPS-ACCEPTANCE.md). [Factory docs](apps/factory/README.md), [SocialHub docs](apps/socialhub/README.md).

## Deployment

Requires Node 24, FFmpeg/FFprobe with libflite/libx264/AAC, SQLite storage, and a Hostinger VPS or equivalent Docker host. Do not deploy the renderer to a shared static host.

1. Set up a dedicated subdomain; never overwrite an existing service or DNS without confirming.
2. Copy `.env.example` to `.env` and set DOMAIN and a 32-byte vault key privately (openssl rand -base64 32). Configure OpenAI model/key only if authorized. Set REGISTRATION_OPEN=true for private account bootstrap, then disable it.
3. `docker compose config --quiet`; `docker compose up -d --build --wait`.
4. Verify /api/health and /factory/api/health over TLS, sign in, generate text with an authorized model, render uploaded media and validate the downloadable manifest. Never expose internal ports directly.
5. Caddy binds 80/443; on a VPS already running a reverse proxy, integrate the two routes into the existing proxy instead of replacing it. Obtain a backup and target approval.

Data volumes are distinct. Back up both encrypted/deployment credentials and SQLite/media volumes; account deletion in the social workspace revokes factory access but does not delete the separate factory media volume. An operator must remove retained orphaned factory data; unified deletion is an outstanding privacy improvement. Never switch a shared-auth factory database to standalone auth.

Original uploaded artwork optimized in size for web delivery. No public licensing grant is inferred. Repository initially private.

## Verification
Each app has its own npm lockfile and real media/database tests; root workflow runs both and a combined-auth integration. Provider calls requiring credentials are disabled unless configured and never represented as live verified without actual receipts.

### Code2Video
Dedicated scene-code editor accepts validated JSON with a title, ratio, scene headings, text, duration and fixed color themes. Compiles actual PNGs with FFmpeg and transfers them to the production storyboard for MP4 render. Does not run arbitrary code. The uploaded research list is a future integration reference, not installed dependencies.

Ollama uses the official /api/generate endpoint with an operator-configured private origin/model. See https://docs.ollama.com/api/generate . Both providers require a live endpoint; no fallback fabricates output. Do not expose an unauthenticated Ollama server publicly.
