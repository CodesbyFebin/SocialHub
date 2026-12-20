# SocialHub platform coverage and north star

Each platform needs its own official access, approved scopes, account type, and current terms. A Google sign-in does not connect third-party accounts. This is a capability inventory, not a claim of API eligibility.

| Platform | Shipped now | Release gate before automation |
|---|---|---|
| YouTube | OAuth read-only owned-channel identity | Approved upload scope, upload receipt; verify visibility and processing |
| Instagram | Professional-account identity token check | Approved content publishing permission, eligible account and media validation |
| Facebook | App-issued token identity check | Eligible Page and approved publish permissions |
| X | OAuth/token identity check | Write access and current API tier; media upload verification |
| Telegram | Bot identity and explicit approved text send | Destination permission, opted-in queue and delivery receipt |
| LinkedIn | Roadmap only | Official member/organization posting access |
| TikTok | Roadmap only | Direct Post app review, consent and restrictions |
| Pinterest | Roadmap only | Approved account and pin creation access |
| Threads | Roadmap only | Approved OAuth publishing permissions |
| Reddit | Roadmap only | Authorized posting access and community rules |
| Bluesky | Roadmap only | Official AT Protocol authenticated writes |
| Mastodon | Roadmap only | Instance policy, OAuth scope and post receipt |

No fake feeds, automated engagement, scraping, password harvesting, unofficial session replay, or account auto-discovery. Implement connectors one at a time with provider-specific permissions and contract tests. A publish queue should lease work durably, store approved immutable content/destination/time/hash, handle token revocation, avoid blind retries on uncertain external outcome, and maintain receipts. Explicit user authorization is required before external posts. Platform publishing cannot be claimed until real provider responses and resulting post IDs are verified.
