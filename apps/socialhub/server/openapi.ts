import {platforms} from '../shared/schema.ts';
import {SCOPES} from './apikeys.ts';
import {EVENT_TYPES} from './events.ts';

const errorResponse = {
  description: 'Error',
  content: {
    'application/json': {
      schema: {
        type: 'object',
        required: ['error'],
        properties: {
          error: {
            type: 'object',
            required: ['code', 'message'],
            properties: {
              code: {type: 'string', examples: ['unauthorized']},
              message: {type: 'string'},
              details: {},
              request_id: {type: 'string'},
            },
          },
        },
      },
    },
  },
};

const target = {
  type: 'object',
  description: 'Per-platform addressing. Required keys depend on the platform (see GET /providers).',
  additionalProperties: {type: 'string'},
  examples: [{chatId: '-1001234567890'}, {pageId: '1029384756'}, {boardId: '987654321', subreddit: 'test'}],
};

const delivery = {
  type: 'object',
  properties: {
    id: {type: 'string'},
    platform: {type: 'string', enum: [...platforms]},
    status: {type: 'string', enum: ['pending', 'queued', 'publishing', 'published', 'failed', 'blocked', 'cancelled', 'unknown']},
    target,
    attempts: {type: 'integer'},
    max_attempts: {type: 'integer'},
    scheduled_at: {type: ['integer', 'null']},
    next_attempt_at: {type: ['integer', 'null']},
    provider_post_id: {type: ['string', 'null']},
    url: {type: ['string', 'null']},
    receipt: {type: ['object', 'null'], additionalProperties: true},
    last_error: {type: ['string', 'null']},
    last_error_code: {type: ['string', 'null']},
    published_at: {type: ['integer', 'null']},
    updated_at: {type: 'integer'},
  },
};

const post = {
  type: 'object',
  properties: {
    id: {type: 'string'},
    status: {type: 'string', enum: ['draft', 'queued', 'publishing', 'published', 'partial', 'failed', 'cancelled']},
    caption: {type: 'string'},
    title: {type: ['string', 'null']},
    link: {type: ['string', 'null']},
    media_id: {type: ['string', 'null']},
    media_mime: {type: ['string', 'null']},
    scheduled_at: {type: ['integer', 'null']},
    approved_at: {type: ['integer', 'null']},
    published_at: {type: ['integer', 'null']},
    created_at: {type: 'integer'},
    updated_at: {type: 'integer'},
    targets: {type: 'array', items: delivery},
  },
};

const security = [{sessionCookie: []}, {apiKey: []}];

/**
 * OpenAPI 3.1 description of the versioned API.
 * Kept beside the routes so the SDKs and the docs page are generated from one place.
 */
export function buildOpenApi(origin: string) {
  return {
    openapi: '3.1.0',
    info: {
      title: 'SocialHub API',
      version: '5.0.0',
      summary: 'Create, schedule and publish one post to many social platforms, with signed webhooks.',
      description:
        'SocialHub is a consent-first publishing pipeline. A post is a private draft until you schedule or publish it; each platform delivery is tracked separately with retries, receipts and an audit trail.\n\n' +
        'Authenticate with a session cookie (browser) or an API key (`Authorization: Bearer shk_…`). API keys are scoped — see the `scopes` list in `POST /keys`.',
      license: {name: 'MIT'},
    },
    servers: [{url: origin + '/api/v1', description: 'This deployment'}],
    security,
    tags: [
      {name: 'posts', description: 'Drafts, scheduling and publishing'},
      {name: 'jobs', description: 'Per-platform delivery queue'},
      {name: 'connections', description: 'Platform accounts and OAuth'},
      {name: 'media', description: 'Uploads and signed public links'},
      {name: 'webhooks', description: 'Signed outbound events'},
      {name: 'keys', description: 'API keys and scopes'},
      {name: 'analytics', description: 'Delivery metrics'},
      {name: 'voice', description: 'Sarvam speech: text-to-speech and speech-to-text (Malayalam-first)'},
    ],
    components: {
      securitySchemes: {
        apiKey: {type: 'http', scheme: 'bearer', bearerFormat: 'shk_<prefix>_<secret>'},
        sessionCookie: {type: 'apiKey', in: 'cookie', name: 'socialhub_session'},
      },
      schemas: {
        Post: post,
        Delivery: delivery,
        Target: target,
        Error: {type: 'object', properties: {error: {type: 'object', properties: {code: {type: 'string'}, message: {type: 'string'}, details: {}, request_id: {type: 'string'}}}}},
        NewPost: {
          type: 'object',
          required: ['platforms'],
          properties: {
            caption: {type: 'string', maxLength: 5000},
            title: {type: 'string', maxLength: 300},
            link: {type: 'string', format: 'uri'},
            mediaId: {type: 'string', pattern: '^media-[0-9a-f-]{36}$'},
            platforms: {type: 'array', minItems: 1, maxItems: 12, items: {type: 'string', enum: [...platforms]}},
            targets: {type: 'object', additionalProperties: target},
            scheduledAt: {type: 'integer', description: 'Unix epoch milliseconds'},
            publishNow: {type: 'boolean', description: 'Queue for immediate delivery'},
          },
        },
        WebhookEndpoint: {
          type: 'object',
          properties: {id: {type: 'string'}, url: {type: 'string', format: 'uri'}, events: {type: 'array', items: {type: 'string'}}, active: {type: 'boolean'}, created_at: {type: 'integer'}},
        },
        ApiKey: {
          type: 'object',
          properties: {id: {type: 'string'}, name: {type: 'string'}, prefix: {type: 'string'}, scopes: {type: 'array', items: {type: 'string', enum: [...SCOPES]}}, created_at: {type: 'integer'}, last_used_at: {type: ['integer', 'null']}},
        },
      },
      parameters: {
        IdempotencyKey: {name: 'Idempotency-Key', in: 'header', required: false, schema: {type: 'string', maxLength: 200}, description: 'Replays the original response for 24h; a different body with the same key returns 409.'},
      },
      responses: {Error: errorResponse},
    },
    paths: {
      '/health': {
        get: {tags: ['analytics'], summary: 'Liveness probe', security: [], responses: {200: {description: 'Service is up', content: {'application/json': {schema: {type: 'object', properties: {ok: {type: 'boolean'}, api: {type: 'string'}}}}}}}},
      },
      '/providers': {
        get: {
          tags: ['connections'],
          summary: 'Provider catalog with configuration state',
          responses: {
            200: {
              description: 'Adapters, required env vars, scopes and per-platform limits',
              content: {'application/json': {schema: {type: 'object', properties: {providers: {type: 'array', items: {type: 'object', properties: {platform: {type: 'string'}, authKind: {type: 'string'}, configured: {type: 'boolean'}, missing: {type: 'array', items: {type: 'string'}}, scopes: {type: 'array', items: {type: 'string'}}, limits: {type: 'object', additionalProperties: true}, connection: {type: ['object', 'null'], additionalProperties: true}}}}}}}},
            },
            401: errorResponse,
          },
        },
      },
      '/connections': {
        get: {tags: ['connections'], summary: 'List connected accounts', responses: {200: {description: 'Connected accounts', content: {'application/json': {schema: {type: 'object', properties: {connections: {type: 'array', items: {type: 'object'}}}}}}}, 401: errorResponse}},
      },
      '/connections/{platform}/oauth/start': {
        post: {
          tags: ['connections'],
          summary: 'Start OAuth for a platform (browser session only)',
          parameters: [{name: 'platform', in: 'path', required: true, schema: {type: 'string', enum: [...platforms]}}],
          responses: {200: {description: 'Authorization URL', content: {'application/json': {schema: {type: 'object', properties: {url: {type: 'string'}, platform: {type: 'string'}, state: {type: 'string'}}}}}}, 400: errorResponse, 503: errorResponse},
        },
      },
      '/connections/{platform}/token': {
        post: {
          tags: ['connections'],
          summary: 'Import a provider token and verify its identity',
          parameters: [{name: 'platform', in: 'path', required: true, schema: {type: 'string', enum: [...platforms]}}],
          requestBody: {required: true, content: {'application/json': {schema: {type: 'object', required: ['token'], properties: {token: {type: 'string'}}}}}},
          responses: {200: {description: 'Verified identity', content: {'application/json': {schema: {type: 'object', properties: {platform: {type: 'string'}, label: {type: 'string'}, external_id: {type: 'string'}}}}}}, 403: errorResponse, 502: errorResponse},
        },
      },
      '/connections/{platform}/verify': {
        post: {
          tags: ['connections'],
          summary: 'Re-check identity and refresh the token if needed',
          parameters: [{name: 'platform', in: 'path', required: true, schema: {type: 'string', enum: [...platforms]}}],
          responses: {200: {description: 'Verified identity', content: {'application/json': {schema: {type: 'object'}}}}, 409: errorResponse},
        },
      },
      '/connections/{platform}': {
        patch: {
          tags: ['connections'],
          summary: 'Pause or resume a connection',
          parameters: [{name: 'platform', in: 'path', required: true, schema: {type: 'string', enum: [...platforms]}}],
          requestBody: {required: true, content: {'application/json': {schema: {type: 'object', required: ['paused'], properties: {paused: {type: 'boolean'}}}}}},
          responses: {200: {description: 'Updated', content: {'application/json': {schema: {type: 'object'}}}}, 404: errorResponse},
        },
        delete: {
          tags: ['connections'],
          summary: 'Remove a connection and block its queued deliveries',
          parameters: [{name: 'platform', in: 'path', required: true, schema: {type: 'string', enum: [...platforms]}}],
          responses: {200: {description: 'Removed', content: {'application/json': {schema: {type: 'object'}}}}, 404: errorResponse},
        },
      },
      '/media': {
        post: {
          tags: ['media'],
          summary: 'Upload media (base64) and receive a signed public URL',
          requestBody: {required: true, content: {'application/json': {schema: {type: 'object', required: ['mime', 'data'], properties: {mime: {type: 'string', enum: ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']}, data: {type: 'string', description: 'base64, max 8 MiB'}}}}}},
          responses: {201: {description: 'Stored', content: {'application/json': {schema: {type: 'object', properties: {id: {type: 'string'}, mime: {type: 'string'}, size: {type: 'integer'}, url: {type: 'string'}}}}}}, 400: errorResponse},
        },
      },
      '/media/{id}': {
        get: {tags: ['media'], summary: 'Download your media', parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}], responses: {200: {description: 'Bytes'}, 404: errorResponse}},
      },
      '/posts': {
        post: {
          tags: ['posts'],
          summary: 'Create a post (draft, scheduled, or immediate)',
          parameters: [{$ref: '#/components/parameters/IdempotencyKey'}],
          requestBody: {required: true, content: {'application/json': {schema: {$ref: '#/components/schemas/NewPost'}}}},
          responses: {
            201: {description: 'Created', content: {'application/json': {schema: {$ref: '#/components/schemas/Post'}}}},
            422: {description: 'Per-platform validation failed', content: {'application/json': {schema: {$ref: '#/components/schemas/Error'}}}},
            409: errorResponse,
          },
        },
        get: {
          tags: ['posts'],
          summary: 'List posts',
          parameters: [
            {name: 'status', in: 'query', schema: {type: 'string'}, description: 'Comma separated statuses'},
            {name: 'limit', in: 'query', schema: {type: 'integer', maximum: 100, default: 25}},
            {name: 'cursor', in: 'query', schema: {type: 'string'}},
          ],
          responses: {200: {description: 'Page of posts', content: {'application/json': {schema: {type: 'object', properties: {posts: {type: 'array', items: {$ref: '#/components/schemas/Post'}}, next_cursor: {type: ['string', 'null']}}}}}}},
        },
      },
      '/posts/{id}': {
        get: {tags: ['posts'], summary: 'Get a post with its deliveries', parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}], responses: {200: {description: 'Post', content: {'application/json': {schema: {$ref: '#/components/schemas/Post'}}}}, 404: errorResponse}},
        patch: {tags: ['posts'], summary: 'Edit a draft', parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}], requestBody: {required: true, content: {'application/json': {schema: {type: 'object'}}}}, responses: {200: {description: 'Updated', content: {'application/json': {schema: {$ref: '#/components/schemas/Post'}}}}, 409: errorResponse}},
        delete: {tags: ['posts'], summary: 'Cancel a post', parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}], responses: {200: {description: 'Cancelled', content: {'application/json': {schema: {type: 'object'}}}}, 409: errorResponse}},
      },
      '/posts/{id}/schedule': {
        post: {
          tags: ['posts'],
          summary: 'Schedule a draft',
          parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}],
          requestBody: {required: true, content: {'application/json': {schema: {type: 'object', required: ['scheduledAt'], properties: {scheduledAt: {type: 'integer', description: 'epoch ms'}}}}}},
          responses: {200: {description: 'Scheduled', content: {'application/json': {schema: {$ref: '#/components/schemas/Post'}}}}, 422: errorResponse},
        },
      },
      '/posts/{id}/publish': {
        post: {
          tags: ['posts'],
          summary: 'Publish now',
          parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}],
          requestBody: {required: false, content: {'application/json': {schema: {type: 'object', properties: {waitForResult: {type: 'boolean', default: true}}}}}},
          responses: {200: {description: 'Delivery attempted; inspect targets for receipts', content: {'application/json': {schema: {$ref: '#/components/schemas/Post'}}}}, 422: errorResponse},
        },
      },
      '/jobs': {
        get: {
          tags: ['jobs'],
          summary: 'List deliveries',
          parameters: [{name: 'status', in: 'query', schema: {type: 'string'}}, {name: 'limit', in: 'query', schema: {type: 'integer', default: 50}}],
          responses: {200: {description: 'Deliveries', content: {'application/json': {schema: {type: 'object', properties: {jobs: {type: 'array', items: {$ref: '#/components/schemas/Delivery'}}}}}}}},
        },
      },
      '/jobs/{id}/retry': {
        post: {
          tags: ['jobs'],
          summary: 'Retry a failed delivery',
          parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}],
          requestBody: {required: false, content: {'application/json': {schema: {type: 'object', properties: {force: {type: 'boolean', description: 'Allow retrying an unconfirmed delivery (duplicate risk)'}}}}}},
          responses: {200: {description: 'Queued', content: {'application/json': {schema: {$ref: '#/components/schemas/Delivery'}}}}, 409: errorResponse},
        },
      },
      '/jobs/{id}/cancel': {
        post: {tags: ['jobs'], summary: 'Cancel a queued delivery', parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}], responses: {200: {description: 'Cancelled', content: {'application/json': {schema: {$ref: '#/components/schemas/Delivery'}}}}, 409: errorResponse}},
      },
      '/voice': {
        get: {
          tags: ['voice'],
          summary: 'Sarvam speech status: languages, limits, whether SARVAM_API_KEY is set',
          responses: {200: {description: 'Voice capability', content: {'application/json': {schema: {type: 'object', properties: {configured: {type: 'boolean'}, languages: {type: 'array', items: {type: 'string'}}, limits: {type: 'object', additionalProperties: true}, models: {type: 'object', additionalProperties: true}}}}}}},
        },
      },
      '/voice/speech': {
        post: {
          tags: ['voice'],
          summary: 'Text to speech (Sarvam Bulbul) — Malayalam by default',
          requestBody: {required: true, content: {'application/json': {schema: {type: 'object', required: ['text'], properties: {text: {type: 'string', maxLength: 2500}, languageCode: {type: 'string', enum: ['ml-IN', 'hi-IN', 'en-IN', 'ta-IN', 'te-IN', 'kn-IN', 'bn-IN', 'gu-IN', 'mr-IN', 'od-IN', 'pa-IN']}, speaker: {type: 'string'}, pace: {type: 'number', minimum: 0.5, maximum: 2}, pitch: {type: 'number', minimum: -0.5, maximum: 0.5}, codec: {type: 'string', enum: ['mp3', 'wav']}}}}}},
          responses: {201: {description: 'Audio as base64', content: {'application/json': {schema: {type: 'object', properties: {audio: {type: 'string'}, mime: {type: 'string'}, request_id: {type: ['string', 'null']}, language_code: {type: 'string'}}}}}}, 402: errorResponse, 503: errorResponse},
        },
      },
      '/voice/transcribe': {
        post: {
          tags: ['voice'],
          summary: 'Speech to text (Sarvam Saaras) — audio ≤ 30 s',
          requestBody: {required: true, content: {'application/json': {schema: {type: 'object', required: ['audio', 'mime'], properties: {audio: {type: 'string', description: 'base64 audio'}, mime: {type: 'string'}, filename: {type: 'string'}, languageCode: {type: 'string'}, mode: {type: 'string', enum: ['transcribe', 'translate', 'verbatim', 'translit', 'codemix']}}}}}},
          responses: {200: {description: 'Transcript', content: {'application/json': {schema: {type: 'object', properties: {transcript: {type: 'string'}, language_code: {type: ['string', 'null']}, request_id: {type: ['string', 'null']}}}}}}, 402: errorResponse, 503: errorResponse},
        },
      },
      '/analytics/overview': {
        get: {
          tags: ['analytics'],
          summary: 'Delivery metrics',
          responses: {
            200: {
              description: 'Counts, success rate and latency percentiles',
              content: {'application/json': {schema: {type: 'object', properties: {posts: {type: 'object', additionalProperties: {type: 'integer'}}, deliveries: {type: 'object', additionalProperties: true}, scheduled: {type: 'integer'}, next_delivery_at: {type: ['integer', 'null']}}}}},
            },
          },
        },
      },
      '/events': {
        get: {
          tags: ['analytics'],
          summary: 'Audit log',
          parameters: [{name: 'limit', in: 'query', schema: {type: 'integer', default: 50}}],
          responses: {200: {description: 'Events', content: {'application/json': {schema: {type: 'object', properties: {events: {type: 'array', items: {type: 'object'}}}}}}}},
        },
      },
      '/webhooks': {
        get: {tags: ['webhooks'], summary: 'List webhook endpoints', responses: {200: {description: 'Endpoints', content: {'application/json': {schema: {type: 'object', properties: {webhooks: {type: 'array', items: {$ref: '#/components/schemas/WebhookEndpoint'}}}}}}}}},
        post: {
          tags: ['webhooks'],
          summary: 'Create a webhook endpoint',
          requestBody: {required: true, content: {'application/json': {schema: {type: 'object', required: ['url'], properties: {url: {type: 'string', format: 'uri'}, events: {type: 'array', items: {type: 'string', examples: [...EVENT_TYPES]}}, description: {type: 'string'}}}}}},
          responses: {201: {description: 'Created; secret shown once', content: {'application/json': {schema: {type: 'object', properties: {id: {type: 'string'}, secret: {type: 'string'}}}}}}, 400: errorResponse},
        },
      },
      '/webhooks/{id}': {
        patch: {tags: ['webhooks'], summary: 'Update a webhook endpoint', parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}], requestBody: {required: true, content: {'application/json': {schema: {type: 'object'}}}}, responses: {200: {description: 'Updated', content: {'application/json': {schema: {$ref: '#/components/schemas/WebhookEndpoint'}}}}, 404: errorResponse}},
        delete: {tags: ['webhooks'], summary: 'Delete a webhook endpoint', parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}], responses: {200: {description: 'Deleted', content: {'application/json': {schema: {type: 'object'}}}}, 404: errorResponse}},
      },
      '/webhooks/{id}/test': {
        post: {tags: ['webhooks'], summary: 'Send a signed test event', parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}], responses: {200: {description: 'Delivery result', content: {'application/json': {schema: {type: 'object'}}}}}},
      },
      '/webhooks/{id}/deliveries': {
        get: {tags: ['webhooks'], summary: 'Delivery history', parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}], responses: {200: {description: 'Deliveries', content: {'application/json': {schema: {type: 'object', properties: {deliveries: {type: 'array', items: {type: 'object'}}}}}}}}},
      },
      '/keys': {
        get: {tags: ['keys'], summary: 'List API keys', responses: {200: {description: 'Keys', content: {'application/json': {schema: {type: 'object', properties: {keys: {type: 'array', items: {$ref: '#/components/schemas/ApiKey'}}}}}}}}},
        post: {
          tags: ['keys'],
          summary: 'Create an API key (session only)',
          requestBody: {required: true, content: {'application/json': {schema: {type: 'object', required: ['name'], properties: {name: {type: 'string'}, scopes: {type: 'array', items: {type: 'string', enum: [...SCOPES]}}, expiresAt: {type: ['integer', 'null']}}}}}},
          responses: {201: {description: 'Created; key shown once', content: {'application/json': {schema: {$ref: '#/components/schemas/ApiKey'}}}}, 400: errorResponse},
        },
      },
      '/keys/{id}': {
        delete: {tags: ['keys'], summary: 'Revoke an API key', parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}], responses: {200: {description: 'Revoked', content: {'application/json': {schema: {type: 'object'}}}}, 404: errorResponse}},
      },
    },
    'x-webhooks': {
      description:
        'Outbound events are signed with `X-SocialHub-Signature: t=<unix>,v1=<hex HMAC-SHA256 of "t.body">`. ' +
        'Verify the signature and reject timestamps older than 5 minutes. Deliveries retry with exponential backoff and stop after 5 attempts.',
      events: [...EVENT_TYPES],
    },
  } as const;
}
