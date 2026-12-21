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
