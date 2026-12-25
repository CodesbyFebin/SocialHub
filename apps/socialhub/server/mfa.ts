import {createHash, createHmac, randomBytes, timingSafeEqual} from 'node:crypto';

/**
 * RFC 6238 TOTP over RFC 4226 HOTP — no dependencies.
 * 6 digits, 30 s step, HMAC-SHA1 (what every authenticator app expects by default).
 */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(bytes: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of clean) {
    const index = ALPHABET.indexOf(char);
    if (index === -1) throw new Error('Invalid base32 character');
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function generateSecret(bytes = 20): string {
  return base32Encode(randomBytes(bytes));
}

export interface TotpOptions {
  /** Milliseconds since epoch. */
  time?: number;
  step?: number;
  digits?: number;
  /** Accepted clock drift, in steps, in either direction. */
  window?: number;
}

export function hotp(secret: string, counter: number, digits = 6): string {
  const key = base32Decode(secret);
  const buffer = Buffer.alloc(8);
  buffer.writeUInt32BE(Math.floor(counter / 2 ** 32), 0);
  buffer.writeUInt32BE(counter >>> 0, 4);
  const mac = createHmac('sha1', key).update(buffer).digest();
  const offset = mac[mac.length - 1] & 0x0f;
  const binary =
    ((mac[offset] & 0x7f) << 24) | ((mac[offset + 1] & 0xff) << 16) | ((mac[offset + 2] & 0xff) << 8) | (mac[offset + 3] & 0xff);
  return String(binary % 10 ** digits).padStart(digits, '0');
}

export function totp(secret: string, options: TotpOptions = {}): string {
  const step = (options.step ?? 30) * 1000;
  const counter = Math.floor((options.time ?? Date.now()) / step);
  return hotp(secret, counter, options.digits ?? 6);
}

/** Returns the matched time counter (for replay protection) or null. */
export function verifyTotpCounter(secret: string, code: string, options: TotpOptions = {}): number | null {
  const digits = options.digits ?? 6;
  if (!new RegExp(`^\\d{${digits}}$`).test(code)) return null;
  const step = (options.step ?? 30) * 1000;
  const counter = Math.floor((options.time ?? Date.now()) / step);
  const drift = options.window ?? 1;
  for (let delta = -drift; delta <= drift; delta++) {
    const candidate = hotp(secret, counter + delta, digits);
    if (timingSafeEqual(Buffer.from(candidate), Buffer.from(code))) return counter + delta;
  }
  return null;
}

export function verifyTotp(secret: string, code: string, options: TotpOptions = {}): boolean {
  return verifyTotpCounter(secret, code, options) !== null;
}

export function otpauthUrl(args: {issuer: string; account: string; secret: string}): string {
  const label = encodeURIComponent(args.issuer) + ':' + encodeURIComponent(args.account);
  const params = new URLSearchParams({secret: args.secret, issuer: args.issuer, algorithm: 'SHA1', digits: '6', period: '30'});
  return `otpauth://totp/${label}?${params.toString()}`;
}

/** Human-friendly one-time recovery codes: xxxx-xxxx, 8 of them by default. */
export function generateRecoveryCodes(count = 8): string[] {
  const codes = new Set<string>();
  while (codes.size < count) {
    const raw = randomBytes(5).toString('hex'); // 10 hex chars
    codes.add(raw.slice(0, 4) + '-' + raw.slice(4, 8));
  }
  return [...codes];
}

export const hashRecoveryCode = (code: string) => createHash('sha256').update(code.trim().toLowerCase()).digest('hex');
