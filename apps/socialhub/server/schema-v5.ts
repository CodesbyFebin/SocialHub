import type {DatabaseSync} from 'node:sqlite';

/**
 * Schema v5 — the durable publishing/automation surface.
 *
 * Everything here is additive: the v1 tables (users, workspaces, connections,
 * pipeline_jobs, media, events) stay exactly as they are so existing sessions,
 * drafts and the legacy Telegram pipeline keep working after deploy.
 *
 * Design rules encoded in the constraints below:
 *  - a post is a private snapshot; a post_target is one delivery per platform;
 *  - delivery state is owned by the server, never by a client payload;
 *  - every attempt is append-only in publish_attempts (audit trail);
 *  - idempotency keys are scoped per user and never reusable across bodies.
 */
export const SCHEMA_VERSION = 5;

export function migrateV5(db: DatabaseSync) {
  db.exec(`
  CREATE TABLE IF NOT EXISTS posts(
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    caption TEXT NOT NULL DEFAULT '',
    title TEXT,
    link TEXT,
    media_id TEXT,
    media_mime TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','queued','publishing','published','partial','failed','cancelled')),
    scheduled_at INTEGER,
    approved_at INTEGER,
    published_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS posts_owner ON posts(user_id,created_at DESC);
  CREATE INDEX IF NOT EXISTS posts_due ON posts(status,scheduled_at);

  CREATE TABLE IF NOT EXISTS post_targets(
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    platform TEXT NOT NULL,
    target_json TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','queued','publishing','published','failed','blocked','cancelled','unknown')),
    scheduled_at INTEGER,
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 5,
    next_attempt_at INTEGER,
    lease_until INTEGER,
    worker TEXT,
    lease_token TEXT,
    provider_post_id TEXT,
    provider_url TEXT,
    receipt_json TEXT,
    last_error TEXT,
    last_error_code TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    published_at INTEGER,
    UNIQUE(post_id,platform)
  );
  CREATE INDEX IF NOT EXISTS targets_due ON post_targets(status,next_attempt_at);
  CREATE INDEX IF NOT EXISTS targets_owner ON post_targets(user_id,created_at DESC);
  CREATE INDEX IF NOT EXISTS targets_post ON post_targets(post_id);

  CREATE TABLE IF NOT EXISTS publish_attempts(
    id TEXT PRIMARY KEY,
    target_id TEXT NOT NULL REFERENCES post_targets(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    attempt INTEGER NOT NULL,
    started_at INTEGER NOT NULL,
    finished_at INTEGER,
    outcome TEXT,
    http_status INTEGER,
    error TEXT,
    latency_ms INTEGER
  );
  CREATE INDEX IF NOT EXISTS attempts_target ON publish_attempts(target_id,started_at DESC);

  CREATE TABLE IF NOT EXISTS api_keys(
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    prefix TEXT NOT NULL UNIQUE,
    hash TEXT NOT NULL UNIQUE,
    scopes TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    last_used_at INTEGER,
    expires_at INTEGER,
    revoked_at INTEGER
  );
  CREATE INDEX IF NOT EXISTS api_keys_owner ON api_keys(user_id,created_at DESC);

  CREATE TABLE IF NOT EXISTS webhook_endpoints(
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    secret_encrypted TEXT NOT NULL,
    events TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    disabled_reason TEXT
  );
  CREATE INDEX IF NOT EXISTS webhooks_owner ON webhook_endpoints(user_id,created_at DESC);

  CREATE TABLE IF NOT EXISTS webhook_deliveries(
    id TEXT PRIMARY KEY,
    endpoint_id TEXT NOT NULL REFERENCES webhook_endpoints(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event TEXT NOT NULL,
    payload TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','delivering','delivered','failed','dead')),
    attempts INTEGER NOT NULL DEFAULT 0,
    next_attempt_at INTEGER NOT NULL,
    response_status INTEGER,
    last_error TEXT,
    created_at INTEGER NOT NULL,
    delivered_at INTEGER
  );
  CREATE INDEX IF NOT EXISTS deliveries_due ON webhook_deliveries(status,next_attempt_at);
  CREATE INDEX IF NOT EXISTS deliveries_endpoint ON webhook_deliveries(endpoint_id,created_at DESC);

  CREATE TABLE IF NOT EXISTS idempotency_keys(
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    key TEXT NOT NULL,
    route TEXT NOT NULL,
    request_hash TEXT NOT NULL,
    status INTEGER NOT NULL,
    response TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY(user_id,key)
  );
  CREATE INDEX IF NOT EXISTS idem_age ON idempotency_keys(created_at);

  CREATE TABLE IF NOT EXISTS rate_counters(
    bucket TEXT PRIMARY KEY,
    window_start INTEGER NOT NULL,
    count INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS provider_health(
    platform TEXT PRIMARY KEY,
    last_success_at INTEGER,
    last_failure_at INTEGER,
    last_error TEXT,
    consecutive_failures INTEGER NOT NULL DEFAULT 0
  );

  PRAGMA user_version=${SCHEMA_VERSION};
  `);
  // Additive migration for databases created by v5.0 (before lease tokens).
  const columns = db.prepare('PRAGMA table_info(post_targets)').all() as Array<{name: string}>;
  if (!columns.some((c) => c.name === 'lease_token')) {
    db.exec('ALTER TABLE post_targets ADD COLUMN lease_token TEXT');
  }
}
