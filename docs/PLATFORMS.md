# SocialHub platform coverage and north star

Each platform needs its own official access, approved scopes, account type, and current terms. A Google sign-in does not connect third-party accounts. This is a capability inventory, not a claim of API eligibility.

| Platform | Shipped now | Release gate before automation |
|---|---|---|
| YouTube | OAuth read-only owned-channel identity | Approved upload scope, upload receipt; verify visibility and processing |
| Instagram | Professional-account identity token check | Approved content publishing permission, eligible account and media validation |
| Facebook | App-issued token identity check | Eligible Page and approved publish permissions |
| X | OAuth/token identity check | Write access and current API tier; media upload verification |
| Telegram | Bot identity, explicitly approved text send and opt-in scheduled text queue (live receipt unverified) | Destination permission and controlled live test |
| LinkedIn | Private draft planning only | Official member/organization posting access |
| TikTok | Private draft planning only | Direct Post app review, consent and restrictions |
| Pinterest | Private draft planning only | Approved account and pin creation access |
| Threads | Private draft planning only | Approved OAuth publishing permissions |
| Reddit | Private draft planning only | Authorized posting access and community rules |
| WhatsApp | Private draft planning only | Determine eligible Business API workflows; no personal status assumption |
| Discord | Private draft planning only | Determine authorized bot/webhook and server permissions |

No fake feeds, automated engagement, scraping, password harvesting, unofficial session replay, or account auto-discovery. Implement connectors one at a time with provider-specific permissions and contract tests. The local queue stores a caption snapshot, destination, delivery time and receipt, blocks unavailable credentials, and never blindly retries an uncertain outcome. Media requires manual posting. Multi-instance worker support is not implemented. Explicit user authorization is required before external posts. Platform publishing cannot be claimed until real provider responses and resulting post IDs are verified.
