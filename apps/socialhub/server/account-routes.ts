import type {FastifyInstance} from 'fastify';
import type {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {digest, randomToken, passwordHash} from './security.ts';
import {ProviderError} from './errors.ts';
import type {Mailer} from './mail.ts';

export interface AccountDeps {
  db: DatabaseSync;
  mailer: Mailer;
  origin: string;
  userFor: (req: any) => {id: string; email: string; name: string};
  now?: () => number;
}

const VERIFY_TTL_MS = 24 * 60 * 60_000;
const RESET_TTL_MS = 30 * 60_000;

/**
 * Email verification and password recovery.
 * Tokens are random, stored hashed, single-use and expiring. Nothing here reveals
 * whether an email address exists: /password/forgot always answers the same way.
 */
export function attachAccount(app: FastifyInstance, deps: AccountDeps) {
  const now = deps.now ?? (() => Date.now());

  const issue = (userId: string, kind: 'verify_email' | 'reset_password', ttlMs: number): string => {
    const token = randomToken();
    deps.db.prepare('DELETE FROM auth_tokens WHERE user_id=? AND kind=? AND (used_at IS NOT NULL OR expires_at<=?)').run(userId, kind, now());
    deps.db.prepare('INSERT INTO auth_tokens VALUES(?,?,?,?,?,NULL,?)').run(randomUUID(), userId, kind, digest(token), now() + ttlMs, now());
    return token;
  };

  const consume = (token: string, kind: 'verify_email' | 'reset_password'): {userId: string} => {
    const row = deps.db.prepare('SELECT * FROM auth_tokens WHERE token_hash=? AND kind=?').get(digest(token), kind) as
      | {id: string; user_id: string; expires_at: number; used_at: number | null}
      | undefined;
    if (!row || row.used_at || row.expires_at < now()) throw Object.assign(new Error('This link is invalid or has expired'), {statusCode: 400});
    deps.db.prepare('UPDATE auth_tokens SET used_at=? WHERE id=?').run(now(), row.id);
    return {userId: row.user_id};
  };

  // Dev convenience only: with the console transport the token is returned so the
  // flow is testable without a mail server. Never returned in production or via webhook.
  const devToken = (token: string) => (deps.mailer.transport === 'console' ? {token} : {});

  app.post('/api/auth/email/verify/request', {config: {rateLimit: {max: 5, timeWindow: '1 minute'}}}, async (req) => {
    const user = deps.userFor(req);
    const verified = (deps.db.prepare('SELECT email_verified FROM users WHERE id=?').get(user.id) as {email_verified: number}).email_verified;
    if (verified) throw Object.assign(new Error('Email is already verified'), {statusCode: 409});
    const token = issue(user.id, 'verify_email', VERIFY_TTL_MS);
    await deps.mailer.send({
      to: user.email,
      subject: 'Verify your SocialHub email',
      text: `Confirm your email for SocialHub:\n${deps.origin}/?verify=${token}\n\nThis link expires in 24 hours.`,
    });
    return {sent: true, ...devToken(token)};
  });

  app.post('/api/auth/email/verify', {config: {rateLimit: {max: 10, timeWindow: '1 minute'}}}, async (req) => {
    const {token} = z.object({token: z.string().min(16).max(200)}).strict().parse(req.body);
    const {userId} = consume(token, 'verify_email');
    deps.db.prepare('UPDATE users SET email_verified=1 WHERE id=?').run(userId);
    const row = deps.db.prepare('SELECT email FROM users WHERE id=?').get(userId) as {email: string} | undefined;
    return {verified: true, email: row?.email ?? null};
  });

  app.post('/api/auth/password/forgot', {config: {rateLimit: {max: 5, timeWindow: '1 minute'}}}, async (req) => {
    const {email} = z.object({email: z.string().email().max(254)}).strict().parse(req.body);
    const user = deps.db.prepare('SELECT id,email FROM users WHERE email=?').get(email.toLowerCase()) as {id: string; email: string} | undefined;
    if (!user) return {ok: true}; // same answer whether or not the account exists
    const token = issue(user.id, 'reset_password', RESET_TTL_MS);
    await deps.mailer.send({
      to: user.email,
      subject: 'Reset your SocialHub password',
      text: `Reset your SocialHub password:\n${deps.origin}/?reset=${token}\n\nThis link expires in 30 minutes. If you did not ask for this, ignore this email.`,
    });
    return {ok: true, ...devToken(token)};
  });

  app.post('/api/auth/password/reset', {config: {rateLimit: {max: 5, timeWindow: '1 minute'}}}, async (req) => {
    const {token, password} = z.object({token: z.string().min(16).max(200), password: z.string().min(12).max(128)}).strict().parse(req.body);
    const {userId} = consume(token, 'reset_password');
    deps.db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(await passwordHash(password), userId);
    // A password reset signs the account out everywhere and burns any other reset link.
    deps.db.prepare('DELETE FROM sessions WHERE user_id=?').run(userId);
    deps.db.prepare("DELETE FROM auth_tokens WHERE user_id=? AND kind='reset_password'").run(userId);
    return {ok: true};
  });

  app.get('/api/auth/email', async (req) => {
    const user = deps.userFor(req);
    const row = deps.db.prepare('SELECT email,email_verified FROM users WHERE id=?').get(user.id) as {email: string; email_verified: number};
    return {email: row.email, verified: Boolean(row.email_verified)};
  });

  return {ProviderError};
}
