import {ProviderError} from './errors.ts';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

export interface Mailer {
  /** 'console' (dev/test: recorded, not sent), 'webhook' (POST JSON), 'none' (cannot send). */
  readonly transport: 'console' | 'webhook' | 'none';
  /** Messages recorded by the console transport — used by tests, never in production. */
  readonly outbox: MailMessage[];
  send(message: MailMessage): Promise<void>;
}

/**
 * Pluggable mail delivery.
 *  - MAIL_WEBHOOK_URL set  → POST {to, subject, text} as JSON to that URL
 *  - NODE_ENV=production   → transport 'none'; callers answer 503 instead of pretending to send
 *  - otherwise             → 'console': recorded in memory and logged, nothing leaves the box
 */
export function createMailer(env: NodeJS.ProcessEnv, fetcher: typeof fetch = fetch): Mailer {
  const webhook = env.MAIL_WEBHOOK_URL?.trim();
  const outbox: MailMessage[] = [];

  if (webhook) {
    return {
      transport: 'webhook',
      outbox,
      async send(message) {
        let response: Response;
        try {
          response = await fetcher(webhook, {
            method: 'POST',
            headers: {'content-type': 'application/json', 'user-agent': 'SocialHub-Mail/6.0'},
            body: JSON.stringify(message),
            redirect: 'error',
            signal: AbortSignal.timeout(10_000),
          });
        } catch {
          throw new ProviderError(502, 'Mail transport is unreachable', {code: 'network'});
        }
        if (!response.ok) throw new ProviderError(502, `Mail transport rejected the message (${response.status})`, {code: 'upstream'});
      },
    };
  }

  if (env.NODE_ENV === 'production') {
    return {
      transport: 'none',
      outbox,
      async send() {
        throw new ProviderError(503, 'Email delivery is not configured: set MAIL_WEBHOOK_URL', {code: 'not_configured'});
      },
    };
  }

  return {
    transport: 'console',
    outbox,
    async send(message) {
      outbox.push(message);
      if (outbox.length > 50) outbox.shift();
      console.log(`[mail:console] to=${message.to} subject=${JSON.stringify(message.subject)}`);
    },
  };
}
