import {ProviderError} from '../errors.ts';
import {httpJson, httpRequest, normaliseIdentity, requireJsonField} from './http.ts';
import {type ProviderAdapter, type ProviderContext, type PublishInput, type PublishResult, type Token, type Identity} from './types.ts';
import {extensionFor} from './x.ts';

const API = 'https://api.telegram.org';

/**
 * Telegram Bot API. The only platform that publishes with nothing but a bot token,
 * so it is also the reference implementation the queue tests drive end to end.
 */
export const telegramAdapter: ProviderAdapter = {
  platform: 'Telegram',
  auth: {
    kind: 'bot',
    docsUrl: 'https://core.telegram.org/bots#how-do-i-create-a-bot',
    tokenHint: 'Paste a bot token from @BotFather.',
  },
  limits: {maxChars: 4096, media: ['image', 'video'], requiresTarget: ['chatId']},
  requiredEnv: [],
  configured: () => true,
  missing: () => [],
  validateTarget: (target) => (target.chatId && /^(-?\d{1,24}|@[A-Za-z0-9_]{5,32})$/.test(target.chatId) ? null : 'Telegram needs a numeric chat id or @channel'),

  async identity(token: Token, ctx: ProviderContext): Promise<Identity> {
    if (!/^\d+:[A-Za-z0-9_-]{20,200}$/.test(token.access)) throw new ProviderError(400, 'Enter a valid bot token', {code: 'validation'});
    const res = await httpJson(ctx, `${ctx.base(API)}/bot${token.access}/getMe`, {method: 'POST', provider: 'Telegram Bot API'});
    const bot = res?.result;
    return normaliseIdentity(bot?.id, bot?.username ? '@' + bot.username : bot?.first_name);
  },

  async publish(token: Token, input: PublishInput, ctx: ProviderContext): Promise<PublishResult> {
    const chatId = requireJsonField(input.target.chatId, 'Telegram needs a chat id');
    const host = `${ctx.base(API)}/bot${token.access}`;
    let res: any;
    if (input.media) {
      const form = new FormData();
      form.set('chat_id', chatId);
      form.set('caption', input.caption.slice(0, 1024));
      const method = input.media.mime.startsWith('video/') ? 'sendVideo' : 'sendPhoto';
      form.set(method === 'sendVideo' ? 'video' : 'photo', new Blob([new Uint8Array(input.media.bytes)], {type: input.media.mime}), 'upload' + extensionFor(input.media.mime));
      res = await httpJson(ctx, `${host}/${method}`, {method: 'POST', body: form, provider: 'Telegram Bot API', timeoutMs: 120000});
    } else {
      res = await httpJson(ctx, `${host}/sendMessage`, {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({chat_id: chatId, text: input.caption}),
        provider: 'Telegram Bot API',
      });
    }
    const message = res?.result;
    if (!Number.isInteger(message?.message_id)) throw new ProviderError(502, 'Telegram returned no message acknowledgement', {code: 'upstream'});
    return {
      providerPostId: String(message.message_id),
      url: message.chat?.username ? `https://t.me/${message.chat.username}/${message.message_id}` : undefined,
      receipt: {chatId: String(message.chat?.id ?? chatId)},
    };
  },
};

export {httpRequest};
