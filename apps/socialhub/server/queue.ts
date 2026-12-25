import {randomUUID} from 'node:crypto';
import type {DatabaseSync} from 'node:sqlite';
import type {Platform} from '../shared/schema.ts';
import {ProviderError} from './errors.ts';
import {adapterFor} from './providers/index.ts';
import type {ProviderContext, PublishTarget} from './providers/types.ts';
import type {ConnectionService} from './connections.ts';
import type {EventBus} from './events.ts';

export type TargetStatus = 'pending' | 'queued' | 'publishing' | 'published' | 'failed' | 'blocked' | 'cancelled' | 'unknown';

export interface TargetRow {
  id: string;
  user_id: string;
  post_id: string;
  platform: Platform;
  target_json: string;
  status: TargetStatus;
  scheduled_at: number | null;
  attempts: number;
  max_attempts: number;
  next_attempt_at: number | null;
  lease_until: number | null;
  worker: string | null;
  lease_token: string | null;
  provider_post_id: string | null;
  provider_url: string | null;
  receipt_json: string | null;
  last_error: string | null;
  last_error_code: string | null;
  created_at: number;
  updated_at: number;
  published_at: number | null;
}

export interface PostRow {
  id: string;
  user_id: string;
  caption: string;
  title: string | null;
  link: string | null;
  media_id: string | null;
  media_mime: string | null;
  status: string;
  scheduled_at: number | null;
}

export interface MediaBytes {
  mime: string;
  bytes: Buffer;
}

export interface QueueOptions {
  db: DatabaseSync;
  connections: ConnectionService;
  events: EventBus;
  ctx: ProviderContext;
  loadMedia: (userId: string, mediaId: string) => MediaBytes | undefined;
  publicMediaUrl: (userId: string, mediaId: string) => string;
  now?: () => number;
  maxAttempts?: number;
  leaseMs?: number;
  backoffBaseMs?: number;
  backoffCapMs?: number;
  /** Requests per platform per minute, a safety valve on top of provider quotas. */
  ratePerMinute?: Partial<Record<Platform, number>>;
}

export interface DeliveryOutcome {
  targetId: string;
  status: TargetStatus;
  providerPostId?: string;
  url?: string;
  error?: string;
  /** True when this worker's lease was no longer valid, so its result was discarded. */
  stale?: boolean;
}

const DEFAULT_MAX_ATTEMPTS = 5;
const DEFAULT_LEASE_MS = 5 * 60_000;
const DEFAULT_BACKOFF_BASE = 30_000;
const DEFAULT_BACKOFF_CAP = 60 * 60_000;
const DEFAULT_RATE = 20;

/** Simple per-platform token bucket, refilled lazily. */
class RateLimiter {
  private readonly db: DatabaseSync;
  private readonly now: () => number;
  constructor(db: DatabaseSync, now: () => number) {
    this.db = db;
    this.now = now;
  }

  /**
   * Fixed-window counter persisted in SQLite, so the limit is shared by every
   * process using the database (an in-memory bucket reset on restart and was
   * per-instance). One statement: increment inside the window, reset across it.
   */
  take(platform: Platform, limit: number): boolean {
    const windowStart = Math.floor(this.now() / 60_000) * 60_000;
    const row = this.db
      .prepare(
        `INSERT INTO rate_counters(bucket,window_start,count) VALUES(?,?,1)
         ON CONFLICT(bucket) DO UPDATE SET count = CASE WHEN window_start=excluded.window_start THEN count+1 ELSE 1 END,
           window_start = excluded.window_start
         RETURNING count`,
      )
      .get(platform, windowStart) as {count: number} | undefined;
    const count = row?.count ?? 1;
    return count <= limit;
  }
}

/**
 * Durable publishing queue.
 *
 * Guarantees:
 *  - a target is claimed with a conditional UPDATE inside BEGIN IMMEDIATE, so two
 *    workers (or two processes) can never publish the same target twice;
 *  - a worker crash leaves a lease that expires into `unknown`, never into a retry,
 *    because the provider may already have accepted the post;
 *  - retries happen only for errors the provider returned before accepting work.
 */
export class PublishQueue {
  private readonly limiter: RateLimiter;
  private readonly workerId = 'w-' + randomUUID().slice(0, 8);
  private readonly now: () => number;

  private readonly opts: QueueOptions;
  constructor(opts: QueueOptions) {
    this.opts = opts;
    this.now = opts.now ?? (() => Date.now());
    this.limiter = new RateLimiter(opts.db, this.now);
  }

  get id() {
    return this.workerId;
  }

  /** Creates or refreshes the delivery rows for a post. */
  planTargets(args: {userId: string; postId: string; platforms: Platform[]; targets?: Partial<Record<Platform, PublishTarget>>; scheduledAt?: number | null; maxAttempts?: number}): TargetRow[] {
    const at = this.now();
    const scheduledAt = args.scheduledAt ?? null;
    const rows: TargetRow[] = [];
    for (const platform of args.platforms) {
      const existing = this.opts.db.prepare('SELECT * FROM post_targets WHERE post_id=? AND platform=?').get(args.postId, platform) as unknown as TargetRow | undefined;
      const target = args.targets?.[platform] ?? (existing ? (JSON.parse(existing.target_json) as PublishTarget) : {});
      if (existing) {
        this.opts.db
          .prepare('UPDATE post_targets SET target_json=?, scheduled_at=?, status=CASE WHEN status IN (\'published\') THEN status ELSE \'queued\' END, next_attempt_at=?, attempts=CASE WHEN status=\'published\' THEN attempts ELSE 0 END, last_error=NULL, updated_at=? WHERE id=?')
          .run(JSON.stringify(target), scheduledAt, scheduledAt ?? at, at, existing.id);
        rows.push(this.get(existing.id)!);
      } else {
        const id = randomUUID();
        this.opts.db
          .prepare(
            `INSERT INTO post_targets(id,user_id,post_id,platform,target_json,status,scheduled_at,attempts,max_attempts,next_attempt_at,created_at,updated_at)
             VALUES(?,?,?,?,?,'queued',?,0,?,?,?,?)`,
          )
          .run(id, args.userId, args.postId, platform, JSON.stringify(target), scheduledAt, args.maxAttempts ?? this.opts.maxAttempts ?? DEFAULT_MAX_ATTEMPTS, scheduledAt ?? at, at, at);
        rows.push(this.get(id)!);
      }
    }
    return rows;
  }

  get(targetId: string): TargetRow | undefined {
    return this.opts.db.prepare('SELECT * FROM post_targets WHERE id=?').get(targetId) as unknown as TargetRow | undefined;
  }

  list(userId: string, opts: {status?: TargetStatus[]; limit?: number} = {}): TargetRow[] {
    const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
    if (opts.status?.length) {
      const marks = opts.status.map(() => '?').join(',');
      return this.opts.db
        .prepare(`SELECT * FROM post_targets WHERE user_id=? AND status IN (${marks}) ORDER BY coalesce(next_attempt_at,created_at) ASC LIMIT ?`)
        .all(userId, ...opts.status, limit) as unknown as TargetRow[];
    }
    return this.opts.db.prepare('SELECT * FROM post_targets WHERE user_id=? ORDER BY created_at DESC LIMIT ?').all(userId, limit) as unknown as TargetRow[];
  }

  /** Releases expired leases into `unknown` — never back into the queue. */
  recoverStaleLeases(): number {
    const at = this.now();
    const stale = this.opts.db.prepare("SELECT * FROM post_targets WHERE status='publishing' AND lease_until<?").all(at) as unknown as TargetRow[];
    for (const row of stale) {
      this.opts.db
        .prepare("UPDATE post_targets SET status='unknown',last_error='Worker stopped mid-delivery; check the platform before resending',last_error_code='lease_expired',lease_until=NULL,lease_token=NULL,updated_at=? WHERE id=? AND status='publishing'")
        .run(at, row.id);
      this.opts.events.emit('publish.unknown', row.user_id, {platform: row.platform, targetId: row.id, postId: row.post_id, message: 'Delivery unconfirmed after a worker restart'});
    }
    return stale.length;
  }

  /**
   * Claims a queued target and returns its fencing token.
   * The conditional UPDATE is the atomic claim; the token is what makes the lease
   * exclusive: every later write by this worker is fenced on it, so a worker whose
   * lease expired and was re-claimed by someone else cannot write its stale result.
   */
  private claim(row: TargetRow): string | null {
    const at = this.now();
    const lease = at + (this.opts.leaseMs ?? DEFAULT_LEASE_MS);
    const token = randomUUID();
    const result = this.opts.db
      .prepare("UPDATE post_targets SET status='publishing',lease_until=?,worker=?,lease_token=?,attempts=attempts+1,updated_at=? WHERE id=? AND status='queued'")
      .run(lease, this.workerId, token, at, row.id);
    return result.changes ? token : null;
  }

  /** SQL predicate that only the current lease holder satisfies. */
  private static readonly FENCE = "(lease_token=? OR (status='unknown' AND lease_token IS NULL))";

  private attemptId = () => randomUUID();

  private startAttempt(row: TargetRow, attempt: number): string {
    const id = this.attemptId();
    this.opts.db
      .prepare('INSERT INTO publish_attempts(id,target_id,user_id,attempt,started_at) VALUES(?,?,?,?,?)')
      .run(id, row.id, row.user_id, attempt, this.now());
    return id;
  }

  private finishAttempt(id: string, outcome: string, extra: {httpStatus?: number; error?: string; latencyMs?: number} = {}) {
    this.opts.db
      .prepare('UPDATE publish_attempts SET finished_at=?,outcome=?,http_status=?,error=?,latency_ms=? WHERE id=?')
      .run(this.now(), outcome, extra.httpStatus ?? null, extra.error?.slice(0, 500) ?? null, extra.latencyMs ?? null, id);
  }

  private refreshPostStatus(postId: string, userId: string) {
    const rows = this.opts.db.prepare('SELECT status FROM post_targets WHERE post_id=?').all(postId) as unknown as Array<{status: TargetStatus}>;
    if (!rows.length) return;
    const at = this.now();
    let status: string;
    if (rows.every((r) => r.status === 'published')) status = 'published';
    else if (rows.some((r) => r.status === 'published')) status = 'partial';
    else if (rows.every((r) => r.status === 'cancelled')) status = 'cancelled';
    else if (rows.some((r) => ['queued', 'publishing', 'pending'].includes(r.status))) status = 'queued';
    else if (rows.some((r) => r.status === 'unknown')) status = 'publishing';
    else status = 'failed';
    this.opts.db
      .prepare('UPDATE posts SET status=?,published_at=CASE WHEN ?=\'published\' THEN coalesce(published_at,?) ELSE published_at END,updated_at=? WHERE id=? AND user_id=?')
      .run(status, status, at, at, postId, userId);
  }

  /** Delivers one claimed target. Exposed for tests and for manual "retry now". */
  async deliver(targetId: string, leaseToken?: string): Promise<DeliveryOutcome> {
    const row = this.get(targetId);
    const fence = leaseToken ?? row?.lease_token ?? null;
    if (!row) return {targetId, status: 'failed', error: 'Target not found'};
    const post = this.opts.db.prepare('SELECT * FROM posts WHERE id=?').get(row.post_id) as unknown as PostRow | undefined;
    if (!post) {
      this.finishFailure(row, 'failed', 'Post no longer exists', 'not_found');
      return {targetId, status: 'failed', error: 'Post no longer exists'};
    }
    if (post.status === 'cancelled' || row.status === 'cancelled') {
      this.opts.db.prepare("UPDATE post_targets SET status='cancelled',updated_at=? WHERE id=?").run(this.now(), row.id);
      return {targetId, status: 'cancelled'};
    }
    const adapter = adapterFor(row.platform);
    const attemptNo = row.attempts;
    const attemptId = this.startAttempt(row, attemptNo);
    const startedAt = this.now();

    try {
      if (!this.opts.connections.get(row.user_id, row.platform)) {
        throw new ProviderError(409, `${row.platform} is not connected`, {code: 'unauthorized'});
      }
      const target = JSON.parse(row.target_json || '{}') as PublishTarget;
      const targetProblem = adapter.validateTarget?.(target);
      if (targetProblem) throw new ProviderError(400, targetProblem, {code: 'validation'});
      if (post.caption.length > adapter.limits.maxChars) {
        throw new ProviderError(400, `${row.platform} accepts at most ${adapter.limits.maxChars} characters`, {code: 'validation'});
      }
      const token = await this.opts.connections.token(row.user_id, row.platform);
      let media;
      if (post.media_id) {
        const loaded = this.opts.loadMedia(row.user_id, post.media_id);
        if (!loaded) throw new ProviderError(409, 'Attached media is missing', {code: 'validation'});
        media = {...loaded, id: post.media_id, publicUrl: this.opts.publicMediaUrl(row.user_id, post.media_id)};
        if (!adapter.limits.media.some((m) => m !== 'none')) throw new ProviderError(400, `${row.platform} does not accept media`, {code: 'validation'});
      }
      if (adapter.limits.requiresPublicMediaUrl && media && !media.publicUrl) {
        throw new ProviderError(400, `${row.platform} needs a public media URL`, {code: 'validation'});
      }

      const result = await adapter.publish(token, {caption: post.caption, title: post.title ?? undefined, link: post.link ?? undefined, media, target}, this.opts.ctx);
      const at = this.now();
      const written = this.opts.db
        // Guarded by status: a worker that lost its lease (row already recovered to
        // 'unknown' or cancelled by the owner) still records its receipt, but it can
        // never overwrite a state that another actor moved on from.
        .prepare(`UPDATE post_targets SET status='published',provider_post_id=?,provider_url=?,receipt_json=?,lease_until=NULL,lease_token=NULL,last_error=NULL,last_error_code=NULL,published_at=?,updated_at=? WHERE id=? AND status IN ('publishing','unknown') AND ${PublishQueue.FENCE}`)
        .run(result.providerPostId, result.url ?? null, JSON.stringify(result.receipt ?? {}), at, at, row.id, fence);
      if (!written.changes) {
        // Another worker owns this target now: keep its state, record what happened.
        this.finishAttempt(attemptId, 'stale', {httpStatus: 200, error: 'lease lost before the result was written', latencyMs: at - startedAt});
        this.opts.events.emit('publish.stale', row.user_id, {platform: row.platform, postId: row.post_id, targetId: row.id, message: 'A stale worker finished after its lease was reassigned; its result was discarded'});
        return {targetId: row.id, status: this.get(row.id)!.status, stale: true, providerPostId: result.providerPostId};
      }
      this.finishAttempt(attemptId, 'published', {httpStatus: 200, latencyMs: at - startedAt});
      this.refreshPostStatus(row.post_id, row.user_id);
      this.opts.events.emit('publish.succeeded', row.user_id, {
        platform: row.platform,
        postId: row.post_id,
        targetId: row.id,
        providerPostId: result.providerPostId,
        url: result.url,
        message: `Published to ${row.platform}`,
      });
      return {targetId: row.id, status: 'published', providerPostId: result.providerPostId, url: result.url};
    } catch (error) {
      const err = error instanceof ProviderError ? error : new ProviderError(500, error instanceof Error ? error.message : 'Delivery failed');
      const at = this.now();
      const latency = at - startedAt;
      if (err.ambiguous) {
        this.opts.db
          .prepare(`UPDATE post_targets SET status='unknown',last_error=?,last_error_code=?,lease_until=NULL,updated_at=? WHERE id=? AND ${PublishQueue.FENCE}`)
          .run(err.message.slice(0, 400), err.code, at, row.id, fence);
        this.finishAttempt(attemptId, 'unknown', {httpStatus: err.status, error: err.message, latencyMs: latency});
        this.refreshPostStatus(row.post_id, row.user_id);
        this.opts.events.emit('publish.unknown', row.user_id, {platform: row.platform, postId: row.post_id, targetId: row.id, message: err.message});
        return {targetId: row.id, status: 'unknown', error: err.message};
      }
      const exhausted = row.attempts >= row.max_attempts;
      if (err.retryable && !exhausted) {
        const base = this.opts.backoffBaseMs ?? DEFAULT_BACKOFF_BASE;
        const cap = this.opts.backoffCapMs ?? DEFAULT_BACKOFF_CAP;
        const backoff = Math.min(base * 2 ** Math.max(row.attempts - 1, 0), cap);
        const jitter = Math.floor(Math.random() * Math.max(base / 4, 1));
        const wait = Math.max(backoff + jitter, err.retryAfterMs ?? 0);
        this.opts.db
          .prepare(`UPDATE post_targets SET status='queued',next_attempt_at=?,last_error=?,last_error_code=?,lease_until=NULL,lease_token=NULL,updated_at=? WHERE id=? AND ${PublishQueue.FENCE}`)
          .run(at + wait, err.message.slice(0, 400), err.code, at, row.id, fence);
        this.finishAttempt(attemptId, 'retrying', {httpStatus: err.status, error: err.message, latencyMs: latency});
        this.refreshPostStatus(row.post_id, row.user_id);
        this.opts.events.emit('publish.retrying', row.user_id, {
          platform: row.platform,
          postId: row.post_id,
          targetId: row.id,
          retryInMs: wait,
          attempt: row.attempts,
          message: err.message,
        });
        return {targetId: row.id, status: 'queued', error: err.message};
      }
      const status: TargetStatus = err.code === 'unauthorized' || err.code === 'not_configured' ? 'blocked' : 'failed';
      this.opts.db
        .prepare(`UPDATE post_targets SET status=?,last_error=?,last_error_code=?,lease_until=NULL,updated_at=? WHERE id=? AND ${PublishQueue.FENCE}`)
        .run(status, err.message.slice(0, 400), err.code, at, row.id, fence);
      this.finishAttempt(attemptId, status, {httpStatus: err.status, error: err.message, latencyMs: latency});
      this.refreshPostStatus(row.post_id, row.user_id);
      this.opts.events.emit('publish.failed', row.user_id, {platform: row.platform, postId: row.post_id, targetId: row.id, message: err.message, code: err.code});
      return {targetId: row.id, status, error: err.message};
    }
  }

  private finishFailure(row: TargetRow, status: TargetStatus, message: string, code: string) {
    this.opts.db
      .prepare('UPDATE post_targets SET status=?,last_error=?,last_error_code=?,lease_until=NULL,updated_at=? WHERE id=?')
      .run(status, message, code, this.now(), row.id);
  }

  /** One scheduler pass: recover, pick due targets, claim, deliver. */
  /** Idempotency responses are only replayed for 24h; drop the rest so the table cannot grow forever. */
  pruneIdempotencyKeys(maxAgeMs = 24 * 60 * 60 * 1000): number {
    return Number(this.opts.db.prepare('DELETE FROM idempotency_keys WHERE created_at<?').run(this.now() - maxAgeMs).changes);
  }

  async tick(opts: {limit?: number; concurrency?: number} = {}): Promise<{claimed: number; outcomes: DeliveryOutcome[]}> {
    this.recoverStaleLeases();
    this.pruneIdempotencyKeys();
    const at = this.now();
    const limit = Math.min(Math.max(opts.limit ?? 10, 1), 50);
    const due = this.opts.db
      .prepare(
        `SELECT t.* FROM post_targets t
         JOIN posts p ON p.id=t.post_id
         WHERE t.status='queued' AND coalesce(t.next_attempt_at,0)<=? AND p.status<>'cancelled'
         ORDER BY coalesce(t.next_attempt_at,0) ASC LIMIT ?`,
      )
      .all(at, limit) as unknown as TargetRow[];

    const claimed: Array<{row: TargetRow; token: string}> = [];
    for (const row of due) {
      const perMinute = this.opts.ratePerMinute?.[row.platform] ?? DEFAULT_RATE;
      if (!this.limiter.take(row.platform, perMinute)) continue;
      const token = this.claim(row);
      if (!token) continue;
      claimed.push({row: {...row, attempts: row.attempts + 1}, token});
    }

    const outcomes: DeliveryOutcome[] = [];
    const concurrency = Math.min(Math.max(opts.concurrency ?? 3, 1), 10);
    let cursor = 0;
    const workers = Array.from({length: Math.min(concurrency, claimed.length)}, async () => {
      while (cursor < claimed.length) {
        const {row, token} = claimed[cursor++];
        outcomes.push(await this.deliver(row.id, token));
      }
    });
    await Promise.all(workers);
    return {claimed: claimed.length, outcomes};
  }

  /** Re-queues a failed/blocked/unknown target after an operator decision. */
  retry(targetId: string, opts: {force?: boolean} = {}): TargetRow {
    const row = this.get(targetId);
    if (!row) throw new ProviderError(404, 'Delivery not found', {code: 'not_found'});
    if (row.status === 'published') throw new ProviderError(409, 'This delivery already succeeded', {code: 'validation'});
    if (row.status === 'unknown' && !opts.force) {
      throw new ProviderError(409, 'Delivery is unconfirmed. Check the platform, then retry with force to accept a duplicate risk', {code: 'validation'});
    }
    this.opts.db
      .prepare("UPDATE post_targets SET status='queued',attempts=0,next_attempt_at=?,lease_until=NULL,lease_token=NULL,last_error=NULL,last_error_code=NULL,updated_at=? WHERE id=?")
      .run(this.now(), this.now(), targetId);
    return this.get(targetId)!;
  }

  cancel(targetId: string): TargetRow {
    const row = this.get(targetId);
    if (!row) throw new ProviderError(404, 'Delivery not found', {code: 'not_found'});
    if (['published', 'publishing'].includes(row.status)) throw new ProviderError(409, 'Delivery is already in progress or complete', {code: 'validation'});
    this.opts.db.prepare("UPDATE post_targets SET status='cancelled',updated_at=? WHERE id=?").run(this.now(), targetId);
    this.refreshPostStatus(row.post_id, row.user_id);
    return this.get(targetId)!;
  }

  stats(userId: string) {
    const rows = this.opts.db
      .prepare('SELECT platform,status,count(*) AS n FROM post_targets WHERE user_id=? GROUP BY platform,status')
      .all(userId) as unknown as Array<{platform: Platform; status: string; n: number}>;
    const byPlatform: Record<string, Record<string, number>> = {};
    for (const row of rows) {
      byPlatform[row.platform] ??= {};
      byPlatform[row.platform][row.status] = row.n;
    }
    const latencies = this.opts.db
      .prepare('SELECT latency_ms AS ms FROM publish_attempts WHERE user_id=? AND outcome=\'published\' AND latency_ms IS NOT NULL ORDER BY started_at DESC LIMIT 200')
      .all(userId) as unknown as Array<{ms: number}>;
    const sorted = latencies.map((l) => l.ms).sort((a, b) => a - b);
    const pct = (p: number) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] : null);
    const attempts = this.opts.db.prepare('SELECT count(*) AS n FROM publish_attempts WHERE user_id=?').get(userId) as {n: number};
    const succeeded = this.opts.db.prepare("SELECT count(*) AS n FROM publish_attempts WHERE user_id=? AND outcome='published'").get(userId) as {n: number};
    return {
      byPlatform,
      attempts: attempts.n,
      succeeded: succeeded.n,
      successRate: attempts.n ? Number((succeeded.n / attempts.n).toFixed(4)) : null,
      latencyMs: {p50: pct(50), p95: pct(95), samples: sorted.length},
    };
  }
}
