/**
 * Webhook verification for receivers written with this SDK.
 * Uses WebCrypto so the same code runs in Node 18+, Deno, Bun, workers and browsers.
 */

const encoder = new TextEncoder();

function hexToBytes(hex: string): Uint8Array | null {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) return null;
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export interface VerifyWebhookOptions {
  /** The raw request body exactly as received (do not re-serialise JSON). */
  payload: string;
  /** The `X-SocialHub-Signature` header value: `t=<unix>,v1=<hex>`. */
  signature: string | null | undefined;
  secret: string;
  /** Reject signatures older than this many seconds. Default 300. */
  toleranceSeconds?: number;
  /** Override the current time (ms) — useful in tests. */
  now?: number;
}

/** Returns true only when the signature matches and the timestamp is fresh. */
export async function verifyWebhook(options: VerifyWebhookOptions): Promise<boolean> {
  const {payload, signature, secret} = options;
  if (!signature) return false;
  const parts = Object.fromEntries(
    signature
      .split(',')
      .map((chunk) => chunk.trim().split('='))
      .filter((pair) => pair.length === 2),
  ) as Record<string, string>;
  if (!parts.t || !parts.v1) return false;
  const timestamp = Number(parts.t);
  if (!Number.isFinite(timestamp)) return false;
  const now = options.now ?? Date.now();
  const tolerance = (options.toleranceSeconds ?? 300) * 1000;
  if (Math.abs(now - timestamp * 1000) > tolerance) return false;

  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(`${parts.t}.${payload}`)));
  const provided = hexToBytes(parts.v1);
  if (!provided) return false;
  return timingSafeEqual(mac, provided);
}

/** Parses a delivery body into the typed event envelope. */
export function parseWebhookEvent<T = Record<string, unknown>>(payload: string): {id: string; type: string; created_at: number; data: T} {
  const parsed = JSON.parse(payload);
  if (typeof parsed?.type !== 'string') throw new Error('Not a SocialHub webhook payload');
  return parsed;
}

export interface ReplayGuardOptions {
  /** How long a delivery id is remembered. Must be >= the signature tolerance. Default 300s. */
  toleranceSeconds?: number;
  /** Upper bound on remembered ids. Default 10,000. */
  maxEntries?: number;
  now?: () => number;
}

export interface ReplayGuard {
  /** True the first time a delivery is seen inside the window; false on any replay. */
  check(input: {deliveryId: string | null | undefined; timestamp: number}): boolean;
  readonly size: number;
}

/**
 * Replay protection for receivers.
 *
 * The signature already proves the request is authentic and fresh; this adds
 * single-use semantics: the same `X-SocialHub-Delivery` id (or payload id) is
 * accepted once. Keep the guard for at least the signature tolerance.
 */
export function createReplayGuard(options: ReplayGuardOptions = {}): ReplayGuard {
  const toleranceMs = (options.toleranceSeconds ?? 300) * 1000;
  const max = options.maxEntries ?? 10_000;
  const now = options.now ?? Date.now;
  const seen = new Map<string, number>();

  const prune = () => {
    const cutoff = now() - toleranceMs;
    for (const [id, at] of seen) {
      if (at < cutoff) seen.delete(id);
      else break; // Map preserves insertion order: everything after is newer
    }
  };

  return {
    check({deliveryId, timestamp}) {
      if (!deliveryId) return false;
      prune();
      if (seen.has(deliveryId)) return false;
      while (seen.size >= max) {
        const oldest = seen.keys().next().value as string | undefined;
        if (oldest === undefined) break;
        seen.delete(oldest);
      }
      seen.set(deliveryId, timestamp * 1000);
      return true;
    },
    get size() {
      return seen.size;
    },
  };
}
