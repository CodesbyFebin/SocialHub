import {ProviderError} from '../errors.ts';
import type {ProviderContext} from './types.ts';

export interface HttpOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: BodyInit | null;
  timeoutMs?: number;
  /** Label used in error messages, e.g. "X API". */
  provider?: string;
}

export interface HttpResult {
  status: number;
  headers: Headers;
  json: any;
  text: string;
  buffer: Uint8Array;
}

const DEFAULT_TIMEOUT = 15000;

function retryAfterMs(headers: Headers): number | undefined {
  const raw = headers.get('retry-after');
  if (!raw) return undefined;
  const seconds = Number(raw);
  if (Number.isFinite(seconds)) return Math.max(0, Math.min(seconds * 1000, 15 * 60_000));
  const date = Date.parse(raw);
  if (Number.isFinite(date)) return Math.max(0, Math.min(date - Date.now(), 15 * 60_000));
  return undefined;
}

/** Pulls the provider's own message so operators see the real reason, not "request failed". */
function describeBody(json: any, text: string): string {
  const candidates = [
    json?.detail,
    json?.title,
    json?.error?.message,
    typeof json?.error === 'string' ? json.error : undefined,
    json?.errors?.[0]?.message,
    json?.error_description,
    json?.message,
  ];
  for (const c of candidates) if (typeof c === 'string' && c.trim()) return c.trim().slice(0, 300);
  return text.trim().slice(0, 300);
}

/**
 * One HTTP call to a provider. Never throws on a non-2xx status by itself: callers
 * decide, so a 429 on one endpoint does not blank a whole batch.
 */
export async function httpRequest(ctx: ProviderContext, url: string, options: HttpOptions = {}): Promise<HttpResult> {
  const method = (options.method ?? 'GET').toUpperCase();
  const label = options.provider ?? 'Provider';
  let response: Response;
  try {
    response = await ctx.fetch(url, {
      method,
      headers: options.headers,
      body: options.body ?? undefined,
      redirect: 'error',
      signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT),
    });
  } catch (error: any) {
    const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
    throw new ProviderError(504, timedOut ? `${label} timed out` : `${label} is unreachable`, {
      code: timedOut ? 'ambiguous' : 'network',
      retryable: !timedOut && method === 'GET',
      ambiguous: method !== 'GET',
    });
  }
  const buffer = new Uint8Array(await response.arrayBuffer());
  const text = Buffer.from(buffer).toString('utf8');
  let json: any = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }
  return {status: response.status, headers: response.headers, json, text, buffer};
}

/** Same call, but a non-2xx status raises a typed ProviderError. */
export async function httpJson(ctx: ProviderContext, url: string, options: HttpOptions = {}): Promise<any> {
  const label = options.provider ?? 'Provider';
  const res = await httpRequest(ctx, url, options);
  if (res.status >= 200 && res.status < 300) {
    if (res.json === null && res.text) return {raw: res.text};
    return res.json;
  }
  const message = describeBody(res.json, res.text) || `${label} rejected the request (${res.status})`;
  throw new ProviderError(res.status, message, {
    retryAfterMs: retryAfterMs(res.headers),
    detail: res.json ?? res.text.slice(0, 500),
  });
}

export const bearer = (access: string, extra: Record<string, string> = {}): Record<string, string> => ({
  Authorization: `Bearer ${access}`,
  ...extra,
});

export const form = (fields: Record<string, string>): URLSearchParams => new URLSearchParams(fields);

export function requireJsonField<T>(value: T | undefined | null, message: string): T {
  if (value === undefined || value === null || value === '') throw new ProviderError(502, message, {code: 'upstream'});
  return value as T;
}

/** Normalises a provider identifier and display label, rejecting empty values. */
export function normaliseIdentity(id: unknown, label: unknown): {id: string; label: string} {
  if (typeof id !== 'string' && typeof id !== 'number') throw new ProviderError(502, 'Provider returned no account id', {code: 'upstream'});
  if (typeof label !== 'string' || !label.trim()) throw new ProviderError(502, 'Provider returned no account name', {code: 'upstream'});
  return {id: String(id).slice(0, 160), label: label.trim().slice(0, 160)};
}
