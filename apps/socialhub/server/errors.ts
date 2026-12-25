/** Shared error taxonomy for provider + API layers. */

export type ProviderErrorCode =
  | 'unauthorized'
  | 'rate_limited'
  | 'validation'
  | 'not_found'
  | 'upstream'
  | 'network'
  | 'ambiguous'
  | 'not_configured'
  | 'quota'
  | 'unsupported';

export interface ProviderErrorInit {
  status?: number;
  code?: ProviderErrorCode;
  retryable?: boolean;
  ambiguous?: boolean;
  retryAfterMs?: number;
  detail?: unknown;
}

export class ProviderError extends Error {
  status: number;
  code: ProviderErrorCode;
  retryable: boolean;
  /** True when the request may already have taken effect upstream (never auto-retried). */
  ambiguous: boolean;
  retryAfterMs?: number;
  detail?: unknown;

  constructor(status: number, message = 'Provider request failed', init: ProviderErrorInit = {}) {
    super(message);
    this.name = 'ProviderError';
    this.status = status;
    this.code = init.code ?? classifyStatus(status);
    this.retryable = init.retryable ?? (this.code === 'rate_limited' || status >= 500);
    this.ambiguous = init.ambiguous ?? false;
    this.retryAfterMs = init.retryAfterMs;
    this.detail = init.detail;
  }
}

function classifyStatus(status: number): ProviderErrorCode {
  if (status === 401 || status === 403) return 'unauthorized';
  if (status === 404) return 'not_found';
  if (status === 429) return 'rate_limited';
  if (status >= 400 && status < 500) return 'validation';
  if (status >= 500) return 'upstream';
  return 'upstream';
}

/** Error shape returned by the versioned REST API. */
export class ApiError extends Error {
  statusCode: number;
  code: string;
  details?: unknown;
  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (message: string, details?: unknown) => new ApiError(400, 'invalid_request', message, details);
export const unauthorized = (message = 'Authentication required') => new ApiError(401, 'unauthorized', message);
export const forbidden = (message = 'Not permitted') => new ApiError(403, 'forbidden', message);
export const notFound = (message = 'Not found') => new ApiError(404, 'not_found', message);
export const conflict = (message: string, details?: unknown) => new ApiError(409, 'conflict', message, details);
export const tooMany = (message = 'Rate limit reached') => new ApiError(429, 'rate_limited', message);
export const unavailable = (message: string, details?: unknown) => new ApiError(503, 'unavailable', message, details);
