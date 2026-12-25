import {Transport, type TransportOptions} from './http.ts';
import type {
  AnalyticsOverview,
  ApiKey,
  Connection,
  Delivery,
  MediaUpload,
  NewPost,
  Page,
  Platform,
  Post,
  ProviderInfo,
  Scope,
  WebhookDelivery,
  WebhookEndpoint,
} from './types.ts';

export interface SocialHubOptions extends Omit<TransportOptions, 'baseUrl'> {
  /** Origin of the deployment, e.g. `https://social.example.com` (with or without `/api/v1`). */
  baseUrl: string;
}

const idempotency = () => (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : 'idem-' + Date.now() + '-' + Math.random().toString(36).slice(2));

/**
 * SocialHub API client.
 *
 * ```ts
 * const hub = new SocialHub({baseUrl: 'https://social.example.com', apiKey: process.env.SOCIALHUB_KEY!});
 * const post = await hub.posts.create({caption: 'Ship it', platforms: ['Twitter', 'LinkedIn']});
 * await hub.posts.publish(post.id);
 * ```
 */
export class SocialHub {
  readonly transport: Transport;
  readonly posts: PostsResource;
  readonly connections: ConnectionsResource;
  readonly media: MediaResource;
  readonly jobs: JobsResource;
  readonly webhooks: WebhooksResource;
  readonly keys: KeysResource;
  readonly analytics: AnalyticsResource;

  constructor(options: SocialHubOptions) {
    this.transport = new Transport(options);
    this.posts = new PostsResource(this.transport);
    this.connections = new ConnectionsResource(this.transport);
    this.media = new MediaResource(this.transport);
    this.jobs = new JobsResource(this.transport);
    this.webhooks = new WebhooksResource(this.transport);
    this.keys = new KeysResource(this.transport);
    this.analytics = new AnalyticsResource(this.transport);
  }

  me() {
    return this.transport.request<{id: string; email: string; name: string; auth: {via: string; scopes: Scope[]}}>({path: '/me'});
  }

  events(limit = 50) {
    return this.transport.request<{events: Array<{id: string; kind: string; provider: Platform | null; detail: string; createdAt: number}>}>({path: '/events', query: {limit}});
  }

  health() {
    return this.transport.request<{ok: boolean; api: string; time: number}>({path: '/health'});
  }
}

class PostsResource {
  private readonly transport: Transport;
  constructor(transport: Transport) {
    this.transport = transport;
  }

  /** Creates a draft, a scheduled post, or an immediate publish (when `publishNow`). */
  create(input: NewPost, options: {idempotencyKey?: string} = {}) {
    return this.transport.request<Post>({
      method: 'POST',
      path: '/posts',
      body: input,
      idempotencyKey: options.idempotencyKey ?? idempotency(),
    });
  }

  list(options: {status?: string | string[]; limit?: number; cursor?: string} = {}) {
    const status = Array.isArray(options.status) ? options.status.join(',') : options.status;
    return this.transport
      .request<{posts: Post[]; next_cursor: string | null}>({path: '/posts', query: {status, limit: options.limit, cursor: options.cursor}})
      .then((page) => ({items: page.posts, nextCursor: page.next_cursor}) as Page<Post>);
  }

  get(id: string) {
    return this.transport.request<Post>({path: `/posts/${encodeURIComponent(id)}`});
  }

  update(id: string, patch: Partial<Pick<NewPost, 'caption' | 'title' | 'link' | 'mediaId' | 'platforms' | 'targets'>>) {
    return this.transport.request<Post>({method: 'PATCH', path: `/posts/${encodeURIComponent(id)}`, body: patch});
  }

  schedule(id: string, scheduledAt: number | Date) {
    const at = scheduledAt instanceof Date ? scheduledAt.getTime() : scheduledAt;
    return this.transport.request<Post>({method: 'POST', path: `/posts/${encodeURIComponent(id)}/schedule`, body: {scheduledAt: at}});
  }

  /** Publishes now. Resolves after the delivery attempt has run (unless waitForResult is false). */
  publish(id: string, options: {waitForResult?: boolean} = {}) {
    return this.transport.request<Post>({method: 'POST', path: `/posts/${encodeURIComponent(id)}/publish`, body: {waitForResult: options.waitForResult ?? true}});
  }

  cancel(id: string) {
    return this.transport.request<{id: string; status: string}>({method: 'DELETE', path: `/posts/${encodeURIComponent(id)}`});
  }
}

class ConnectionsResource {
  private readonly transport: Transport;
  constructor(transport: Transport) {
    this.transport = transport;
  }

  providers() {
    return this.transport.request<{providers: ProviderInfo[]}>({path: '/providers'}).then((r) => r.providers);
  }

  list() {
    return this.transport.request<{connections: Connection[]}>({path: '/connections'}).then((r) => r.connections);
  }

  /** Returns an authorization URL to open in a browser (session auth only). */
  startOAuth(platform: Platform) {
    return this.transport.request<{url: string; platform: Platform; state: string}>({method: 'POST', path: `/connections/${platform}/oauth/start`});
  }

  /** Imports a provider token and verifies its identity immediately. */
  importToken(platform: Platform, token: string) {
    return this.transport.request<{platform: Platform; label: string; external_id: string}>({method: 'POST', path: `/connections/${platform}/token`, body: {token}});
  }

  verify(platform: Platform) {
    return this.transport.request<{platform: Platform; label: string; external_id: string}>({method: 'POST', path: `/connections/${platform}/verify`});
  }

  pause(platform: Platform, paused = true) {
    return this.transport.request<{platform: Platform; paused: boolean}>({method: 'PATCH', path: `/connections/${platform}`, body: {paused}});
  }

  remove(platform: Platform) {
    return this.transport.request<{platform: Platform; connected: boolean}>({method: 'DELETE', path: `/connections/${platform}`});
  }
}

class MediaResource {
  private readonly transport: Transport;
  constructor(transport: Transport) {
    this.transport = transport;
  }

  /** Uploads bytes (max 8 MiB) and returns a signed, expiring public URL. */
  async upload(bytes: Uint8Array | Buffer | Blob, mime: string) {
    let raw: Uint8Array;
    if (typeof Blob !== 'undefined' && bytes instanceof Blob) raw = new Uint8Array(await bytes.arrayBuffer());
    else raw = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes as ArrayBufferLike);
    const base64 = typeof Buffer !== 'undefined' ? Buffer.from(raw).toString('base64') : btoa(String.fromCharCode(...raw));
    return this.transport.request<MediaUpload>({method: 'POST', path: '/media', body: {mime, data: base64}});
  }

  async download(id: string): Promise<Uint8Array> {
    return this.transport.request<Uint8Array>({path: `/media/${encodeURIComponent(id)}`});
  }
}

class JobsResource {
  private readonly transport: Transport;
  constructor(transport: Transport) {
    this.transport = transport;
  }

  list(options: {status?: string | string[]; limit?: number} = {}) {
    const status = Array.isArray(options.status) ? options.status.join(',') : options.status;
    return this.transport.request<{jobs: Delivery[]}>({path: '/jobs', query: {status, limit: options.limit}}).then((r) => r.jobs);
  }

  retry(id: string, options: {force?: boolean} = {}) {
    return this.transport.request<Delivery>({method: 'POST', path: `/jobs/${encodeURIComponent(id)}/retry`, body: {force: options.force ?? false}});
  }

  cancel(id: string) {
    return this.transport.request<Delivery>({method: 'POST', path: `/jobs/${encodeURIComponent(id)}/cancel`});
  }
}

class WebhooksResource {
  private readonly transport: Transport;
  constructor(transport: Transport) {
    this.transport = transport;
  }

  list() {
    return this.transport.request<{webhooks: WebhookEndpoint[]}>({path: '/webhooks'}).then((r) => r.webhooks);
  }

  /** The returned `secret` is shown once — store it before returning from your handler. */
  create(input: {url: string; events?: string[]; description?: string}) {
    return this.transport.request<{id: string; url: string; events: string[]; secret: string; note: string}>({method: 'POST', path: '/webhooks', body: {events: ['*'], ...input}});
  }

  update(id: string, patch: {url?: string; events?: string[]; active?: boolean; description?: string}) {
    return this.transport.request<WebhookEndpoint>({method: 'PATCH', path: `/webhooks/${encodeURIComponent(id)}`, body: patch});
  }

  remove(id: string) {
    return this.transport.request<{deleted: boolean}>({method: 'DELETE', path: `/webhooks/${encodeURIComponent(id)}`});
  }

  test(id: string) {
    return this.transport.request<{queued: number; attempted: number; delivered: number; failed: number; deliveries: WebhookDelivery[]}>({method: 'POST', path: `/webhooks/${encodeURIComponent(id)}/test`});
  }

  deliveries(id: string, limit = 50) {
    return this.transport.request<{deliveries: WebhookDelivery[]}>({path: `/webhooks/${encodeURIComponent(id)}/deliveries`, query: {limit}}).then((r) => r.deliveries);
  }
}

class KeysResource {
  private readonly transport: Transport;
  constructor(transport: Transport) {
    this.transport = transport;
  }

  list() {
    return this.transport.request<{keys: ApiKey[]}>({path: '/keys'}).then((r) => r.keys);
  }

  /** Creates a key. The plaintext `key` is returned once. */
  create(input: {name: string; scopes?: Scope[]; expiresAt?: number | null}) {
    return this.transport.request<ApiKey & {key: string; note: string}>({method: 'POST', path: '/keys', body: input});
  }

  revoke(id: string) {
    return this.transport.request<{revoked: boolean}>({method: 'DELETE', path: `/keys/${encodeURIComponent(id)}`});
  }
}

class AnalyticsResource {
  private readonly transport: Transport;
  constructor(transport: Transport) {
    this.transport = transport;
  }

  overview() {
    return this.transport.request<AnalyticsOverview>({path: '/analytics/overview'});
  }
}

export {verifyWebhook, parseWebhookEvent, createReplayGuard} from './webhooks.ts';
export type {VerifyWebhookOptions, ReplayGuard, ReplayGuardOptions} from './webhooks.ts';
export {SocialHubError, AuthenticationError, PermissionError, ValidationError, NotFoundError, RateLimitError, NetworkError} from './errors.ts';
export type * from './types.ts';
export {Transport} from './http.ts';
