# Hostinger deployment — SocialHub 2.0

This is a server-backed Node application, not a static website. GitHub Pages can only display a separate static preview; it cannot provide authentication or persistence. Deploy the whole project, not just dist/.

## hPanel configuration
- Website type: Node.js web app. Upload the ZIP (project-root contents) or connect a repository.
- Node: 24.x recommended (22.x needs 22.13+ for node:sqlite).
- Install: npm ci (include dev dependencies for build).
- Build: npm run build
- Start: npm start (node --experimental-strip-types server/index.ts)
- Bind: HOST=0.0.0.0; honor platform-provided PORT.
- Domain: choose your own; no domain has been registered or changed.
- TLS: ensure the custom hostname serves HTTPS before enabling production.
- Health check: /api/health should return ok:true and database:true.

Set in hPanel:
NODE_ENV=production
PUBLIC_ORIGIN=https://your-real-domain
TOKEN_VAULT_KEY=<32 random bytes in base64>
DATABASE_PATH=<verified persistent private filesystem path>/socialhub.sqlite
REGISTRATION_OPEN=false (set true only for intended registration, then close)

Generate key locally with openssl rand -base64 32. Do not paste it in source, issue, ZIP, or public chat. Back up the key and database securely together. Do not regenerate on each deployment.

**Persistence gate:** Verify the hosting product has a writable, private path that survives a restart and redeploy. SQLite WAL requires a single instance on a local filesystem. If the managed deployment filesystem is ephemeral or multi-replica, use the included Docker service with a persistent volume on Hostinger VPS or implement a managed PostgreSQL persistence adapter before production. Do not claim persistence merely because the preview works.

TRUST_PROXY=1 only if exactly one trusted reverse proxy is in front of the app and the origin server cannot be reached directly. Otherwise leave off. Verify request origin, HTTPS, secure cookies and rate limits with your actual ingress.

Google OAuth: create Web application credentials, enable the YouTube Data API, configure consent and register https://your-real-domain/api/oauth/google/callback. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET. Do not grant publishing scope.
Meta: set supported API versions and provide user-/professional-account tokens obtained through approved provider developer workflows.
X: set X_CLIENT_ID and X_CLIENT_SECRET (confidential web app), and register https://your-real-domain/api/oauth/x/callback, or use user-context OAuth access tokens.
Telegram: use a bot token from BotFather, authorized by the bot owner.

## Smoke checklist
1. npm ci; npm run build; npm test.
2. Verify HTTPS /api/health.
3. Register controlled account, create draft, reload and restart/redeploy.
4. Verify a second account cannot access first account's state or media.
5. Test a provider only with authorized test credentials. Do not send a Telegram message until a recipient/chat and text have been explicitly confirmed.
6. Verify OAuth callback domain, redirect configuration and app review/permissions.
7. Disable open registration if deploying private.
8. Back up private database and encryption key and test restore.

Reference: https://www.hostinger.com/support/how-to-select-the-node-js-version-for-your-application/
Reference: https://www.hostinger.com/support/how-to-add-environment-variables-during-node-js-application-deployment/

No hosting action occurred for this release. CI builds release artifacts; deployment requires the user's authorized Hostinger account and real environment values.
