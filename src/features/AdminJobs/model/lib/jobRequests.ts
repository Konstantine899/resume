// ============================================
// Job request helpers (E2 §4.4)
// ============================================
//
// Shared by the AdminJobs writer components:
// - update bodies normalize an empty/blank `companyUrl` to `null` (the
//   backend update contract's explicit "clear the link" value),
// - RFC 7807 ProblemDetails become a readable form/modal error message,
// - failures log the `x-request-id` for server-side correlation.
//
// Backend limitation: the update endpoint does not expose field-level
// validation paths, so errors are surfaced at the form/modal level only.

import type { JobUpdateDto, ProblemDetails } from '@/shared/api';
import { extractProblemDetails, getRequestId } from '@/shared/api';

/** Normalize write-only fields the update endpoint treats specially. */
export const sanitizeJobUpdateDto = (body: JobUpdateDto): JobUpdateDto => {
  const next: JobUpdateDto = { ...body };
  if (typeof next.companyUrl === 'string' && next.companyUrl.trim() === '') {
    next.companyUrl = null;
  }
  return next;
};

/** Human-readable RFC 7807 message using detail/title/status. */
export const formatJobProblem = (problem: ProblemDetails, fallback: string): string => {
  const parts = [problem.title, problem.detail].filter(
    (part): part is string => typeof part === 'string' && part.trim().length > 0
  );
  const base = parts.length > 0 ? parts.join(': ') : fallback;
  return typeof problem.status === 'number' ? `${base} (${problem.status})` : base;
};

/** Problem message straight from an RTK Query / fetch error. */
export const jobProblemMessage = (error: unknown, fallback: string): string =>
  formatJobProblem(extractProblemDetails(error), fallback);

/** Console log with status + `x-request-id` (existing console precedent). */
export const logJobRequestFailure = (label: string, error: unknown): void => {
  const problem = extractProblemDetails(error);
  const requestId = getRequestId(error);
  // eslint-disable-next-line no-console
  console.error(`[AdminJobs] ${label} failed`, {
    status: problem.status,
    requestId,
  });
};
