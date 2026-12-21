/** Error types shared by every resource in the SDK. */

export interface SocialHubErrorInit {
  status: number;
  code: string;
  message: string;
  details?: unknown;
  requestId?: string;
}

export class SocialHubError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  readonly requestId?: string;

  constructor(init: SocialHubErrorInit) {
    super(init.message);
    this.name = 'SocialHubError';
    this.status = init.status;
    this.code = init.code;
    this.details = init.details;
    this.requestId = init.requestId;
  }

  /** True when retrying the same call can plausibly succeed. */
  get retryable(): boolean {
    return this.status === 429 || this.status >= 500;
  }
}

export class AuthenticationError extends SocialHubError {}
export class PermissionError extends SocialHubError {}
export class ValidationError extends SocialHubError {}
export class NotFoundError extends SocialHubError {}
export class RateLimitError extends SocialHubError {
  readonly retryAfterMs?: number;
  constructor(init: SocialHubErrorInit & {retryAfterMs?: number}) {
    super(init);
    this.name = 'RateLimitError';
    this.retryAfterMs = init.retryAfterMs;
  }
}
export class NetworkError extends SocialHubError {
  constructor(message: string) {
    super({status: 0, code: 'network_error', message});
    this.name = 'NetworkError';
  }
}

export function toError(status: number, payload: any, requestId?: string): SocialHubError {
  const error = payload?.error ?? {};
  const init = {
    status,
    code: String(error.code ?? (status === 401 ? 'unauthorized' : 'http_error')),
    message: String(error.message ?? `Request failed with status ${status}`),
    details: error.details,
    requestId: error.request_id ?? requestId,
  };
  if (status === 401) return new AuthenticationError(init);
  if (status === 403) return new PermissionError(init);
  if (status === 404) return new NotFoundError(init);
  if (status === 400 || status === 422) return new ValidationError(init);
  if (status === 429) return new RateLimitError(init);
  return new SocialHubError(init);
}
