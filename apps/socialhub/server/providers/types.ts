import type {Platform} from '../../shared/schema.ts';

export type Token = {access: string; refresh?: string; expiresAt?: number; scope?: string; tokenType?: string};
export type Identity = {id: string; label: string; meta?: Record<string, string>};

export interface ProviderContext {
  env: NodeJS.ProcessEnv;
  fetch: typeof fetch;
  /** Resolves a default base URL, allowing contract tests to redirect to a mock server. */
  base(defaultBase: string): string;
  now(): number;
}

export type PublishTarget = Record<string, string>;

export interface MediaRef {
  id: string;
  mime: string;
  bytes: Buffer;
  /** Publicly fetchable URL, required by providers that pull media by URL (Instagram, Pinterest, TikTok). */
  publicUrl?: string;
}

export interface PublishInput {
  caption: string;
  title?: string;
  link?: string;
  media?: MediaRef;
  target: PublishTarget;
}

export interface PublishResult {
  providerPostId: string;
  url?: string;
  receipt?: Record<string, unknown>;
}

export type AuthKind = 'oauth2' | 'token' | 'bot';

export interface AuthSpec {
  kind: AuthKind;
  authorizeUrl?: string;
  tokenUrl?: string;
  scopes?: string[];
  pkce?: boolean;
  clientAuth?: 'basic' | 'body';
  extraAuthParams?: Record<string, string>;
  /** Where the operator creates credentials, shown in the UI. */
  docsUrl?: string;
  /** Short instruction for pasting a token when OAuth is not configured. */
  tokenHint?: string;
  supportsRefresh?: boolean;
}

export interface ProviderLimits {
  maxChars: number;
  media: Array<'image' | 'video' | 'none'>;
  requiresPublicMediaUrl?: boolean;
  requiresTarget?: string[];
}

export interface ProviderAdapter {
  platform: Platform;
  auth: AuthSpec;
  limits: ProviderLimits;
  /** Credentials needed before this adapter can talk to the provider at all. */
  requiredEnv: string[];
  configured(env: NodeJS.ProcessEnv): boolean;
  missing(env: NodeJS.ProcessEnv): string[];
  identity(token: Token, ctx: ProviderContext): Promise<Identity>;
  publish(token: Token, input: PublishInput, ctx: ProviderContext): Promise<PublishResult>;
  refresh?(token: Token, ctx: ProviderContext): Promise<Token>;
  /** Returns a human readable problem when a target is incomplete. */
  validateTarget?(target: PublishTarget): string | null;
}

export const envValue = (env: NodeJS.ProcessEnv, key: string): string | undefined => {
  const raw = env[key];
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return trimmed ? trimmed : undefined;
};

export const hasEnv = (env: NodeJS.ProcessEnv, keys: string[]) => keys.every((k) => Boolean(envValue(env, k)));

export const missingEnv = (env: NodeJS.ProcessEnv, keys: string[]) => keys.filter((k) => !envValue(env, k));

export const requireTarget = (target: PublishTarget, keys: string[]): string | null => {
  for (const key of keys) {
    const value = target[key];
    if (!value || !value.trim()) return `Target field "${key}" is required`;
  }
  return null;
};
