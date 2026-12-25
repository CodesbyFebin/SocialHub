import type {FastifyInstance} from 'fastify';
import type {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {digest, randomToken} from './security.ts';
import {generateRecoveryCodes, generateSecret, hashRecoveryCode, otpauthUrl, verifyTotp, verifyTotpCounter} from './mfa.ts';

export interface MfaUser {
  id: string;
  email: string;
  name: string;
  password_hash?: string | null;
}

export interface MfaDeps {
  db: DatabaseSync;
  vault: {encrypt(value: unknown, aad: string): string; decrypt<T>(value: string, aad: string): T};
  userFor: (req: any) => MfaUser;
  createdSession: (reply: any, user: MfaUser) => unknown;
  production: boolean;
  issuer?: string;
  now?: () => number;
}

const CHALLENGE_TTL_MS = 5 * 60_000;
const MAX_CHALLENGE_ATTEMPTS = 5;

const aad = (userId: string) => `${userId}:mfa`;

export function mfaEnabled(db: DatabaseSync, userId: string): boolean {
  const row = db.prepare('SELECT enabled_at FROM mfa_credentials WHERE user_id=?').get(userId) as {enabled_at: number | null} | undefined;
  return Boolean(row?.enabled_at);
}

/** One-time login challenge: the password was right, the second factor is still owed. */
export function createMfaChallenge(db: DatabaseSync, userId: string, now = Date.now()): string {
  db.prepare('DELETE FROM mfa_challenges WHERE expires_at<=?').run(now);
  const token = randomToken();
  db.prepare('INSERT INTO mfa_challenges VALUES(?,?,?,0)').run(digest(token), userId, now + CHALLENGE_TTL_MS);
  return token;
}

function safe<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw Object.assign(new Error('Invalid request'), {statusCode: 400});
  return parsed.data;
}

export function attachMfa(app: FastifyInstance, deps: MfaDeps) {
  const now = deps.now ?? (() => Date.now());
  const issuer = deps.issuer ?? 'SocialHub';

  const fail = (status: number, message: string): never => {
    throw Object.assign(new Error(message), {statusCode: status});
  };

  const credential = (userId: string) =>
    deps.db.prepare('SELECT * FROM mfa_credentials WHERE user_id=?').get(userId) as {user_id: string; secret_encrypted: string; enabled_at: number | null; last_counter: number | null} | undefined;

  const consumeRecoveryCode = (userId: string, code: string): boolean => {
    const hash = hashRecoveryCode(code);
    const row = deps.db.prepare('SELECT used_at FROM mfa_recovery_codes WHERE user_id=? AND hash=?').get(userId, hash) as {used_at: number | null} | undefined;
    if (!row || row.used_at) return false;
    deps.db.prepare('UPDATE mfa_recovery_codes SET used_at=? WHERE user_id=? AND hash=?').run(now(), userId, hash);
    return true;
  };

  const verifySecondFactor = (userId: string, code: string): boolean => {
    const row = credential(userId);
    if (!row?.enabled_at) return false;
    const secret = deps.vault.decrypt<string>(row.secret_encrypted, aad(userId));
    const counter = verifyTotpCounter(secret, code, {time: now()});
    if (counter !== null) {
      // Replay protection: a code is accepted once. Its counter is persisted, so a
      // replayed code fails even from another process or after a restart.
      const last = (row as {last_counter?: number | null}).last_counter ?? -1;
      if (counter <= last) return false;
      deps.db.prepare('UPDATE mfa_credentials SET last_counter=? WHERE user_id=?').run(counter, userId);
      return true;
    }
    return consumeRecoveryCode(userId, code);
  };

  app.get('/api/auth/mfa', async (req) => ({enabled: mfaEnabled(deps.db, deps.userFor(req).id)}));

  // Step 1: create (or rotate an unfinished) secret. Not active until a code is confirmed.
  app.post('/api/auth/mfa/setup', {config: {rateLimit: {max: 6, timeWindow: '1 minute'}}}, async (req) => {
    const user = deps.userFor(req);
    const existing = credential(user.id);
    if (existing?.enabled_at) fail(409, 'Multi-factor authentication is already enabled');
    const secret = generateSecret();
    deps.db
      .prepare('INSERT INTO mfa_credentials(user_id,secret_encrypted,enabled_at,created_at) VALUES(?,?,NULL,?) ON CONFLICT(user_id) DO UPDATE SET secret_encrypted=excluded.secret_encrypted,enabled_at=NULL,created_at=excluded.created_at')
      .run(user.id, deps.vault.encrypt(secret, aad(user.id)), now());
    return {secret, otpauth_url: otpauthUrl({issuer, account: user.email, secret}), next: 'Confirm with a code from your authenticator app, then call /api/auth/mfa/enable.'};
  });

  // Step 2: prove the app is set up. Returns recovery codes exactly once.
  app.post('/api/auth/mfa/enable', {config: {rateLimit: {max: 8, timeWindow: '1 minute'}}}, async (req) => {
    const user = deps.userFor(req);
    const {code} = safe(z.object({code: z.string().trim().min(6).max(12)}).strict(), req.body);
    const row = credential(user.id);
    if (!row) fail(400, 'Start setup first');
    if (row!.enabled_at) fail(409, 'Multi-factor authentication is already enabled');
    const secret = deps.vault.decrypt<string>(row!.secret_encrypted, aad(user.id));
    const counter = verifyTotpCounter(secret, code, {time: now()});
    if (counter === null) fail(401, 'That code is not valid');
    deps.db.prepare('UPDATE mfa_credentials SET enabled_at=?,last_counter=? WHERE user_id=?').run(now(), counter, user.id);
    const codes = generateRecoveryCodes(8);
    deps.db.prepare('DELETE FROM mfa_recovery_codes WHERE user_id=?').run(user.id);
    const insert = deps.db.prepare('INSERT INTO mfa_recovery_codes(user_id,hash,used_at) VALUES(?,?,NULL)');
    for (const item of codes) insert.run(user.id, hashRecoveryCode(item));
    return {enabled: true, recovery_codes: codes, note: 'Store these now; they are not shown again.'};
  });

  // Disable with a current code (or a recovery code). Password is already the session.
  app.post('/api/auth/mfa/disable', {config: {rateLimit: {max: 6, timeWindow: '1 minute'}}}, async (req) => {
    const user = deps.userFor(req);
    const {code} = safe(z.object({code: z.string().trim().min(6).max(12)}).strict(), req.body);
    if (!verifySecondFactor(user.id, code)) fail(401, 'That code is not valid');
    deps.db.prepare('DELETE FROM mfa_credentials WHERE user_id=?').run(user.id);
    deps.db.prepare('DELETE FROM mfa_recovery_codes WHERE user_id=?').run(user.id);
    deps.db.prepare('DELETE FROM mfa_challenges WHERE user_id=?').run(user.id);
    return {enabled: false};
  });

  // Login, second step: password was verified by /api/auth/login, which returned a challenge.
  app.post('/api/auth/login/mfa', {config: {rateLimit: {max: 10, timeWindow: '1 minute'}}}, async (req, reply) => {
    const {challenge, code} = safe(z.object({challenge: z.string().min(16).max(200), code: z.string().trim().min(6).max(12)}).strict(), req.body);
    const row = deps.db.prepare('SELECT * FROM mfa_challenges WHERE token_hash=?').get(digest(challenge)) as {token_hash: string; user_id: string; expires_at: number; attempts: number} | undefined;
    if (!row || row.expires_at < now()) fail(401, 'Login challenge expired; sign in again');
    if (row!.attempts >= MAX_CHALLENGE_ATTEMPTS) {
      deps.db.prepare('DELETE FROM mfa_challenges WHERE token_hash=?').run(row!.token_hash);
      fail(429, 'Too many incorrect codes; sign in again');
    }
    deps.db.prepare('UPDATE mfa_challenges SET attempts=attempts+1 WHERE token_hash=?').run(row!.token_hash);
    if (!verifySecondFactor(row!.user_id, code)) fail(401, 'That code is not valid');
    deps.db.prepare('DELETE FROM mfa_challenges WHERE token_hash=?').run(row!.token_hash);
    const user = deps.db.prepare('SELECT id,email,name,password_hash FROM users WHERE id=?').get(row!.user_id) as MfaUser | undefined;
    if (!user) fail(401, 'Account no longer exists');
    const old = (req as any).cookies?.socialhub_session;
    if (old) deps.db.prepare('DELETE FROM sessions WHERE hash=?').run(digest(old));
    return deps.createdSession(reply, user!);
  });

  return {mfaEnabled: (userId: string) => mfaEnabled(deps.db, userId), verifySecondFactor};
}

export const newMfaId = () => randomUUID();
