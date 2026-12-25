import {createHmac, randomBytes, randomUUID, timingSafeEqual} from 'node:crypto';
import {lookup as dnsLookup} from 'node:dns/promises';
import {request as httpsRequest} from 'node:https';
import type {DatabaseSync} from 'node:sqlite';
import type {DomainEvent, EventBus} from './events.ts';
import type {Vault} from './connections.ts';
import {ProviderError} from './errors.ts';

export interface WebhookEndpoint {
  id: string;
  user_id: string;
  url: string;
  description: string;
  secret_encrypted: string;
  events: string;
  active: number;
  created_at: number;
  updated_at: number;
  disabled_reason: string | null;
}

export interface WebhookDelivery {
  id: string;
  endpoint_id: string;
  user_id: string;
  event: string;
  payload: string;
  status: 'queued' | 'delivering' | 'delivered' | 'failed' | 'dead';
  attempts: number;
  next_attempt_at: number;
  response_status: number | null;
  last_error: string | null;
  created_at: number;
  delivered_at: number | null;
}

export interface WebhookOptions {
  db: DatabaseSync;
  vault: Vault;
  events: EventBus;
  fetch?: typeof fetch;
  env: NodeJS.ProcessEnv;
  now?: () => number;
  maxAttempts?: number;
  backoffBaseMs?: number;
  timeoutMs?: number;
  /** Injectable DNS resolver (tests). Defaults to dns.promises.lookup. */
  lookup?: (hostname: string, options: {all: true}) => Promise<Array<{address: string; family: number}>>;
}

const PRIVATE_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0', '::1', '169.254.169.254', 'metadata.google.internal']);

/** True for any address a server must never call: loopback, private, link-local, CGNAT, multicast, doc ranges. */
export function isPrivateIp(address: string): boolean {
  const host = address.toLowerCase().replace(/^\[|\]$/g, '');
  const mapped = /^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/.exec(host);
  if (mapped) return isPrivateIp(mapped[1]);
  if (host === '::' || host === '::1') return true;
  if (host.includes(':')) {
    const first = host.split(':')[0];
    const lead = parseInt(first.padStart(4, '0').slice(0, 4), 16);
    if (Number.isFinite(lead)) {
      if ((lead & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
      if ((lead & 0xffc0) === 0xfe80) return true; // fe80::/10 link local
      if ((lead & 0xff00) === 0xff00) return true; // ff00::/8 multicast
    }
    return false;
  }
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!v4) return false;
  const [a, b, c] = [Number(v4[1]), Number(v4[2]), Number(v4[3])];
  if ([a, b, c, Number(v4[4])].some((n) => n > 255)) return true;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link local + cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast + reserved + broadcast
  if (a === 192 && b === 0 && c === 0) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51 && c === 100) return true;
  if (a === 203 && b === 0 && c === 113) return true;
  return false;
}

export function isPrivateAddress(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (PRIVATE_HOSTS.has(host)) return true;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')) return isPrivateIp(host);
  return host.endsWith('.local') || host.endsWith('.internal');
}

export interface ResolvedHost {address: string; family: number}

/**
 * Resolves a webhook hostname and refuses it if ANY answer is a private address.
 * Checking the name is not enough: a public DNS record can point at 10.0.0.1.
 * The caller then connects to the returned address (IP pinning), so a second
 * resolution between the check and the request cannot swap in a private target.
 */
export async function resolvePublicHost(hostname: string, lookup: WebhookOptions['lookup'] = dnsLookup): Promise<ResolvedHost> {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')) {
    if (isPrivateIp(host)) throw new ProviderError(400, 'Webhook host resolves to a private address', {code: 'validation'});
    return {address: host, family: host.includes(':') ? 6 : 4};
  }
  const answers = (await lookup(host, {all: true})) as ResolvedHost[];
  if (!answers?.length) throw new ProviderError(400, 'Webhook host did not resolve', {code: 'validation'});
  for (const answer of answers) {
    if (isPrivateIp(answer.address)) throw new ProviderError(400, 'Webhook host resolves to a private address', {code: 'validation'});
  }
  return answers[0];
}

/** HTTPS POST to a pinned address: SNI and Host still come from the URL, the socket goes to `address`. */
export function httpsPostPinned(url: string, options: {address: string; family: number; headers: Record<string, string>; body: string; timeoutMs: number}): Promise<{status: number; text: string; headers: Record<string, string | string[] | undefined>}> {
  return new Promise((resolve, reject) => {
    const request = httpsRequest(url, {
      method: 'POST',
      headers: {...options.headers, 'content-length': Buffer.byteLength(options.body)},
      lookup: (_hostname, _opts, callback) => callback(null, options.address, options.family),
      timeout: options.timeoutMs,
    }, (response) => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk) => chunks.push(chunk as Buffer));
      response.on('end', () => resolve({status: response.statusCode ?? 0, text: Buffer.concat(chunks).toString('utf8'), headers: response.headers}));
    });
    request.on('timeout', () => request.destroy(new Error('webhook timed out')));
    request.on('error', reject);
    request.end(options.body);
  });
}

/** Stripe-style signature: t=<unix>,v1=<hmac-sha256(secret, "t.body")>. */
export function signWebhook(secret: string, timestamp: number, body: string): string {
  const mac = createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');
  return `t=${timestamp},v1=${mac}`;
}

export function verifyWebhookSignature(args: {secret: string; header: string | null; body: string; toleranceSeconds?: number; now?: number}): boolean {
  if (!args.header) return false;
  const parts = Object.fromEntries(
    args.header
      .split(',')
      .map((chunk) => chunk.trim().split('='))
      .filter((pair) => pair.length === 2)
      .map(([k, v]) => [k, v]),
  ) as Record<string, string>;
  if (!parts.t || !parts.v1) return false;
  const timestamp = Number(parts.t);
  if (!Number.isFinite(timestamp)) return false;
  const tolerance = (args.toleranceSeconds ?? 300) * 1000;
  const now = args.now ?? Date.now();
  if (Math.abs(now - timestamp * 1000) > tolerance) return false;
  const expected = createHmac('sha256', args.secret).update(`${parts.t}.${args.body}`).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(parts.v1, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Outbound webhooks: per-endpoint secrets, HMAC signatures, at-least-once delivery
 * with exponential backoff, SSRF protection and automatic disable on 410 Gone.
 */
export class WebhookService {
  private readonly fetchImpl: typeof fetch;
  private readonly now: () => number;

  private readonly opts: WebhookOptions;
  constructor(opts: WebhookOptions) {
    this.opts = opts;
    this.fetchImpl = opts.fetch ?? fetch;
    this.now = opts.now ?? (() => Date.now());
    opts.events.on((event) => this.fanout(event));
  }

  private aad(userId: string, endpointId: string) {
    return `${userId}:webhook:${endpointId}`;
  }

  secret(endpoint: WebhookEndpoint): string {
    return this.opts.vault.decrypt<string>(endpoint.secret_encrypted, this.aad(endpoint.user_id, endpoint.id));
  }

  register(args: {userId: string; url: string; events: string[]; description?: string}): {endpoint: WebhookEndpoint; secret: string} {
    const parsed = new URL(args.url);
    if (!['https:', 'http:'].includes(parsed.protocol)) throw new ProviderError(400, 'Webhook URLs must be http(s)', {code: 'validation'});
    const dev = this.opts.env.NODE_ENV !== 'production';
    if (parsed.protocol === 'http:' && !dev && !isPrivateAddress(parsed.hostname)) {
      throw new ProviderError(400, 'Webhook URLs must use https in production', {code: 'validation'});
    }
    if (isPrivateAddress(parsed.hostname) && !dev) throw new ProviderError(400, 'Webhook URLs may not point at private addresses', {code: 'validation'});
    const events = args.events.length ? args.events : ['*'];
    const id = randomUUID();
    const secret = 'whsec_' + randomBytes(24).toString('base64url');
    const at = this.now();
    this.opts.db
      .prepare('INSERT INTO webhook_endpoints(id,user_id,url,description,secret_encrypted,events,active,created_at,updated_at) VALUES(?,?,?,?,?,?,1,?,?)')
      .run(id, args.userId, args.url, (args.description ?? '').slice(0, 200), this.opts.vault.encrypt(secret, this.aad(args.userId, id)), JSON.stringify(events), at, at);
    const endpoint = this.opts.db.prepare('SELECT * FROM webhook_endpoints WHERE id=?').get(id) as unknown as WebhookEndpoint;
    return {endpoint, secret};
  }

  list(userId: string): Array<WebhookEndpoint & {secret_hint: string}> {
    const rows = this.opts.db.prepare('SELECT * FROM webhook_endpoints WHERE user_id=? ORDER BY created_at DESC').all(userId) as unknown as WebhookEndpoint[];
    return rows.map((row) => ({...row, secret_encrypted: '', secret_hint: 'whsec_…'}));
  }

  update(userId: string, id: string, patch: {url?: string; events?: string[]; active?: boolean; description?: string}): WebhookEndpoint {
    const row = this.opts.db.prepare('SELECT * FROM webhook_endpoints WHERE id=? AND user_id=?').get(id, userId) as unknown as WebhookEndpoint | undefined;
    if (!row) throw new ProviderError(404, 'Webhook endpoint not found', {code: 'not_found'});
    if (patch.url) {
      const parsed = new URL(patch.url);
      if (!['https:', 'http:'].includes(parsed.protocol)) throw new ProviderError(400, 'Webhook URLs must be http(s)', {code: 'validation'});
      const dev = this.opts.env.NODE_ENV !== 'production';
      if (parsed.protocol === 'http:' && !dev && !isPrivateAddress(parsed.hostname)) throw new ProviderError(400, 'Webhook URLs must use https in production', {code: 'validation'});
      if (isPrivateAddress(parsed.hostname) && !dev) throw new ProviderError(400, 'Webhook URLs may not point at private addresses', {code: 'validation'});
    }
    this.opts.db
      .prepare('UPDATE webhook_endpoints SET url=?,events=?,active=?,description=?,updated_at=?,disabled_reason=NULL WHERE id=? AND user_id=?')
      .run(
        patch.url ?? row.url,
        JSON.stringify(patch.events ?? JSON.parse(row.events)),
        patch.active === undefined ? row.active : patch.active ? 1 : 0,
        patch.description ?? row.description,
        this.now(),
        id,
        userId,
      );
    return this.opts.db.prepare('SELECT * FROM webhook_endpoints WHERE id=?').get(id) as unknown as WebhookEndpoint;
  }

  remove(userId: string, id: string): boolean {
    return Boolean(this.opts.db.prepare('DELETE FROM webhook_endpoints WHERE id=? AND user_id=?').run(id, userId).changes);
  }

  private endpointMatches(endpoint: WebhookEndpoint, type: string): boolean {
    const subscribed = JSON.parse(endpoint.events) as string[];
    if (subscribed.includes('*')) return true;
    return subscribed.some((pattern) => (pattern.endsWith('.*') ? type.startsWith(pattern.slice(0, -1)) : pattern === type));
  }

  /** EventBus sink: one delivery row per matching endpoint. */
  private fanout(event: DomainEvent) {
    const endpoints = this.opts.db.prepare('SELECT * FROM webhook_endpoints WHERE user_id=? AND active=1').all(event.userId) as unknown as WebhookEndpoint[];
    for (const endpoint of endpoints) {
      if (!this.endpointMatches(endpoint, event.type)) continue;
      const payload = JSON.stringify({id: event.id, type: event.type, created_at: Math.floor(event.at / 1000), data: event.data});
      this.opts.db
        .prepare('INSERT INTO webhook_deliveries(id,endpoint_id,user_id,event,payload,status,attempts,next_attempt_at,created_at) VALUES(?,?,?,?,?,\'queued\',0,?,?)')
        .run(randomUUID(), endpoint.id, event.userId, event.type, payload, this.now(), this.now());
    }
  }

  deliveries(userId: string, endpointId?: string, limit = 50): WebhookDelivery[] {
    if (endpointId) {
      return this.opts.db
        .prepare('SELECT * FROM webhook_deliveries WHERE user_id=? AND endpoint_id=? ORDER BY created_at DESC LIMIT ?')
        .all(userId, endpointId, Math.min(limit, 200)) as unknown as WebhookDelivery[];
    }
    return this.opts.db.prepare('SELECT * FROM webhook_deliveries WHERE user_id=? ORDER BY created_at DESC LIMIT ?').all(userId, Math.min(limit, 200)) as unknown as WebhookDelivery[];
  }

  /** Queues a synthetic event so an operator can verify their receiver end to end. */
  test(userId: string, endpointId: string): WebhookDelivery[] {
    const endpoint = this.opts.db.prepare('SELECT * FROM webhook_endpoints WHERE id=? AND user_id=?').get(endpointId, userId) as unknown as WebhookEndpoint | undefined;
    if (!endpoint) throw new ProviderError(404, 'Webhook endpoint not found', {code: 'not_found'});
    const payload = JSON.stringify({id: randomUUID(), type: 'webhook.test', created_at: Math.floor(this.now() / 1000), data: {message: 'SocialHub webhook test delivery'}});
    const id = randomUUID();
    this.opts.db
      .prepare("INSERT INTO webhook_deliveries(id,endpoint_id,user_id,event,payload,status,attempts,next_attempt_at,created_at) VALUES(?,?,?,?,?,'queued',0,?,?)")
      .run(id, endpointId, userId, 'webhook.test', payload, this.now(), this.now());
    return this.opts.db.prepare('SELECT * FROM webhook_deliveries WHERE id=?').all(id) as unknown as WebhookDelivery[];
  }

  async deliverPending(limit = 20): Promise<{attempted: number; delivered: number; failed: number}> {
    const now = this.now();
    const due = this.opts.db
      .prepare("SELECT * FROM webhook_deliveries WHERE status IN ('queued','delivering') AND next_attempt_at<=? ORDER BY next_attempt_at ASC LIMIT ?")
      .all(now, Math.min(limit, 100)) as unknown as WebhookDelivery[];
    let delivered = 0;
    let failed = 0;
    for (const delivery of due) {
      const endpoint = this.opts.db.prepare('SELECT * FROM webhook_endpoints WHERE id=?').get(delivery.endpoint_id) as unknown as WebhookEndpoint | undefined;
      if (!endpoint || !endpoint.active) {
        this.opts.db.prepare("UPDATE webhook_deliveries SET status='dead',last_error='endpoint disabled' WHERE id=?").run(delivery.id);
        failed++;
        continue;
      }
      const attempts = delivery.attempts + 1;
      this.opts.db.prepare("UPDATE webhook_deliveries SET status='delivering',attempts=? WHERE id=?").run(attempts, delivery.id);
      const timestamp = Math.floor(now / 1000);
      const signature = signWebhook(this.secret(endpoint), timestamp, delivery.payload);
      const headers = {
        'content-type': 'application/json',
        'user-agent': 'SocialHub-Webhooks/5.0',
        'x-socialhub-event': delivery.event,
        'x-socialhub-delivery': delivery.id,
        'x-socialhub-signature': signature,
      };
      let status = 0;
      let error: string | null = null;
      let retryAfter: number | undefined;
      try {
        const production = this.opts.env.NODE_ENV === 'production';
        if (production) {
          // Resolve, refuse private answers, then pin the socket to the checked address.
          const resolved = await resolvePublicHost(new URL(endpoint.url).hostname, this.opts.lookup);
          const res = await httpsPostPinned(endpoint.url, {address: resolved.address, family: resolved.family, headers, body: delivery.payload, timeoutMs: this.opts.timeoutMs ?? 10_000});
          status = res.status;
          if (status < 200 || status >= 300) {
            error = `HTTP ${status} ${res.text.slice(0, 200)}`.trim();
            const header = res.headers['retry-after'];
            const seconds = Number(Array.isArray(header) ? header[0] : header);
            if (Number.isFinite(seconds)) retryAfter = seconds * 1000;
          }
        } else {
          const res = await this.fetchImpl(endpoint.url, {method: 'POST', headers, body: delivery.payload, redirect: 'error', signal: AbortSignal.timeout(this.opts.timeoutMs ?? 10_000)});
          status = res.status;
          if (!res.ok) {
            const text = await res.text().catch(() => '');
            error = `HTTP ${res.status} ${text.slice(0, 200)}`.trim();
            const header = res.headers.get('retry-after');
            if (header) {
              const seconds = Number(header);
              retryAfter = Number.isFinite(seconds) ? seconds * 1000 : undefined;
            }
          }
        }
      } catch (err) {
        error = err instanceof Error ? err.message.slice(0, 200) : 'delivery failed';
        if (err instanceof ProviderError) status = 400; // blocked by the SSRF guard: not retryable
      }

      if (status >= 200 && status < 300) {
        this.opts.db.prepare("UPDATE webhook_deliveries SET status='delivered',response_status=?,last_error=NULL,delivered_at=? WHERE id=?").run(status, this.now(), delivery.id);
        delivered++;
        continue;
      }
      if (status === 410) {
        this.opts.db.prepare("UPDATE webhook_endpoints SET active=0,disabled_reason='receiver returned 410 Gone',updated_at=? WHERE id=?").run(this.now(), endpoint.id);
      }
      const max = this.opts.maxAttempts ?? 5;
      const permanent = status >= 400 && status < 500 && status !== 408 && status !== 429;
      if (attempts >= max || permanent || status === 410) {
        this.opts.db.prepare("UPDATE webhook_deliveries SET status='dead',response_status=?,last_error=? WHERE id=?").run(status, error, delivery.id);
        failed++;
        continue;
      }
      const base = this.opts.backoffBaseMs ?? 30_000;
      const wait = Math.max(retryAfter ?? 0, Math.min(base * 2 ** (attempts - 1), 3600_000));
      this.opts.db.prepare("UPDATE webhook_deliveries SET status='queued',next_attempt_at=?,response_status=?,last_error=? WHERE id=?").run(this.now() + wait, status, error, delivery.id);
      failed++;
    }
    return {attempted: due.length, delivered, failed};
  }
}
