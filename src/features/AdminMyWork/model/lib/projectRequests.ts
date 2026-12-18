// ============================================
// Project request helpers (E2 §4.2)
// ============================================
//
// Shared by the AdminMyWork writer components:
// - update bodies omit an empty `image` (the backend update contract rejects
//   `image: ''`; an omitted field is left unchanged),
// - RFC 7807 ProblemDetails become a readable form/modal error message,
// - failures log the `x-request-id` for server-side correlation.

import type { ProjectUpdateDto, ProblemDetails } from '@/shared/api';
import { extractProblemDetails, getRequestId } from '@/shared/api';

/** Strip fields the update endpoint rejects / never accepts on write. */
export const sanitizeProjectUpdateDto = (body: ProjectUpdateDto): ProjectUpdateDto => {
  const next: ProjectUpdateDto = { ...body };
  if (next.image === '') delete next.image;
  return next;
};

/** Human-readable RFC 7807 message using detail/title/status. */
export const formatProjectProblem = (problem: ProblemDetails, fallback: string): string => {
  const parts = [problem.title, problem.detail].filter(
    (part): part is string => typeof part === 'string' && part.trim().length > 0
  );
  const base = parts.length > 0 ? parts.join(': ') : fallback;
  return typeof problem.status === 'number' ? `${base} (${problem.status})` : base;
};

/** Problem message straight from an RTK Query / fetch error. */
export const projectProblemMessage = (error: unknown, fallback: string): string =>
  formatProjectProblem(extractProblemDetails(error), fallback);

/** Console log with status + `x-request-id` (existing console precedent). */
export const logProjectRequestFailure = (label: string, error: unknown): void => {
  const problem = extractProblemDetails(error);
  const requestId = getRequestId(error);
  // eslint-disable-next-line no-console
  console.error(`[AdminMyWork] ${label} failed`, {
    status: problem.status,
    requestId,
  });
};
