import {platforms, type Platform} from '../../shared/schema.ts';
import type {ProviderAdapter, ProviderContext} from './types.ts';
import {xAdapter} from './x.ts';
import {linkedinAdapter} from './linkedin.ts';
import {facebookAdapter, instagramAdapter, threadsAdapter, whatsappAdapter} from './meta.ts';
import {youtubeAdapter} from './google.ts';
import {telegramAdapter} from './telegram.ts';
import {tiktokAdapter, pinterestAdapter, redditAdapter, discordAdapter} from './misc.ts';

export const adapters: Record<Platform, ProviderAdapter> = {
  Instagram: instagramAdapter,
  YouTube: youtubeAdapter,
  Facebook: facebookAdapter,
  Twitter: xAdapter,
  Telegram: telegramAdapter,
  TikTok: tiktokAdapter,
  LinkedIn: linkedinAdapter,
  Pinterest: pinterestAdapter,
  Threads: threadsAdapter,
  Reddit: redditAdapter,
  WhatsApp: whatsappAdapter,
  Discord: discordAdapter,
};

export function adapterFor(platform: Platform): ProviderAdapter {
  const adapter = adapters[platform];
  if (!adapter) throw new Error('No adapter registered for ' + platform);
  return adapter;
}

export interface ContextOptions {
  env: NodeJS.ProcessEnv;
  fetch?: typeof fetch;
  /** Origin overrides used by contract tests to point adapters at a mock provider. */
  endpoints?: Record<string, string>;
  now?: () => number;
}

export function providerContext(opts: ContextOptions): ProviderContext {
  const endpoints = opts.endpoints ?? {};
  return {
    env: opts.env,
    fetch: opts.fetch ?? fetch,
    base: (defaultBase: string) => endpoints[defaultBase] ?? defaultBase,
    now: opts.now ?? (() => Date.now()),
  };
}

export interface CatalogEntry {
  platform: Platform;
  authKind: string;
  configured: boolean;
  missing: string[];
  scopes: string[];
  docsUrl?: string;
  tokenHint?: string;
  supportsOAuth: boolean;
  supportsRefresh: boolean;
  limits: ProviderAdapter['limits'];
}

/** Everything the UI and the SDK need to render a connection card without guessing. */
export function providerCatalog(env: NodeJS.ProcessEnv): CatalogEntry[] {
  return platforms.map((platform) => {
    const adapter = adapters[platform];
    return {
      platform,
      authKind: adapter.auth.kind,
      configured: adapter.configured(env),
      missing: adapter.missing(env),
      scopes: adapter.auth.scopes ?? [],
      docsUrl: adapter.auth.docsUrl,
      tokenHint: adapter.auth.tokenHint,
      supportsOAuth: Boolean(adapter.auth.authorizeUrl && adapter.auth.tokenUrl),
      supportsRefresh: Boolean(adapter.refresh),
      limits: adapter.limits,
    };
  });
}

export {providerContext as createProviderContext};
export type {ProviderAdapter, ProviderContext};
