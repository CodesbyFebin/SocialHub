# AI Shorts & Video Factory 2.0
**CodesbyFebin** · Standalone private TypeScript studio

Merged from the uploaded Shorts Factory and AI Video Studio Pro archives. The new application does not depend on the preview environment or simulated integration results.

## What is real
- Seven responsive authenticated views: Overview, Production Studio, Code2Video (CODEO Studio), Media Library, Content Planner, Render Queue, System.
- Persistent account-specific SQLite, media validation, source clip trimming, still-image sequences, clip reordering, 9:16 / 16:9 / 1:1 output.
- Local extractive script analysis using TF-IDF vectors, cosine similarity and TextRank graph ranking; keywords and source sentence extracts. It is statistical NLP, not generative text or fact checking.
- Optional OpenAI Responses API text generation, server-side only, configured by operator. No provider credentials supplied; live generation is not verified and disabled by default.
- FFmpeg CPU rendering: 720p-class H.264/AAC MP4, center crop, 30 fps, source audio, optional English offline libflite narration and estimated burned captions. The audio is synthesized, not voice cloning; captions are not aligned transcription.
- Output verification with FFprobe dimensions/duration, SHA-256 artifact manifest, poster JPEG, actual contact sheet with SHA-256, optional SRT, media preview and real downloads.
- Private channel/series planning, date metadata and saved draft snapshots. No background autopublishing.

CODEO Studio uses the official public GitHub REST API without tokens, persists private source snapshots and revisioned scene programs, and renders bounded safe still/animated scenes. See the unified repository integration audit. The separate CODEO repository remains unchanged.

## Quick start (Node 24.22.1+)
Install FFmpeg/FFprobe with libx264, AAC, libass subtitles, libflite (for English voiceover) and DejaVu fonts. Debian/Ubuntu: `sudo apt-get install ffmpeg fonts-dejavu-core`.
```sh
cp .env.example .env
npm ci
npm run build
npm start
```
Open http://localhost:3000 and register. The default development binding is loopback, no HTTPS expected. If changing address, ensure APP_ORIGIN exactly matches the browser's scheme/host/port. Do not use the development configuration on the Internet.

For backend+Vite development, set APP_ORIGIN=http://localhost:5173 before running backend separately; open the Vite URL, not the direct server URL. Production uses a single origin.

## Production / Hostinger
Use **Hostinger VPS** (Ubuntu Docker template), not shared Web/Cloud hosting for FFmpeg. See [deployment instructions](docs/HOSTINGER.md). Set DOMAIN, private registration key and optional model configuration outside source. Docker/Caddy recipe included. Recommended starting VPS capacity is 2 vCPU / 4 GB RAM and at least 20 GB free disk, not a measured production capacity claim.

## Commands
| Command | Purpose |
|---|---|
| `npm run typecheck` | TypeScript static checking |
| `npm test` | Node test suite, real FFmpeg fixtures |
| `npm run build` | Production React/Vite build |
| `npm run verify` | Typecheck + backend tests + build |
| `npx playwright install --with-deps chromium` | Install browser for browser test |
| `npm run test:browser` | Browser end-to-end verification |
| `node tests/codeo-live.mjs` | Actual public GitHub repository scan and render (network required) |
| `npm audit --audit-level=high` | Dependency advisory check |

The generated test fixtures are synthetic test media only; production uses uploaded bytes. The supplied source artwork is used only as decorative UI imagery, never as a generated result. Upload only media you own or are authorized to use.

## Limits
32 MiB each, up to 40 source files per account, 8 clips per render, total 90 seconds, 4096x4096 source dimension limit, up to 20 retained render jobs per account and 100 globally, max four active jobs, one renderer per process. 100 draft snapshots/account. Local AI analysis is available offline; model-generated text requires API configuration and user consent. Server-side API calls may incur charges. The project is single-instance; do not run multiple processes against its SQLite/job directory. A public multi-tenant commercial service requires stronger process isolation, abuse controls, backups, external security testing, and operation monitoring.

See [audit](docs/AUDIT.md), [architecture/security](docs/ARCHITECTURE.md), [verification](docs/VERIFICATION.md).

## CODEO and the GitHub API

`/api/codeo/scan` reads a public repository through GitHub's REST API. Unauthenticated
calls are limited to 60 requests/hour per IP, which shared CI runners exhaust; the client
retries 429/403-with-`x-ratelimit-remaining: 0`/5xx with exponential backoff (honouring
`Retry-After` and `x-ratelimit-reset`) and reports a still-exhausted quota as an
**external** failure (HTTP 429, `external: true`), never as a repository error.

Set `GITHUB_TOKEN` (read-only is enough) to raise the limit to 5,000 requests/hour.
The token is sent to `api.github.com` only and is never logged.
