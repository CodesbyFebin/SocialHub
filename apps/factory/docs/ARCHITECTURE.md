# Architecture and security

React/Vite single-origin UI -> Fastify API -> SQLite + private binary volumes -> one in-process FIFO job worker -> FFmpeg/FFprobe child process. Node 24's built-in SQLite prepared statements with foreign keys/WAL provide persistent state. On restart, queued/running renders become explicitly failed and partial output directories are removed; completed outputs persist. Render status updates track actual stages, not a fake timer. 
Data: users, hashed random session tokens, assets, immutable render inputs/results, draft snapshots. Passwords are salted scrypt hashes; sessions use HTTP-only SameSite=Strict cookies (Secure in production) and expiry. All writes require exact configured Origin and custom header. Login/register have rate limits; every user-owned query/download is scoped to authenticated ID. No secrets from third parties are stored in browser or database. Caddy terminates HTTPS. API errors avoid leaking FFmpeg paths or raw provider responses.
Upload accepts raw binary only; MP4/WebM/PNG/JPEG/WebP signatures and FFprobe format, dimensions and duration are checked. User filenames are metadata only. FFmpeg receives fixed argument arrays and generated paths, not shell commands; filter graph values are fixed or validated. Probe/render operation time and queue limits are applied; output bitrate is bounded and files protected against direct static access. Media parsers still process untrusted input: deploy patched FFmpeg and isolate production tenant workloads if exposing to strangers. Docker recipe runs the app as a non-root user, with read-only root, reduced capabilities, bounded memory/CPU/PIDs and dedicated data volume. Caddy only exposes 80/443.
 
### API
- GET /api/health: actual codec/filter probe status
- POST /api/register, /api/login, /api/logout; GET /api/me
- GET /api/capabilities; POST /api/analyze, /api/generate
- GET/POST /api/assets; DELETE /api/assets/:id
- GET/POST /api/drafts; DELETE /api/drafts/:id
- GET/POST /api/jobs; DELETE /api/jobs/:id
- GET /api/jobs/:id/:file (video.mp4, poster.jpg, manifest.json, captions.srt); supports byte ranges for media playback.
Use JSON for structured bodies; raw upload with Content-Type application/octet-stream and X-Filename. Mutations require Origin and X-Factory-Request: 1. The browser sends these automatically.

### AI and media boundaries
- Local TextRank ranks existing sentences via TF-IDF similarity and PageRank-style iterations; no learned generative model or hallucinated paragraphs. Functionality tested deterministically.
- Optional official OpenAI Responses API: POST https://api.openai.com/v1/responses, fixed endpoint, model selected by deployment administrator, user consent, store:false, timeout, bounded output, no fake response. Official reference https://developers.openai.com/api/reference/resources/responses/methods/create . The provider can have its own retention terms; store:false is not a guarantee of zero retention. No credentials present for a live test.
- FFmpeg command stages validate, trim, loop stills, normalize dimensions and fps, create AAC audio (silence if none), join, optional captions and mix optional libflite narration. Audio mix reduces original audio when voiceover enabled. Flite is traditional speech synthesis in English, not generative voice cloning.
- Actual MP4 duration/dimensions, bytes and hash recorded. The hash proves byte integrity, not content authenticity or quality. Caption timing is estimated; review visually. No AI image/video synthesis, transcription, automated publication, payment processing or third-party OAuth is claimed.
- Public provider calls explicitly opt in; no remote source URL loading. Data deletion is available for media, drafts, exports; account removal, recovery/verification email and organization administration are not implemented. 
- Storage limits are conservative application checks rather than a filesystem quota. Use VPS volume monitoring/quotas, CPU and memory limits, and backup/restore. Internal artifact and temporary-data overhead can exceed the stored-media estimates. Production registration must use shared private invitation; not meant as open SaaS.
