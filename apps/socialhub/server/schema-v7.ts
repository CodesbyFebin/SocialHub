import type {DatabaseSync} from 'node:sqlite';

/** v7 — email verification and password reset tokens. */
export const SCHEMA_VERSION_V7 = 7;

export function migrateV7(db: DatabaseSync) {
  db.exec(`
  CREATE TABLE IF NOT EXISTS auth_tokens(
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK(kind IN ('verify_email','reset_password')),
    token_hash TEXT NOT NULL UNIQUE,
    expires_at INTEGER NOT NULL,
    used_at INTEGER,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS auth_tokens_owner ON auth_tokens(user_id,kind);
  CREATE INDEX IF NOT EXISTS auth_tokens_expiry ON auth_tokens(expires_at);
  `);
  const columns = db.prepare('PRAGMA table_info(users)').all() as Array<{name: string}>;
  if (!columns.some((c) => c.name === 'email_verified')) {
    db.exec('ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0');
  }
}
