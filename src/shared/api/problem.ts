// ============================================
// RFC 7807 ProblemDetails + x-request-id helpers
// ============================================

import type { ProblemDetails } from './types';

type ErrorLike = {
  status?: unknown;
  data?: unknown;
  meta?: unknown;
  message?: unknown;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const getResponse = (value: unknown): Response | undefined => {
  if (!isRecord(value)) return undefined;
  const meta = value.meta;
  if (!isRecord(meta)) return undefined;
  const response = meta.response;
  if (typeof Response !== 'undefined' && response instanceof Response) {
    return response;
  }
  return undefined;
};

/** Read `x-request-id` from a fetch Response or RTK Query error object. */
export const getRequestId = (value: unknown): string | undefined => {
  let response: Response | undefined;
  if (typeof Response !== 'undefined' && value instanceof Response) {
    response = value;
  } else {
    response = getResponse(value);
  }
  let id = response?.headers?.get('x-request-id');
  // `.unwrap()` hands callers the bare error, which has no `meta.response`;
  // accept an id carried directly on the error object as a fallback.
  if (typeof id !== 'string' && isRecord(value) && typeof value.requestId === 'string') {
    id = value.requestId;
  }
  if (typeof id !== 'string') return undefined;
  const trimmed = id.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const isProblemDetails = (value: unknown): value is ProblemDetails => {
  if (!isRecord(value)) return false;
  return (
    typeof value.type === 'string' ||
    typeof value.title === 'string' ||
    typeof value.detail === 'string' ||
    typeof value.status === 'number' ||
    typeof value.instance === 'string' ||
    'conflicts' in value
  );
};

/**
 * Extract an RFC 7807 ProblemDetails object from an RTK Query / fetch error.
 * Falls back to a minimal ProblemDetails built from status/cause when the
 * payload is not a structured problem document.
 */
export const extractProblemDetails = (error: unknown): ProblemDetails => {
  const errorObj: ErrorLike = isRecord(error) ? error : {};
  const data = errorObj.data;

  if (isProblemDetails(data)) {
    if (typeof data.status !== 'number' && typeof errorObj.status === 'number') {
      return { ...data, status: errorObj.status };
    }
    return data;
  }

  if (typeof data === 'string' && data.trim().length > 0) {
    return {
      title: data.trim(),
      status: typeof errorObj.status === 'number' ? errorObj.status : undefined,
    };
  }

  if (isRecord(data)) {
    const title = typeof data.message === 'string' ? data.message : undefined;
    const detail = typeof data.detail === 'string' ? data.detail : undefined;
    return {
      title,
      detail,
      status:
        typeof data.status === 'number'
          ? data.status
          : typeof errorObj.status === 'number'
            ? errorObj.status
            : undefined,
    };
  }

  return {
    title: typeof errorObj.message === 'string' ? errorObj.message : undefined,
    status: typeof errorObj.status === 'number' ? errorObj.status : undefined,
  };
};
