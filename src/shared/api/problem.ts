// ============================================
// RFC 7807 ProblemDetails + x-request-id helpers
// ============================================

import { i18n } from '@/shared/lib/i18n';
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

/**
 * Localized i18n key for well-known HTTP problem statuses. Used as the
 * message when the server problem body has no readable title/detail, and
 * for 400/401/403 toast fallbacks (E3).
 */
export const problemStatusI18nKey = (status: number | undefined): string | undefined => {
  if (status === 400) return 'errors.validation';
  if (status === 401) return 'errors.unauthorized';
  if (status === 403) return 'errors.permissionDenied';
  return undefined;
};

const formatProblemBase = (problem: ProblemDetails, fallback: string): string => {
  const parts = [problem.title, problem.detail].filter(
    (part): part is string => typeof part === 'string' && part.trim().length > 0
  );
  const statusKey =
    problem.status === 409 ? 'errors.conflict' : problemStatusI18nKey(problem.status);
  return parts.length > 0 ? parts.join(': ') : statusKey ? i18n.t(statusKey) : fallback;
};

/**
 * Shared RFC 7807 formatter: `title: detail (status)` when the server sent
 * readable copy; otherwise a localized status message (400/401/403/409/…) or
 * the caller's already-localized fallback. Keeps every admin feature helper
 * consistent without duplicating the status mapping.
 */
export const formatProblemDetails = (problem: ProblemDetails, fallback: string): string => {
  const base = formatProblemBase(problem, fallback);
  return typeof problem.status === 'number' ? `${base} (${problem.status})` : base;
};

/**
 * Toast copy for a failed request: 400/401/403 surface server problem copy
 * when present, otherwise the localized status message (without a raw numeric
 * status suffix); every other status keeps the caller's localized generic
 * fallback (existing 409/422/500 behavior).
 */
export const problemToastMessage = (error: unknown, fallback: string): string => {
  const problem = extractProblemDetails(error);
  const statusKey = problemStatusI18nKey(problem.status);
  if (statusKey) return formatProblemBase(problem, i18n.t(statusKey));
  return fallback;
};
