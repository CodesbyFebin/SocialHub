# Unified verification — 21 December 2026 IST

Local Node 24.24.0, FFmpeg 7.1.6 and Chromium.
- SocialHub backend: 12/12 passing; provider transport contract checks use test-only injection, not live provider verification.
- Factory backend: 6/6 passing, including real 9:16, 16:9 and square exports; actual libflite voiceover; Code2Video validates schema, renders actual PNG and MP4, rejects executable fields.
- Combined API test: real SocialHub server session authorizes factory; invalid sessions/other accounts rejected; Code2Video compile → render → verified manifest → authenticated private draft handoff, repeat import idempotent, imported media private; logout revokes factory access.
- SocialHub Chromium desktop and mobile: 2/2 passing.
- Combined Chromium test: registration → shared session → Code2Video scene compile → MP4 render → video metadata 720×1280 → private SocialHub draft; no JavaScript errors. This is localhost integration through an HTTP gateway equivalent to configured prefix routing, not a Hostinger deployment test.
- Both TypeScript checks and builds passed; both npm audits reported zero known vulnerabilities at time of scan.

GitHub Actions workflows configured. VPS dashboard showed setup options and no active VPS; no DNS or infrastructure changed. No live OpenAI/Ollama model request or social provider publishing was performed. OpenAI and private Ollama adapters are configured by real operator-provided credentials/runtime, no fabricated text. Public HTTPS/Docker/VPS deployment and provider approval/live tests remain release gates. New queue covers 12 planning labels, manual reminders and explicitly approved Telegram text scheduling behind an operator flag. Queue/restore contract tests use only test transport, no real provider posts. Other platform automatic publishing remains unimplemented. User-uploaded Code2Video research list is reference material only, not vendored code.

## CODEO integration update

The expanded standalone factory has nine backend tests including actual motion,
frame differences, verified contact sheets and durable account-scoped CODEO
projects. SocialHub retains 12 backend tests. Combined shared-session API and
Chromium tests exercise the dedicated CODEO entry, save project, compile real
motion, export MP4, retrieve contact sheet, and import to private SocialHub draft.
The public repository scanner uses real REST calls; direct API access in the local
workspace timed out. The dedicated GitHub Actions live network job must pass before
claiming live scanning. No remote AI or VPS acceptance is inferred.
