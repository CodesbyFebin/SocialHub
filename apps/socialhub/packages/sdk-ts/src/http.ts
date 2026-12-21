import {NetworkError, toError, type SocialHubError} from './errors.ts';

export interface TransportOptions {
  baseUrl: string;
  apiKey?: string;
  fetch?: typeof fetch;
  /** Total attempts for retryable failures (429/5xx/network). Default 3. */
  maxAttempts?: number;
  timeoutMs?: number;
  /** Base delay for exponential backoff, in ms. Default 400. */
  backoffMs?: number;
  defaultHeaders?: Record<string, string>;
  userAgent?: string;
}

export interface RequestOptions {
  method?: string;
  path: string;
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  idempotencyKey?: string;
  /** Raw body (used for media uploads); overrides `body`. */
  raw?: {bytes: Uint8Array; contentType: string};
  signal?: AbortSignal;
  maxAttempts?: number;
}

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function retryAfterMs(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(header);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : undefined;
}

/**
 * HTTP transport for the SDK.
 * Retries only what is safe to retry: idempotent verbs, or any request that
 * carries an Idempotency-Key. Jitter keeps concurrent clients from syncing up.
 */
export class Transport {
  private readonly opts: Required<Pick<TransportOptions, 'baseUrl' | 'maxAttempts' | 'timeoutMs' | 'backoffMs'>> & TransportOptions;

  constructor(options: TransportOptions) {
    if (!options.baseUrl) throw new Error('SocialHub: baseUrl is required');
    this.opts = {
      ...options,
      baseUrl: options.baseUrl.replace(/\/$/, ''),
      maxAttempts: options.maxAttempts ?? 3,
      timeoutMs: options.timeoutMs ?? 30_000,
      backoffMs: options.backoffMs ?? 400,
    };
  }

  private url(path: string, query?: RequestOptions['query']) {
    const base = this.opts.baseUrl.endsWith('/api/v1') ? this.opts.baseUrl : this.opts.baseUrl + '/api/v1';
    const url = new URL(base + (path.startsWith('/') ? path : '/' + path));
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
    }
    return url.toString();
  }

  async request<T>(options: RequestOptions): Promise<T> {
    const method = (options.method ?? 'GET').toUpperCase();
    const fetchImpl = this.opts.fetch ?? fetch;
    // 429 means the provider rejected the call before doing work, so it is always
    // safe to retry. 5xx and network errors are only retried for idempotent verbs
    // or when the caller supplied an Idempotency-Key.
    const safeToRetry = method === 'GET' || method === 'HEAD' || Boolean(options.idempotencyKey);
    const attempts = options.maxAttempts ?? this.opts.maxAttempts;
    const url = this.url(options.path, options.query);

    let lastError: SocialHubError | undefined;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      const headers: Record<string, string> = {
        accept: 'application/json',
        'user-agent': this.opts.userAgent ?? 'socialhub-sdk-ts/5.0.0',
        ...(this.opts.defaultHeaders ?? {}),
      };
      if (this.opts.apiKey) headers.authorization = `Bearer ${this.opts.apiKey}`;
      if (options.idempotencyKey) headers['idempotency-key'] = options.idempotencyKey;

      let body: BodyInit | undefined;
      if (options.raw) {
        headers['content-type'] = options.raw.contentType;
        body = options.raw.bytes as unknown as BodyInit;
      } else if (options.body !== undefined) {
        headers['content-type'] = 'application/json';
        body = JSON.stringify(options.body);
      }

      const timeout = AbortSignal.timeout(this.opts.timeoutMs);
      const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;

      let response: Response;
      try {
        response = await fetchImpl(url, {method, headers, body, signal});
      } catch (error: any) {
        lastError = new NetworkError(error?.message ?? 'Network request failed');
        if (attempt < attempts) {
          await sleep(this.backoff(attempt));
          continue;
        }
        throw lastError;
      }

      const text = await response.text();
      let payload: any = null;
      if (text) {
        try {
          payload = JSON.parse(text);
        } catch {
          payload = {raw: text};
        }
      }

      if (response.ok) return payload as T;

      const error = toError(response.status, payload, response.headers.get('x-request-id') ?? undefined);
      const mayRetry = response.status === 429 || safeToRetry;
      if (RETRYABLE_STATUS.has(response.status) && mayRetry && attempt < attempts) {
        const wait = retryAfterMs(response.headers.get('retry-after')) ?? this.backoff(attempt);
        lastError = error;
        await sleep(wait);
        continue;
      }
      throw error;
    }
    throw lastError ?? new NetworkError('Request failed');
  }

  private backoff(attempt: number) {
    const base = this.opts.backoffMs * 2 ** (attempt - 1);
    return Math.min(base + Math.random() * base * 0.25, 10_000);
  }
}
