import type {DatabaseSync} from 'node:sqlite';

/** v6 — multi-factor auth (TOTP + recovery codes) and short-lived login challenges. */
export const SCHEMA_VERSION_V6 = 6;

export function migrateV6(db: DatabaseSync) {
  db.exec(`
  CREATE TABLE IF NOT EXISTS mfa_credentials(
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    secret_encrypted TEXT NOT NULL,
    enabled_at INTEGER,
    created_at INTEGER NOT NULL,
    last_counter INTEGER
  );
  CREATE TABLE IF NOT EXISTS mfa_recovery_codes(
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    hash TEXT NOT NULL,
    used_at INTEGER,
    PRIMARY KEY(user_id, hash)
  );
  CREATE TABLE IF NOT EXISTS mfa_challenges(
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS mfa_challenges_expiry ON mfa_challenges(expires_at);
  `);
  const columns = db.prepare('PRAGMA table_info(mfa_credentials)').all() as Array<{name: string}>;
  if (!columns.some((c) => c.name === 'last_counter')) db.exec('ALTER TABLE mfa_credentials ADD COLUMN last_counter INTEGER');
}
