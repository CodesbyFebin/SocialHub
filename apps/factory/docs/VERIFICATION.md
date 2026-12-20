# Release verification — 21 December 2026 (IST)

Local execution environment: Node v24.24.0, FFmpeg/FFprobe 7.1.6, TypeScript 5.9.3, Vite 7.3.8, Playwright 1.66.1 with real Chromium.

| Check | Observed result |
|---|---|
| TypeScript compile | PASS, no errors |
| Node test suite | 5 passing, 0 failed/skipped |
| Production build | PASS, compiled JS/CSS and packaged public artwork |
| Actual media render | PASS — real MP4 + still, trim/concat, caption burn, English libflite TTS, mixed AAC, verified 720x1280 output |
| Additional format tests | PASS — actual 1280x720 and 720x720 exports |
| Media integrity | PASS — FFprobe dimensions/duration; 64-character SHA-256 receipt; downloadable SRT and JPG; HTTP byte range |
| Authentication and isolation | PASS — unauthenticated and cross-origin write rejected; invalid password; user B cannot read A's data/render; asset references protected; persistence after restart; sign-out invalidates session |
| Local AI | PASS — ranked extracts come from supplied text, stable keyword scores |
| Unconfigured external AI | PASS — 503; no synthetic response |
| Chromium E2E | PASS — register, script NLP, file upload, offline voiceover, save draft, queue actual FFmpeg render, load actual video metadata, planning view, mobile no overflow, zero page errors |
| npm audit | 0 known vulnerabilities reported in installed lockfile at time of check |
| Docker/Hostinger | Configuration supplied; no Docker CLI in build environment. No live deployment, TLS, VPS performance test or GitHub workflow run claimed. |
| Live OpenAI | Not tested — API key and model not supplied; configured connector disabled until operator sets both. |

Automated checks in `tests/factory.test.ts` and `tests/browser.mjs`; test video and image bytes are produced by FFmpeg solely as fixtures. Browser screenshots inspected locally; no screenshots with personal contact data shipped. Real production input is user-uploaded media. 
