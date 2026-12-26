import type {FastifyInstance, FastifyReply, FastifyRequest} from 'fastify';
import type {DatabaseSync} from 'node:sqlite';
import {randomUUID, timingSafeEqual} from 'node:crypto';
import {z} from 'zod';
import {platforms, type Platform} from '../shared/schema.ts';
import {ApiError, ProviderError, badRequest, conflict, notFound} from './errors.ts';
import {adapterFor, providerCatalog} from './providers/index.ts';
import {SCOPES, type ApiKeyService, type Scope} from './apikeys.ts';
import type {ConnectionService} from './connections.ts';
import type {OAuthEngine} from './oauth2.ts';
import type {PublishQueue, TargetRow, PostRow} from './queue.ts';
import type {WebhookService} from './webhooks.ts';
import type {EventBus} from './events.ts';
import type {MediaService} from './media.ts';
import type {ProviderContext} from './providers/index.ts';
import {SARVAM_LANGUAGES, SARVAM_MAX_TTS_CHARS, SARVAM_STT_MODELS, SARVAM_TTS_MODELS, toSrt, type SarvamSpeech} from './sarvam.ts';
import {reviewPost} from './review.ts';
import {ALLOWED_MEDIA, validMedia} from './media.ts';

export interface V1Deps {
  db: DatabaseSync;
  env: NodeJS.ProcessEnv;
  origin: string;
  production: boolean;
  connections: ConnectionService;
  oauth: OAuthEngine;
  queue: PublishQueue;
  webhooks: WebhookService;
  keys: ApiKeyService;
  events: EventBus;
  media: MediaService;
  /** Provider transport context (shared with the queue and OAuth engine). */
  ctx: ProviderContext;
  /** Sarvam speech (Bulbul TTS / Saaras STT). Credential-gated. */
  voice: SarvamSpeech;
  /** Returns the signed-in user, or null. */
  sessionUser: (req: FastifyRequest) => {id: string; email: string; name: string} | null;
  sessionToken: (req: FastifyRequest) => string | undefined;
  runTick: () => Promise<void>;
  now?: () => number;
}

interface Actor {
  userId: string;
  via: 'session' | 'key';
  scopes: Scope[];
  keyId?: string;
}

const parse = <T>(schema: z.ZodType<T>, value: unknown, message = 'Invalid request'): T => {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw badRequest(message, result.error.issues.map((i) => ({path: i.path.join('.'), message: i.message})));
  }
  return result.data;
};

const platformSchema = z.enum(platforms);
const epoch = z.union([z.number().int().positive(), z.string().datetime({offset: true}), z.string().datetime()]).transform((v) => (typeof v === 'number' ? v : Date.parse(v)));
const targetMap = z.record(z.string(), z.record(z.string(), z.string().max(2000))).default({});

const postCreateSchema = z
  .object({
    caption: z.string().max(5000).default(''),
    title: z.string().max(300).optional(),
    link: z.string().url().max(2000).optional(),
    mediaId: z.string().regex(/^media-[0-9a-f-]{36}$/).optional(),
    platforms: z.array(platformSchema).min(1).max(12),
    targets: targetMap.optional(),
    scheduledAt: epoch.optional(),
    publishNow: z.boolean().optional(),
  })
  .strict();

export interface V1Handle {
  authenticate: (req: FastifyRequest) => Actor | null;
}

export async function attachV1(app: FastifyInstance, deps: V1Deps): Promise<V1Handle> {
  const now = deps.now ?? (() => Date.now());

  function authenticate(req: FastifyRequest): Actor | null {
    const header = req.headers.authorization;
    if (typeof header === 'string' && header.toLowerCase().startsWith('bearer ')) {
      const key = deps.keys.authenticate(header.slice(7).trim());
      return key ? {userId: key.userId, via: 'key', scopes: key.scopes, keyId: key.keyId} : null;
    }
    const user = deps.sessionUser(req);
    return user ? {userId: user.id, via: 'session', scopes: [...SCOPES]} : null;
  }

  const requireActor = (req: FastifyRequest, scope: Scope): Actor => {
    const actor = authenticate(req);
    if (!actor) throw new ApiError(401, 'unauthorized', 'Provide a session cookie or an API key');
    if (!actor.scopes.includes(scope)) throw new ApiError(403, 'insufficient_scope', `This key is missing the ${scope} scope`);
    return actor;
  };

  const targetDto = (row: TargetRow) => ({
    id: row.id,
    platform: row.platform,
    status: row.status,
    target: JSON.parse(row.target_json || '{}'),
    attempts: row.attempts,
    max_attempts: row.max_attempts,
    scheduled_at: row.scheduled_at,
    next_attempt_at: row.next_attempt_at,
    provider_post_id: row.provider_post_id,
    url: row.provider_url,
    receipt: row.receipt_json ? JSON.parse(row.receipt_json) : null,
    last_error: row.last_error,
    last_error_code: row.last_error_code,
    published_at: row.published_at,
    updated_at: row.updated_at,
  });

  const postDto = (row: PostRow & {approved_at?: number | null; published_at?: number | null; created_at: number; updated_at: number}, targets: TargetRow[]) => ({
    id: row.id,
    status: row.status,
    caption: row.caption,
    title: row.title,
    link: row.link,
    media_id: row.media_id,
    media_mime: row.media_mime,
    scheduled_at: row.scheduled_at,
    approved_at: row.approved_at ?? null,
    published_at: row.published_at ?? null,
    created_at: row.created_at,
    updated_at: row.updated_at,
    targets: targets.map(targetDto),
  });

  const getPost = (userId: string, id: string) => {
    const row = deps.db.prepare('SELECT * FROM posts WHERE id=? AND user_id=?').get(id, userId) as (PostRow & {approved_at: number | null; published_at: number | null; created_at: number; updated_at: number}) | undefined;
    if (!row) throw notFound('Post not found');
    return row;
  };

  const getTarget = (userId: string, id: string) => {
    const row = deps.db.prepare('SELECT * FROM post_targets WHERE id=? AND user_id=?').get(id, userId) as unknown as TargetRow | undefined;
    if (!row) throw notFound('Delivery not found');
    return row;
  };

  const targetsOf = (postId: string) => deps.db.prepare('SELECT * FROM post_targets WHERE post_id=? ORDER BY platform').all(postId) as unknown as TargetRow[];

  /** Runs the delivery plan and returns per-platform problems before anything is queued. */
  function validatePlan(args: {userId: string; caption: string; platforms: Platform[]; mediaId?: string | null; targets: Record<string, Record<string, string>>; requireConnection: boolean}) {
    const problems: Array<{platform: string; field: string; message: string}> = [];
    for (const platform of args.platforms) {
      const adapter = adapterFor(platform);
      if (!adapter.configured(deps.env)) {
        problems.push({platform, field: 'provider', message: `Server is missing credentials: ${adapter.missing(deps.env).join(', ') || 'app registration'}`});
        continue;
      }
      if (args.caption.length > adapter.limits.maxChars) {
        problems.push({platform, field: 'caption', message: `Maximum ${adapter.limits.maxChars} characters`});
      }
      if (args.mediaId && !adapter.limits.media.some((m) => m !== 'none')) {
        problems.push({platform, field: 'media', message: `${platform} does not accept media`});
      }
      const targetProblem = adapter.validateTarget?.(args.targets[platform] ?? {});
      if (targetProblem) problems.push({platform, field: 'target', message: targetProblem});
      if (args.requireConnection && !deps.connections.get(args.userId, platform)) {
        problems.push({platform, field: 'connection', message: `${platform} is not connected`});
      }
    }
    if (!args.caption.trim() && !args.mediaId) problems.push({platform: '*', field: 'caption', message: 'A post needs text or media'});
    return problems;
  }

  function insertPendingTargets(userId: string, postId: string, list: Platform[], targets: Record<string, Record<string, string>>) {
    const at = now();
    for (const platform of list) {
      deps.db
        .prepare(
          `INSERT INTO post_targets(id,user_id,post_id,platform,target_json,status,scheduled_at,attempts,max_attempts,next_attempt_at,created_at,updated_at)
           VALUES(?,?,?,?,?,'pending',NULL,0,5,NULL,?,?)
           ON CONFLICT(post_id,platform) DO UPDATE SET target_json=excluded.target_json,updated_at=excluded.updated_at`,
        )
        .run(randomUUID(), userId, postId, platform, JSON.stringify(targets[platform] ?? {}), at, at);
    }
  }

  function schedulePost(userId: string, postId: string, at: number | null, list: Platform[], targets: Record<string, Record<string, string>>) {
    deps.queue.planTargets({userId, postId, platforms: list, targets: targets as Partial<Record<Platform, Record<string, string>>>, scheduledAt: at});
    deps.db.prepare("UPDATE posts SET status='queued',scheduled_at=?,approved_at=?,updated_at=? WHERE id=? AND user_id=?").run(at, now(), now(), postId, userId);
    deps.events.emit('post.scheduled', userId, {postId, scheduledAt: at, platforms: list, message: at ? 'Post scheduled' : 'Post queued for immediate delivery'});
  }

  // ---------------------------------------------------------------- plugin
  await app.register(async (v1) => {
    v1.setErrorHandler((err: any, req, reply) => {
      const requestId = (req.id as string) ?? randomUUID();
      if (err instanceof ApiError) return reply.code(err.statusCode).send({error: {code: err.code, message: err.message, details: err.details, request_id: requestId}});
      if (err instanceof ProviderError) {
        const status = err.status >= 400 && err.status < 500 ? err.status : err.status === 503 ? 503 : 502;
        return reply.code(status).send({error: {code: err.code, message: err.message, request_id: requestId}});
      }
      if (err?.statusCode === 429) return reply.code(429).send({error: {code: 'rate_limited', message: 'Too many requests', request_id: requestId}});
      if (err?.validation) return reply.code(400).send({error: {code: 'invalid_request', message: err.message, request_id: requestId}});
      return reply.code(err?.statusCode && err.statusCode < 500 ? err.statusCode : 500).send({error: {code: 'internal_error', message: 'Unexpected server error', request_id: requestId}});
    });

    v1.addHook('onSend', async (req, reply, payload) => {
      reply.header('X-Request-Id', req.id);
      return payload;
    });

    // ------------------------------------------------------------ public
    v1.get('/health', async () => ({ok: true, api: 'v1', time: now()}));

    v1.get('/providers', async (req) => {
      const actor = requireActor(req, 'connections:read');
      const catalog = providerCatalog(deps.env);
      return {
        providers: catalog.map((entry) => {
          const connection = deps.connections.get(actor.userId, entry.platform);
          return {
            ...entry,
            connection: connection
              ? {id: connection.external_id, label: connection.label, paused: Boolean(connection.paused), checked_at: connection.checked_at}
              : null,
          };
        }),
      };
    });

    v1.get('/me', async (req) => {
      const actor = authenticate(req);
      if (!actor) throw new ApiError(401, 'unauthorized', 'Provide a session cookie or an API key');
      const user = deps.db.prepare('SELECT id,email,name FROM users WHERE id=?').get(actor.userId) as {id: string; email: string; name: string};
      return {...user, auth: {via: actor.via, key_id: actor.keyId ?? null, scopes: actor.scopes}};
    });

    // ------------------------------------------------------- connections
    v1.get('/connections', async (req) => {
      const actor = requireActor(req, 'connections:read');
      const rows = deps.connections.list(actor.userId);
      return {
        connections: rows.map((row) => ({
          platform: row.provider,
          external_id: row.external_id,
          label: row.label,
          paused: Boolean(row.paused),
          checked_at: row.checked_at,
        })),
      };
    });

    v1.post('/connections/:platform/oauth/start', async (req, reply) => {
      const actor = requireActor(req, 'connections:write');
      if (actor.via !== 'session') throw new ApiError(400, 'session_required', 'OAuth must be started from a signed-in browser session');
      const platform = parse(platformSchema, (req.params as {platform: string}).platform);
      const session = deps.sessionToken(req);
      if (!session) throw new ApiError(401, 'unauthorized', 'Session cookie missing');
      const started = deps.oauth.start(platform, actor.userId, session);
      reply.setCookie(started.cookieName, started.nonce, {path: started.callbackPath, httpOnly: true, secure: deps.production, sameSite: 'lax', maxAge: 600});
      return {url: started.url, platform, state: started.state};
    });

    v1.get('/oauth/:platform/callback', async (req, reply) => {
      const platform = parse(platformSchema, (req.params as {platform: string}).platform);
      const query = req.query as Record<string, string | undefined>;
      const nonce = (req.cookies as Record<string, string>)[deps.oauth.cookieName(platform)];
      reply.clearCookie(deps.oauth.cookieName(platform), {path: deps.oauth.callbackPath(platform)});
      try {
        if (!query.state) throw new ApiError(400, 'invalid_request', 'Missing state');
        await deps.oauth.complete({platform, state: query.state, code: query.code, error: query.error, nonce, sessionToken: deps.sessionToken(req)});
        return reply.redirect(`/?oauth=success&platform=${encodeURIComponent(platform)}`);
      } catch (err) {
        const reason = err instanceof Error && err.message ? encodeURIComponent(err.message.slice(0, 120)) : 'failed';
        return reply.redirect(`/?oauth=failed&platform=${encodeURIComponent(platform)}&reason=${reason}`);
      }
    });

    v1.post('/connections/:platform/token', async (req) => {
      const actor = requireActor(req, 'connections:write');
      const platform = parse(platformSchema, (req.params as {platform: string}).platform);
      const {token} = parse(z.object({token: z.string().trim().min(8).max(4096)}).strict(), req.body);
      const adapter = adapterFor(platform);
      if (adapter.auth.kind === 'oauth2' && !adapter.configured(deps.env)) {
        throw new ApiError(503, 'provider_not_configured', `${platform} needs ${adapter.missing(deps.env).join(', ')} on the server, or use OAuth once configured`);
      }
      const identity = await adapter.identity({access: token}, deps.ctx);
      deps.connections.save(actor.userId, platform, identity, {access: token});
      deps.events.emit('connection.connected', actor.userId, {platform, label: identity.label, message: `${platform} connected as ${identity.label}`});
      return {platform, label: identity.label, external_id: identity.id};
    });

    v1.post('/connections/:platform/verify', async (req) => {
      const actor = requireActor(req, 'connections:write');
      const platform = parse(platformSchema, (req.params as {platform: string}).platform);
      const identity = await deps.connections.verify(actor.userId, platform);
      deps.events.emit('connection.refreshed', actor.userId, {platform, label: identity.label, message: `${platform} identity confirmed`});
      return {platform, label: identity.label, external_id: identity.id};
    });

    v1.patch('/connections/:platform', async (req) => {
      const actor = requireActor(req, 'connections:write');
      const platform = parse(platformSchema, (req.params as {platform: string}).platform);
      const {paused} = parse(z.object({paused: z.boolean()}).strict(), req.body);
      if (!deps.connections.setPaused(actor.userId, platform, paused)) throw notFound('Connection not found');
      deps.events.emit('connection.paused', actor.userId, {platform, paused, message: paused ? `${platform} paused` : `${platform} resumed`});
      return {platform, paused};
    });

    v1.delete('/connections/:platform', async (req) => {
      const actor = requireActor(req, 'connections:write');
      const platform = parse(platformSchema, (req.params as {platform: string}).platform);
      if (!deps.connections.remove(actor.userId, platform)) throw notFound('Connection not found');
      deps.db
        .prepare("UPDATE post_targets SET status='blocked',last_error='Account disconnected',last_error_code='unauthorized',updated_at=? WHERE user_id=? AND platform=? AND status IN ('queued','publishing')")
        .run(now(), actor.userId, platform);
      deps.events.emit('connection.revoked', actor.userId, {platform, message: `${platform} disconnected`});
      return {platform, connected: false};
    });

    // ------------------------------------------------------------- media
    v1.post('/media', {bodyLimit: 12_000_000, config: {rateLimit: {max: 30, timeWindow: '1 minute'}}}, async (req, reply) => {
      const actor = requireActor(req, 'media:write');
      const body = parse(
        z.object({mime: z.enum(ALLOWED_MEDIA), data: z.string().max(11_200_000).regex(/^[A-Za-z0-9+/]+={0,2}$/)}).strict(),
        req.body,
      );
      const bytes = Buffer.from(body.data, 'base64');
      if (bytes.length < 16 || bytes.length > 8 * 1024 * 1024 || !validMedia(body.mime, bytes)) {
        throw badRequest('Unsupported or invalid media; maximum 8 MiB');
      }
      const saved = deps.media.save(actor.userId, body.mime, bytes);
      return reply.code(201).send({id: saved.id, mime: body.mime, size: saved.size, url: deps.media.publicUrl(actor.userId, saved.id)});
    });

    v1.get('/media/public/:token', async (req, reply) => {
      const {token} = req.params as {token: string};
      const claims = deps.media.verify(token);
      if (!claims) return reply.code(403).send({error: {code: 'invalid_token', message: 'Media link expired'}});
      const row = deps.media.load(claims.userId, claims.mediaId);
      if (!row) return reply.code(404).send({error: {code: 'not_found', message: 'Media not found'}});
      return reply.type(row.mime).header('Cache-Control', 'private, max-age=300').send(row.bytes);
    });

    v1.get('/media/:id', async (req, reply) => {
      const actor = requireActor(req, 'posts:read');
      const {id} = req.params as {id: string};
      const row = deps.media.load(actor.userId, id);
      if (!row) throw notFound('Media not found');
      return reply.type(row.mime).send(row.bytes);
    });

    // ------------------------------------------------------------- posts
    v1.post('/posts', async (req, reply) => {
      const actor = requireActor(req, 'posts:write');
      const idempotency = req.headers['idempotency-key'];
      const body = parse(postCreateSchema, req.body, 'Invalid post payload');
      const platformsRequested = [...new Set(body.platforms)] as Platform[];
      const targets = (body.targets ?? {}) as Record<string, Record<string, string>>;
      const scheduledAt = body.scheduledAt ?? (body.publishNow ? now() : null);

      const cacheKey = typeof idempotency === 'string' ? idempotency.slice(0, 200) : null;
      const requestHash = Buffer.from(JSON.stringify(body)).toString('base64url').slice(0, 64);
      if (cacheKey) {
        const existing = deps.db.prepare('SELECT * FROM idempotency_keys WHERE user_id=? AND key=?').get(actor.userId, cacheKey) as {request_hash: string; response: string; status: number} | undefined;
        if (existing) {
          if (existing.request_hash !== requestHash) throw conflict('Idempotency-Key was already used with a different payload');
          return reply.code(existing.status).send(JSON.parse(existing.response));
        }
      }

      if (body.mediaId && !deps.media.load(actor.userId, body.mediaId)) throw badRequest('Unknown media id');
      const requireConnection = Boolean(scheduledAt);
      const problems = validatePlan({userId: actor.userId, caption: body.caption, platforms: platformsRequested, mediaId: body.mediaId, targets, requireConnection});
      if (problems.length) {
        throw new ApiError(422, 'unpublishable', 'Some platforms cannot accept this post', problems);
      }

      const id = randomUUID();
      const at = now();
      deps.db
        .prepare('INSERT INTO posts(id,user_id,caption,title,link,media_id,media_mime,status,scheduled_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
        .run(id, actor.userId, body.caption, body.title ?? null, body.link ?? null, body.mediaId ?? null, body.mediaId ? deps.media.load(actor.userId, body.mediaId)!.mime : null, 'draft', scheduledAt, at, at);
      insertPendingTargets(actor.userId, id, platformsRequested, targets);
      deps.events.emit('post.created', actor.userId, {postId: id, platforms: platformsRequested, message: 'Post created'});

      if (scheduledAt) {
        schedulePost(actor.userId, id, scheduledAt, platformsRequested, targets);
        if (body.publishNow) await deps.runTick();
      }
      const response = postDto(getPost(actor.userId, id), targetsOf(id));
      if (cacheKey) {
        deps.db
          .prepare('INSERT OR REPLACE INTO idempotency_keys(user_id,key,route,request_hash,status,response,created_at) VALUES(?,?,?,?,?,?,?)')
          .run(actor.userId, cacheKey, 'POST /posts', requestHash, 201, JSON.stringify(response), at);
      }
      return reply.code(201).send(response);
    });

    v1.get('/posts', async (req) => {
      const actor = requireActor(req, 'posts:read');
      const query = req.query as {status?: string; limit?: string; cursor?: string};
      const limit = Math.min(Math.max(Number(query.limit ?? 25) || 25, 1), 100);
      const args: Array<string | number> = [actor.userId];
      let sql = 'SELECT * FROM posts WHERE user_id=?';
      if (query.status) {
        const list = query.status.split(',').filter(Boolean);
        if (list.length) {
          sql += ` AND status IN (${list.map(() => '?').join(',')})`;
          args.push(...list);
        }
      }
      if (query.cursor && Number(query.cursor)) {
        sql += ' AND created_at < ?';
        args.push(Number(query.cursor));
      }
      sql += ' ORDER BY created_at DESC LIMIT ?';
      args.push(limit + 1);
      const rows = deps.db.prepare(sql).all(...args) as unknown as Array<PostRow & {approved_at: number | null; published_at: number | null; created_at: number; updated_at: number}>;
      const page = rows.slice(0, limit);
      return {
        posts: page.map((row) => postDto(row, targetsOf(row.id))),
        next_cursor: rows.length > limit ? String(page[page.length - 1].created_at) : null,
      };
    });

    v1.get('/posts/:id', async (req) => {
      const actor = requireActor(req, 'posts:read');
      const row = getPost(actor.userId, (req.params as {id: string}).id);
      return postDto(row, targetsOf(row.id));
    });

    v1.patch('/posts/:id', async (req) => {
      const actor = requireActor(req, 'posts:write');
      const row = getPost(actor.userId, (req.params as {id: string}).id);
      if (row.status !== 'draft') throw conflict('Only drafts can be edited; cancel and re-create to change a queued post');
      const patch = parse(
        z
          .object({
            caption: z.string().max(5000).optional(),
            title: z.string().max(300).nullish(),
            link: z.string().url().max(2000).nullish(),
            mediaId: z.string().regex(/^media-[0-9a-f-]{36}$/).nullish(),
            platforms: z.array(platformSchema).min(1).max(12).optional(),
            targets: targetMap.optional(),
          })
          .strict(),
        req.body,
      );
      const mediaId = patch.mediaId === undefined ? row.media_id : patch.mediaId;
      const caption = patch.caption ?? row.caption;
      const list = patch.platforms ?? (targetsOf(row.id).map((t) => t.platform) as Platform[]);
      const targets = (patch.targets ?? Object.fromEntries(targetsOf(row.id).map((t) => [t.platform, JSON.parse(t.target_json || '{}')]))) as Record<string, Record<string, string>>;
      const problems = validatePlan({userId: actor.userId, caption, platforms: list, mediaId, targets, requireConnection: false});
      if (problems.length) throw new ApiError(422, 'unpublishable', 'Some platforms cannot accept this post', problems);
      deps.db
        .prepare('UPDATE posts SET caption=?,title=?,link=?,media_id=?,media_mime=?,updated_at=? WHERE id=? AND user_id=?')
        .run(caption, patch.title === undefined ? row.title : patch.title, patch.link === undefined ? row.link : patch.link, mediaId ?? null, mediaId ? deps.media.load(actor.userId, mediaId)?.mime ?? null : null, now(), row.id, actor.userId);
      if (patch.platforms) {
        deps.db.prepare("DELETE FROM post_targets WHERE post_id=? AND status='pending'").run(row.id);
      }
      insertPendingTargets(actor.userId, row.id, list, targets);
      deps.events.emit('post.updated', actor.userId, {postId: row.id, message: 'Draft updated'});
      return postDto(getPost(actor.userId, row.id), targetsOf(row.id));
    });

    v1.post('/posts/:id/schedule', async (req) => {
      const actor = requireActor(req, 'posts:write');
      const row = getPost(actor.userId, (req.params as {id: string}).id);
      const {scheduledAt} = parse(z.object({scheduledAt: epoch}).strict(), req.body);
      if (row.status === 'published') throw conflict('This post is already published');
      if (scheduledAt < now() - 60_000) throw badRequest('scheduledAt must be in the future');
      const list = targetsOf(row.id).map((t) => t.platform) as Platform[];
      const targets = Object.fromEntries(targetsOf(row.id).map((t) => [t.platform, JSON.parse(t.target_json || '{}')])) as Record<string, Record<string, string>>;
      const problems = validatePlan({userId: actor.userId, caption: row.caption, platforms: list, mediaId: row.media_id, targets, requireConnection: true});
      if (problems.length) throw new ApiError(422, 'unpublishable', 'Some platforms cannot accept this post', problems);
      schedulePost(actor.userId, row.id, scheduledAt, list, targets);
      return postDto(getPost(actor.userId, row.id), targetsOf(row.id));
    });

    v1.post('/posts/:id/preflight', async (req) => {
      const actor = requireActor(req, 'posts:read');
      const row = getPost(actor.userId, (req.params as {id: string}).id);
      const list = targetsOf(row.id);
      return reviewPost({caption: row.caption, mediaId: row.media_id, platforms: list.map((t) => t.platform), targets: Object.fromEntries(list.map((t) => [t.platform, JSON.parse(t.target_json || '{}')])), hasTitle: Boolean(row.title)});
    });

    v1.post('/posts/:id/publish', async (req) => {
      const actor = requireActor(req, 'publish');
      const row = getPost(actor.userId, (req.params as {id: string}).id);
      if (row.status === 'published') throw conflict('This post is already published');
      const body = parse(z.object({waitForResult: z.boolean().optional(), autoApprove: z.boolean().optional()}).strict().default({}), req.body ?? {});
      const list = targetsOf(row.id).map((t) => t.platform) as Platform[];
      if (body.autoApprove) {
        const review = reviewPost({caption: row.caption, mediaId: row.media_id, platforms: list, targets: Object.fromEntries(targetsOf(row.id).map((t) => [t.platform, JSON.parse(t.target_json || '{}')])), hasTitle: Boolean(row.title)});
        if (review.verdict !== 'approve') {
          throw new ApiError(409, 'review_required', `The approval reviewer did not auto-approve this post (${review.verdict})`, review.findings);
        }
      }
      const targets = Object.fromEntries(targetsOf(row.id).map((t) => [t.platform, JSON.parse(t.target_json || '{}')])) as Record<string, Record<string, string>>;
      const problems = validatePlan({userId: actor.userId, caption: row.caption, platforms: list, mediaId: row.media_id, targets, requireConnection: true});
      if (problems.length) throw new ApiError(422, 'unpublishable', 'Some platforms cannot accept this post', problems);
      schedulePost(actor.userId, row.id, now(), list, targets);
      deps.events.emit('publish.queued', actor.userId, {postId: row.id, platforms: list, message: 'Delivery queued'});
      if (body.waitForResult !== false) await deps.runTick();
      return postDto(getPost(actor.userId, row.id), targetsOf(row.id));
    });

    v1.delete('/posts/:id', async (req) => {
      const actor = requireActor(req, 'posts:write');
      const row = getPost(actor.userId, (req.params as {id: string}).id);
      if (row.status === 'published') throw conflict('Published posts cannot be deleted here');
      deps.db.prepare("UPDATE post_targets SET status='cancelled',updated_at=? WHERE post_id=? AND status NOT IN ('published')").run(now(), row.id);
      deps.db.prepare("UPDATE posts SET status='cancelled',updated_at=? WHERE id=? AND user_id=?").run(now(), row.id, actor.userId);
      deps.events.emit('post.cancelled', actor.userId, {postId: row.id, message: 'Post cancelled'});
      return {id: row.id, status: 'cancelled'};
    });

    // -------------------------------------------------------------- jobs
    v1.get('/jobs', async (req) => {
      const actor = requireActor(req, 'posts:read');
      const query = req.query as {status?: string; limit?: string};
      const status = query.status?.split(',').filter(Boolean) as TargetRow['status'][] | undefined;
      const rows = deps.queue.list(actor.userId, {status, limit: Number(query.limit ?? 50) || 50});
      return {jobs: rows.map(targetDto)};
    });

    v1.post('/jobs/:id/retry', async (req) => {
      const actor = requireActor(req, 'publish');
      const {force} = parse(z.object({force: z.boolean().optional()}).strict().default({}), req.body ?? {});
      getTarget(actor.userId, (req.params as {id: string}).id);
      const row = deps.queue.retry((req.params as {id: string}).id, {force});
      return targetDto(row);
    });

    v1.post('/jobs/:id/cancel', async (req) => {
      const actor = requireActor(req, 'publish');
      getTarget(actor.userId, (req.params as {id: string}).id);
      return targetDto(deps.queue.cancel((req.params as {id: string}).id));
    });

    // --------------------------------------------------------- analytics
    v1.get('/analytics/overview', async (req) => {
      const actor = requireActor(req, 'analytics:read');
      const stats = deps.queue.stats(actor.userId);
      const posts = deps.db.prepare('SELECT status,count(*) AS n FROM posts WHERE user_id=? GROUP BY status').all(actor.userId) as unknown as Array<{status: string; n: number}>;
      const upcoming = deps.db
        .prepare("SELECT count(*) AS n FROM post_targets WHERE user_id=? AND status='queued' AND next_attempt_at>?")
        .get(actor.userId, now()) as {n: number};
      const next = deps.db
        .prepare("SELECT min(next_attempt_at) AS at FROM post_targets WHERE user_id=? AND status='queued'")
        .get(actor.userId) as {at: number | null};
      return {
        posts: Object.fromEntries(posts.map((p) => [p.status, p.n])),
        deliveries: stats,
        scheduled: upcoming.n,
        next_delivery_at: next.at,
      };
    });

    v1.get('/events', async (req) => {
      const actor = requireActor(req, 'posts:read');
      const limit = Math.min(Number((req.query as {limit?: string}).limit ?? 50) || 50, 200);
      return {
        events: deps.db.prepare('SELECT id,kind,provider,detail,created_at AS createdAt FROM events WHERE user_id=? ORDER BY created_at DESC LIMIT ?').all(actor.userId, limit),
      };
    });

    // ---------------------------------------------------------- webhooks
    v1.get('/webhooks', async (req) => {
      const actor = requireActor(req, 'webhooks:manage');
      return {webhooks: deps.webhooks.list(actor.userId).map((e) => ({...e, secret_encrypted: undefined}))};
    });

    v1.post('/webhooks', async (req, reply) => {
      const actor = requireActor(req, 'webhooks:manage');
      const body = parse(
        z.object({url: z.string().url().max(2000), events: z.array(z.string().max(60)).max(50).default(['*']), description: z.string().max(200).optional()}).strict(),
        req.body,
      );
      const created = deps.webhooks.register({userId: actor.userId, url: body.url, events: body.events, description: body.description});
      return reply.code(201).send({
        id: created.endpoint.id,
        url: created.endpoint.url,
        events: JSON.parse(created.endpoint.events),
        secret: created.secret,
        note: 'Store this secret now; it is not shown again.',
      });
    });

    v1.patch('/webhooks/:id', async (req) => {
      const actor = requireActor(req, 'webhooks:manage');
      const body = parse(
        z.object({url: z.string().url().max(2000).optional(), events: z.array(z.string().max(60)).max(50).optional(), active: z.boolean().optional(), description: z.string().max(200).optional()}).strict(),
        req.body,
      );
      const row = deps.webhooks.update(actor.userId, (req.params as {id: string}).id, body);
      return {id: row.id, url: row.url, events: JSON.parse(row.events), active: Boolean(row.active)};
    });

    v1.delete('/webhooks/:id', async (req) => {
      const actor = requireActor(req, 'webhooks:manage');
      if (!deps.webhooks.remove(actor.userId, (req.params as {id: string}).id)) throw notFound('Webhook endpoint not found');
      return {deleted: true};
    });

    v1.post('/webhooks/:id/test', async (req) => {
      const actor = requireActor(req, 'webhooks:manage');
      const deliveries = deps.webhooks.test(actor.userId, (req.params as {id: string}).id);
      const result = await deps.webhooks.deliverPending(20);
      const fresh = deps.webhooks.deliveries(actor.userId, (req.params as {id: string}).id, 5);
      return {queued: deliveries.length, ...result, deliveries: fresh};
    });

    v1.get('/webhooks/:id/deliveries', async (req) => {
      const actor = requireActor(req, 'webhooks:manage');
      return {deliveries: deps.webhooks.deliveries(actor.userId, (req.params as {id: string}).id, Number((req.query as {limit?: string}).limit ?? 50) || 50)};
    });

    // -------------------------------------------------------------- keys
    v1.get('/keys', async (req) => {
      const actor = requireActor(req, 'keys:manage');
      return {keys: deps.keys.list(actor.userId).map((k) => ({...k, scopes: JSON.parse(k.scopes)}))};
    });

    v1.post('/keys', async (req, reply) => {
      const actor = requireActor(req, 'keys:manage');
      if (actor.via !== 'session') throw new ApiError(400, 'session_required', 'Create API keys from the web app, not with another key');
      const body = parse(
        z.object({name: z.string().trim().min(1).max(80), scopes: z.array(z.enum(SCOPES)).max(SCOPES.length).optional(), expiresAt: epoch.nullish()}).strict(),
        req.body,
      );
      const created = deps.keys.create(actor.userId, {name: body.name, scopes: body.scopes, expiresAt: body.expiresAt ?? null});
      return reply.code(201).send({...created.record, scopes: JSON.parse(created.record.scopes), key: created.key, note: 'Store this key now; it is not shown again.'});
    });

    v1.delete('/keys/:id', async (req) => {
      const actor = requireActor(req, 'keys:manage');
      if (!deps.keys.revoke(actor.userId, (req.params as {id: string}).id)) throw notFound('API key not found');
      return {revoked: true};
    });

    // ------------------------------------------------------------- voice
    v1.get('/voice', async (req) => {
      requireActor(req, 'voice:use');
      return {
        configured: deps.voice.configured,
        languages: [...SARVAM_LANGUAGES],
        limits: {maxChars: SARVAM_MAX_TTS_CHARS, maxAudioBytes: 8 * 1024 * 1024},
        models: {tts: [...SARVAM_TTS_MODELS], stt: [...SARVAM_STT_MODELS]},
      };
    });

    v1.post('/voice/speech', {bodyLimit: 64_000, config: {rateLimit: {max: 20, timeWindow: '1 minute'}}}, async (req, reply) => {
      requireActor(req, 'voice:use');
      const body = parse(
        z.object({
          text: z.string().min(1).max(SARVAM_MAX_TTS_CHARS),
          languageCode: z.enum(SARVAM_LANGUAGES).optional(),
          speaker: z.string().max(60).optional(),
          pace: z.number().min(0.5).max(2).optional(),
          pitch: z.number().min(-0.5).max(0.5).optional(),
          codec: z.enum(['mp3', 'wav']).optional(),
        }).strict(),
        req.body,
      );
      const out = await deps.voice.tts(body);
      return reply.code(201).send({audio: out.audio.toString('base64'), mime: out.mime, request_id: out.requestId, language_code: body.languageCode ?? 'ml-IN'});
    });

    v1.post('/voice/transcribe', {bodyLimit: 12_000_000, config: {rateLimit: {max: 20, timeWindow: '1 minute'}}}, async (req) => {
      requireActor(req, 'voice:use');
      const body = parse(
        z.object({
          audio: z.string().max(11_200_000).regex(/^[A-Za-z0-9+/]+={0,2}$/),
          mime: z.enum(['audio/wav', 'audio/mpeg', 'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/x-m4a', 'audio/flac']),
          filename: z.string().max(120).optional(),
          languageCode: z.enum(SARVAM_LANGUAGES).optional(),
          mode: z.enum(['transcribe', 'translate', 'verbatim', 'translit', 'codemix']).optional(),
        }).strict(),
        req.body,
      );
      const out = await deps.voice.stt({audio: Buffer.from(body.audio, 'base64'), mime: body.mime, filename: body.filename, languageCode: body.languageCode, mode: body.mode});
      return {transcript: out.transcript, language_code: out.languageCode, request_id: out.requestId};
    });

    v1.post('/voice/subtitles', {bodyLimit: 12_000_000, config: {rateLimit: {max: 20, timeWindow: '1 minute'}}}, async (req) => {
      requireActor(req, 'voice:use');
      const body = parse(
        z.object({
          audio: z.string().max(11_200_000).regex(/^[A-Za-z0-9+/]+={0,2}$/),
          mime: z.enum(['audio/wav', 'audio/mpeg', 'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/x-m4a', 'audio/flac']),
          filename: z.string().max(120).optional(),
          languageCode: z.enum(SARVAM_LANGUAGES).optional(),
          mode: z.enum(['transcribe', 'translate', 'verbatim', 'translit', 'codemix']).optional(),
        }).strict(),
        req.body,
      );
      const out = await deps.voice.stt({audio: Buffer.from(body.audio, 'base64'), mime: body.mime, filename: body.filename, languageCode: body.languageCode, mode: body.mode, timestamps: 'segment'});
      if (!out.segments.length) throw new ApiError(422, 'no_timestamps', 'Sarvam returned no timestamped segments for this audio');
      return {srt: toSrt(out.segments), segments: out.segments, language_code: out.languageCode, transcript: out.transcript};
    });

    // ------------------------------------------------------------- cron
    v1.post('/internal/tick', async (req, reply) => {
      const token = typeof req.headers['x-socialhub-tick'] === 'string' ? (req.headers['x-socialhub-tick'] as string) : '';
      const expected = deps.env.SOCIALHUB_TICK_TOKEN ?? '';
      // constant-time compare so the token cannot be probed byte by byte
      const supplied = Buffer.from(token, 'utf8');
      const wanted = Buffer.from(expected, 'utf8');
      const matches = expected.length > 0 && supplied.length === wanted.length && timingSafeEqual(supplied, wanted);
      if (expected && !matches) return reply.code(403).send({error: {code: 'forbidden', message: 'Invalid tick token'}});
      if (!expected && deps.production) return reply.code(503).send({error: {code: 'unavailable', message: 'Set SOCIALHUB_TICK_TOKEN to enable external ticks'}});
      await deps.runTick();
      return {ok: true, at: now()};
    });
  }, {prefix: '/api/v1'});

  return {authenticate};
}
