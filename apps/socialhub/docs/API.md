# API summary
Same-origin JSON, private endpoints require HttpOnly session cookie. All mutations require Origin equal PUBLIC_ORIGIN and X-SocialHub-Request: 1. Errors return error string; 401 sign-in required, 403 origin/permissions, 409 state conflict, 429 rate limit, 502 provider failure.

| Method | Path | Input / result |
|---|---|---|
| GET | /api/health | version, database health |
| GET | /api/config | registration / OAuth availability |
| POST | /api/auth/register | name, email, password |
| POST | /api/auth/login | email, password |
| POST | /api/auth/logout | revoke session |
| GET | /api/auth/me | own user |
| GET/PUT | /api/state | revision, state (shared/schema.ts) |
| GET | /api/connections | provider capability metadata and verified connection metadata |
| POST | /api/connections/:provider/token | authorized access or bot token, never returned |
| POST | /api/connections/:provider/check | provider identity recheck |
| PATCH | /api/connections/:provider | paused boolean |
| DELETE | /api/connections/:provider | remove local credential |
| POST | /api/connections/Telegram/send | chatId, text, confirm:true; returned provider message ID |
| POST | /api/oauth/google/start | purpose: login or youtube; redirect URL |
| GET | /api/oauth/google/callback | provider code/state (server exchange) |
| POST | /api/media | mime, base64 data |
| GET | /api/media/:id | authenticated bytes; range support |
| GET | /api/pipeline | own review, scheduled jobs, receipts and pause state |
| POST | /api/pipeline | draftId; snapshot a saved private draft for review |
| POST | /api/pipeline/:id/approve | mode manual or telegram, dueAt epoch milliseconds, confirm:true; numeric chatId for Telegram |
| POST | /api/pipeline/:id/cancel | cancel own undispatched/blocked item |
| PATCH | /api/pipeline/control | paused boolean; pause or resume own queue |
| GET | /api/events | recent own audit events |
| GET | /api/export | own data without secrets |
| DELETE | /api/account | confirm: DELETE MY ACCOUNT |

See official documentation:
- https://developers.google.com/identity/protocols/oauth2/web-server
- https://developers.google.com/youtube/data/reference/rest/v3/channels/list
- https://developers.facebook.com/docs/instagram/platform/instagram-api/changelog/
- https://developers.facebook.com/docs/graph-api/overview/
- https://docs.x.com/x-api/users/get-my-user
- https://core.telegram.org/bots/api

X OAuth: POST /api/oauth/x/start (authenticated; returns authorize URL), GET /api/oauth/x/callback (single-use state, PKCE, session-bound). Requires configured X web app credentials. See https://docs.x.com/fundamentals/authentication/oauth-2-0/authorization-code and https://docs.x.com/fundamentals/authentication/oauth-2-0/user-access-token.
