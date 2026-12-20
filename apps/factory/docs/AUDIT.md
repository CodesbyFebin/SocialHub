# Archive audit and remediation
Audit date: 21 December 2026 IST. Scope: two user-supplied tar.gz archives, source App.tsx, CSS, manifest and image assets; implementation review, not an external penetration test.

| Severity | Source evidence | Remediation / disposition |
|---|---|---|
| Critical | Studio Pro App.tsx L22 fixed external Mixkit stock MP4; L246 simulated playback; L265–295 timer progress and credit decrement. | Removed stock playback and timer-based success. FFmpeg job receives genuine validated media; FFprobe verifies real export. |
| High | Both App.tsx L220 / L29 call relative preview-only actions API; no package manifest/runtime/server/database in either archive. | Standalone Node 24, TypeScript Fastify, React Vite, SQLite, dependencies and lockfile. |
| High | Shorts App.tsx L2687 describes link-shared records; Video Studio shared preview records (L230–244). | Per-user database queries, opaque expiring sessions, password hashing, secure cookie in production, CSRF protection. |
| High | Studio Pro L105–111 Download emits project text, not video; L912/L1352 Download uses this helper. | Real downloadable MP4, poster and integrity manifest; SRT if captions enabled. |
| High | Studio Pro L1390–1399 renders payment card fields, with simulated pricing/credits. | Removed billing and fake credits; no payment data collected. |
| High | Shorts L296–306 enumerates external n8n render/API plans, L2652 simulate retry; L2943 explicitly notes no direct publishing. | Removed unverified platform capability claims and simulated success. Actual local pipeline and manual export. No external social account connector or posting until authorized official integrations are built and tested. |
| Medium | Shorts L176 template-based deterministic episodes; L469 template story packages; Studio Pro L254 text enhancement concatenation. | Explicit extractive NLP, optional official AI provider connector; no template rebranded as model-generated text. |
| Medium | Source files import `container:///mnt/data/src/assets/…` (both import blocks). | Relocated selected supplied artwork to static public art; no runtime container paths. |
| Medium | In both preview archives, no automated tests, CI/CD, build or deployment configuration. | Real render/integrity/isolation and browser tests, npm audit, release workflow, manually gated deployment workflow and VPS Compose/Caddy. |
| Medium | Shorts content schedule and channel records use preview data; Studio has seeded library and fabricated count at L253. | Empty private workspace by default; real computed dashboard counts, channel/series fields, planned date and persisted drafts. |
| Medium | Source previews offer format/voice/caption controls but not a locally executing video pipeline. | Implemented actual crop/trim/concat, burned captions, source audio, offline English speech synthesis with capability check and duration guard. |
 
### Functional reconciliation
Shorts Factory: channel/series planning, project/script, story/scene order, timeline/caption, output review and metadata -> Content Planner + Production Studio + Render Queue. AI Video Studio Pro: script prompt, media, aspect ratio, editing, library, render progress and downloads -> same shared workspace. Selected artwork from both archives preserved as UI artwork, not AI-generated deliverables. UI is a new unified design, not an exact reproduction. The original long-form claims, fake billing, social-feed demo counts, n8n placeholders, daily autopublish, voice cloning and model/video synthesis were not carried forward. These are intentional scope boundaries, not silently simulated.

Residual risks: Docker/VPS deployment and live paid-provider call need actual credentials/environment; no account recovery, automated social publishing or advanced multi-tenant isolation; no externally certified security review. Dependency scans are time-specific. 
