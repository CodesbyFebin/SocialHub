import {createHmac, randomUUID, timingSafeEqual} from 'node:crypto';
import type {DatabaseSync} from 'node:sqlite';

/** Magic-byte validation so a mislabelled file can never reach a provider. */
export function validMedia(mime: string, b: Buffer) {
  if (mime === 'image/jpeg') return b[0] === 255 && b[1] === 216 && b[2] === 255;
  if (mime === 'image/png') return b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mime === 'image/webp') return b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP';
  if (mime === 'video/mp4') return b.toString('ascii', 4, 8) === 'ftyp';
  return mime === 'video/webm' && b.subarray(0, 4).equals(Buffer.from([26, 69, 223, 163]));
}

export const ALLOWED_MEDIA = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'] as const;

export interface MediaRecord {
  id: string;
  user_id: string;
  mime: string;
  bytes: Buffer;
  created_at: number;
}

export class MediaService {
  private readonly db: DatabaseSync;
  private readonly secret: Buffer;
  private readonly origin: string;
  private readonly ttlMs: number;
  constructor(db: DatabaseSync, secret: Buffer, origin: string, ttlMs = 15 * 60_000) {
    this.db = db;
    this.secret = secret;
    this.origin = origin;
    this.ttlMs = ttlMs;
  }

  load(userId: string, id: string): MediaRecord | undefined {
    const row = this.db.prepare('SELECT * FROM media WHERE id=? AND user_id=?').get(id, userId) as unknown as MediaRecord | undefined;
    if (!row) return undefined;
    return {...row, bytes: Buffer.from(row.bytes as unknown as Uint8Array)};
  }

  save(userId: string, mime: string, bytes: Buffer): {id: string; size: number} {
    const used = Number((this.db.prepare('SELECT coalesce(sum(length(bytes)),0) AS size FROM media WHERE user_id=?').get(userId) as {size: number}).size);
    if (used + bytes.length > 64 * 1024 * 1024) {
      throw Object.assign(new Error('Workspace media quota exceeded'), {statusCode: 413});
    }
    const id = 'media-' + randomUUID();
    this.db.prepare('INSERT INTO media VALUES(?,?,?,?,?)').run(id, userId, mime, bytes, Date.now());
    return {id, size: bytes.length};
  }

  private sign(payload: string): string {
    return createHmac('sha256', this.secret).update(payload).digest('base64url');
  }

  /**
   * Signed, expiring, unauthenticated URL. Instagram, Pinterest and TikTok pull
   * media by URL, so they need a fetchable link that still expires.
   */
  publicUrl(userId: string, mediaId: string): string {
    const payload = Buffer.from(JSON.stringify({u: userId, m: mediaId, e: Date.now() + this.ttlMs})).toString('base64url');
    return `${this.origin}/api/v1/media/public/${payload}.${this.sign(payload)}`;
  }

  verify(token: string): {userId: string; mediaId: string} | null {
    const [payload, signature] = token.split('.');
    if (!payload || !signature) return null;
    const expected = Buffer.from(this.sign(payload), 'utf8');
    const given = Buffer.from(signature, 'utf8');
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
    try {
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {u: string; m: string; e: number};
      if (!parsed.u || !parsed.m || !parsed.e || parsed.e < Date.now()) return null;
      return {userId: parsed.u, mediaId: parsed.m};
    } catch {
      return null;
    }
  }
}
