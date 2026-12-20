# Audit closure: SocialHub 2.0

Source basis: latest Socialhub+All+One+Social (1).tar.gz (2,285-line exported frontend) plus the first archive's visual sample fixtures. The latest linking demo registry was removed, not migrated into production.

| Prior finding | 2.0 resolution / residual |
|---|---|
| Missing scaffold, assets | Vite, React, package lock, relative assets, HTML, CSS |
| Undocumented actions API | Replaced by documented same-origin API |
| No auth/ownership | Scrypt, sessions, Google OAuth; owner-scoped SQLite rows; local email verification/recovery still needed |
| Fake Gmail discovery | Removed entirely; independent authorization |
| Missing connectors | Google/YouTube and X OAuth; Meta manual approved access tokens; Telegram bot; live provider testing pending |
| Misleading external publishing/messages | Private draft mode and sample-only seeded data, real explicit Telegram bot send; other provider writes not implemented |
| State races/failures | Strict schema, owner-bound state, revision CAS, serialized client save, visible errors/retry/export |
| Hardcoded share URLs | Own-origin private links, protected workspace route |
| Fake video progress | Native controls for uploaded videos; honest sample thumbnail |
| Post filter, comment likes, reactions, reposts | Corrected filtering and persistent workspace state |
| Counts and moderation | Real local counts, unverified follower data marked, local report notes only; external moderation not implemented |
| Identifiers | UUID; stored auth and provider IDs independent of draft data |
| Accessibility | Focus-visible styles, reduced motion and generic modal focus trap; full keyboard/assistive tech audit pending |
| Media | Authenticated uploads, allowlisted signature checks, range support, quota; production transcoding and scanning pending |
| Performance | Lazy feed images, no third-party font request; original full-size WebP assets retained; Lighthouse and load tests pending |
| Source organization | Shared schemas, fixtures, API client, account/connector panels, database/security modules; some inherited UI component props remain loosely typed |
| Privacy/export/deletion | Account-scoped JSON export and cascade delete; media binary export, backup erasure and provider revoke are separate |
| CI/hosting | Locked dependencies, build/API/browser suite, GitHub workflow and Hostinger configuration; no deployment/cross-provider live verification claimed |
| PWA | Manifest, same-origin service worker registration; offline draft synchronization intentionally not implemented (no private data cached) |

Release is a functional local MVP with limited official connector capabilities. It is not a completed multi-platform consumer SaaS. Production launch requires real developer credentials, permissions, durable storage, security/privacy review and live acceptance testing.
