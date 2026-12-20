# Verification — 20 December 2026

Actual local results for the release:
- Node 24.24.0: TypeScript noEmit and Vite production build passed; 10/10 backend tests passed.
- Node 22.24.0: 10/10 backend tests passed (built-in SQLite reports experimental warning).
- Playwright with isolated Chromium executable: 2/2 tests passed (desktop 1440×900, mobile 390×844). Verified sample separation, registration, draft save confirmed by actual PUT response, reload, all five disconnected provider states, logout, and absence of uncaught page errors.
- npm audit: zero reported vulnerabilities in resolved dependency graph on audit date. Vulnerable fastify static plugin was removed and replaced by exact allowlisted built-file serving.
- No external platform credentials were provided. OAuth/Telegram contract tests use a transport injected exclusively into tests; production default native fetch makes real fixed-endpoint calls. Live authorization, outbound delivery, provider quotas and app-review status are unverified.
- Build warnings: Zod dependency pure-comment annotations stripped by Rollup; successful output.
- No Hostinger deployment, GitHub repository creation, remote CI run, Lighthouse or third-party penetration testing was performed. Docker and managed hosting configuration supplied, not exercised.

For reproducibility: npm ci, npm run build, npm test, npx playwright install --with-deps chromium, npm run test:browser, npm audit --audit-level=high.

The standard Playwright browser download was blocked in the current environment; a temporary Chromium binary obtained through a local test-only dependency was used for browser execution. The alternative binary is not part of the package or production dependencies.
