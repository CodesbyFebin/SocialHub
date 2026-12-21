/** Response shapes returned by the SocialHub v1 API. */

export type Platform =
  | 'Instagram'
  | 'YouTube'
  | 'Facebook'
  | 'Twitter'
  | 'Telegram'
  | 'TikTok'
  | 'LinkedIn'
  | 'Pinterest'
  | 'Threads'
  | 'Reddit'
  | 'WhatsApp'
  | 'Discord';

export type PostStatus = 'draft' | 'queued' | 'publishing' | 'published' | 'partial' | 'failed' | 'cancelled';
export type DeliveryStatus = 'pending' | 'queued' | 'publishing' | 'published' | 'failed' | 'blocked' | 'cancelled' | 'unknown';

export type Scope =
  | 'posts:read'
  | 'posts:write'
  | 'publish'
  | 'connections:read'
  | 'connections:write'
  | 'media:write'
  | 'webhooks:manage'
  | 'keys:manage'
  | 'analytics:read';

export interface Delivery {
  id: string;
  platform: Platform;
  status: DeliveryStatus;
  target: Record<string, string>;
  attempts: number;
  max_attempts: number;
  scheduled_at: number | null;
  next_attempt_at: number | null;
  provider_post_id: string | null;
  url: string | null;
  receipt: Record<string, unknown> | null;
  last_error: string | null;
  last_error_code: string | null;
  published_at: number | null;
  updated_at: number;
}

export interface Post {
  id: string;
  status: PostStatus;
  caption: string;
  title: string | null;
  link: string | null;
  media_id: string | null;
  media_mime: string | null;
  scheduled_at: number | null;
  approved_at: number | null;
  published_at: number | null;
  created_at: number;
  updated_at: number;
  targets: Delivery[];
}

export interface NewPost {
  caption?: string;
  title?: string;
  link?: string;
  mediaId?: string;
  platforms: Platform[];
  targets?: Partial<Record<Platform, Record<string, string>>>;
  scheduledAt?: number;
  publishNow?: boolean;
}

export interface ProviderInfo {
  platform: Platform;
  authKind: 'oauth2' | 'token' | 'bot';
  configured: boolean;
  missing: string[];
  scopes: string[];
  docsUrl?: string;
  tokenHint?: string;
  supportsOAuth: boolean;
  supportsRefresh: boolean;
  limits: {maxChars: number; media: string[]; requiresPublicMediaUrl?: boolean; requiresTarget?: string[]};
  connection: {id: string; label: string; paused: boolean; checked_at: number} | null;
}

export interface Connection {
  platform: Platform;
  external_id: string;
  label: string;
  paused: boolean;
  checked_at: number;
}

export interface MediaUpload {
  id: string;
  mime: string;
  size: number;
  url: string;
}

export interface WebhookEndpoint {
  id: string;
  url: string;
  events: string[];
  active: boolean;
  created_at: number;
  description?: string;
}

export interface WebhookDelivery {
  id: string;
  endpoint_id: string;
  event: string;
  status: 'queued' | 'delivering' | 'delivered' | 'failed' | 'dead';
  attempts: number;
  response_status: number | null;
  last_error: string | null;
  created_at: number;
  delivered_at: number | null;
}

export interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  scopes: Scope[];
  created_at: number;
  last_used_at: number | null;
  expires_at: number | null;
  revoked_at: number | null;
}

export interface AnalyticsOverview {
  posts: Record<string, number>;
  deliveries: {
    byPlatform: Record<string, Record<string, number>>;
    attempts: number;
    succeeded: number;
    successRate: number | null;
    latencyMs: {p50: number | null; p95: number | null; samples: number};
  };
  scheduled: number;
  next_delivery_at: number | null;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}
