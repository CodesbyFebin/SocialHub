# CODEO Studio integration — CodesbyFebin

## Input audit and preservation

Input: `CODEO-50MB-master(1).zip`, SHA-256
`26bb3c9be25defc3c87ec873946c02bcb0b0097252e1e906f8f2d6933ddde822`.
The archive contains 592 entries (58,004,749 uncompressed bytes), 85 registry
references, 112 HTML templates, 64 scene files, 300 example cases and 10 WAV
beds. These counts are file/catalog counts, not implemented engine coverage.
The original archive has not been modified and the independent
https://github.com/CodesbyFebin/Codeo- repository was not changed.

| Input finding | Integration resolution |
| --- | --- |
| Browser scan falls back to demo metadata on error, loosely parses URLs and inserts repository-controlled strings with innerHTML | Authenticated server uses strict root HTTPS GitHub URL parsing; fixed public REST host, bounded time and response size, identity checks, no redirects or token, React escaping; errors produce no project. |
| Planner uses generic claims about all repositories | Deterministic six-scene showcase from returned description, stars/forks/open issues, language byte percentages, visible root entries, default branch/license and source URL. No inferred architecture, installation instructions or benchmark claims. |
| Vision critic returns constant confidence; verifier derives score from scene count; benchmark runner counts tasks | No scores or fake agent log. Real FFprobe checks, file SHA-256, contact sheet generated from verified MP4 and independently tested for actual frame changes. |
| Manim function writes a script and returns a command; Remotion and Blender produce stubs; world model explicitly a stub | Excluded from production. The only renderer is installed FFmpeg with validated declarative scene programs and fixed filter graphs. Still PNG and slow-zoom MP4 source clips are real, then use the original rendering pipeline. |
| Generic templates and synthetic examples are not implementation proof | Three original, explicit editable authoring templates, four layouts, four palettes and two motion choices, with no pretend media. User fills content. |
| Python static HTTP server lacks authentication, private persistence, safe file routes and deployment controls | Uses existing protected Fastify/SQLite backend and shared SocialHub session; no new public service or port. Tenant ownership, strict schemas, revision CAS, media/storage limits, anti-CSRF origin/header, route rate limits, persisted project source and program. |
| Python dependencies unpinned, JS dependencies `latest`, incomplete MCP response | Not installed or exposed. Existing locked TypeScript dependencies remain. No claim of MCP/server integration or third-party model/engine support. |
| 85 referenced external repo names are not proof of integrated code; licenses/provenance unclear for media and templates | Reference catalog and 58 MB bundle are not vendored or executed. Existing authorized SocialHub assets remain. |

## Workflow

1. Sign in to SocialHub and use **CODEO Studio** (direct link `/factory/#codeo`; standalone factory `/#codeo`).
2. Start an original scene program, choose an editable template, or scan an accessible **public** repository root. API metadata is captured in a private saved project. Root names may be truncated; percentages use GitHub language byte counts, not runtime measures. Private repos and empty/unavailable repo responses are not simulated.
3. Edit the strict JSON program and layout/motion selectors. Save the project; revisions prevent stale simultaneous edits. Source snapshot remains unchanged by author edits. Download the saved program/source JSON or scene-timed SRT. Scene SRT timing represents the authored scene timeline, not speech recognition.
4. Compile into the existing private storyboard. Optional `motion: "zoom"` renders an H.264 motion clip; otherwise a PNG is produced. No Python/JS/shell from code snippets runs. ASCII text and up to eight body lines; four layouts (card, title, code, metric). Max eight scenes, 90 seconds. Existing offline English voiceover and estimate-based burned captions remain optional in Production Studio. Generated narration text is editable; voice synthesis is opt-in.
5. Render actual MP4 in the queue. Manifest contains measured dimensions, duration, SHA-256, and actual contact-sheet dimensions/hash. Download the contact sheet or MP4, then explicitly hand off the verified MP4 to the private SocialHub draft pipeline. Existing 8 MiB draft transfer limit applies. No automatic external publishing implied.
6. Production server needs outbound TLS to `api.github.com` for scanning; no user or deployment token is used. Public unauthenticated API quota, network availability and supported response sizes apply. Port 11434 (Ollama) and application services remain private; FFmpeg is included in the existing Docker image. See [VPS acceptance](VPS-ACCEPTANCE.md).

## Real verification boundaries

Offline tests cover strict URL and schema handling, pure transformation of test data,
actual FFmpeg motion frame hashes, MP4/contact sheet SHA-256, SQLite project
revisions/isolation/restart, shared authentication and authenticated handoff.
The scanner's live HTTP transport is not mocked. The workspace's direct API
request timed out; `github-live` GitHub Actions job runs the actual public REST
scan and a short render end to end, failing rather than inventing data when
network/rate limits prevent it. Local generated media is real; no remote AI,
provider publishing or Hostinger live deployment is claimed. The standalone CODEO
archive's advertised engines, five-minute videos, agents and MCP registry have
not been converted into production services. Longer videos and additional engines
require separately reviewed implementations and resource budgets.

Official GitHub REST docs: https://docs.github.com/en/rest/repos/repos and
https://docs.github.com/en/rest/repos/contents.

The preceding remote CI run (commit e41d274, run 50667616426) reported a
voiceover render timeout under Ubuntu 26.04 / FFmpeg 8 while its combined and
SocialHub jobs passed. This update bounds silence and padded narration to
the actual output timeline and makes the test polling rate-limit-safe.
CI and deploy runners are pinned to Ubuntu 24.04, the selected target OS;
the Docker image keeps Debian Bookworm. FFmpeg 8 compatibility is not
claimed without separate verification.
