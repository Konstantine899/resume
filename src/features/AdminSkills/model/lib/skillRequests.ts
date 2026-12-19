// ============================================
// Skill request helpers (E2 §4.3)
// ============================================
//
// Shared by the AdminSkills writer components:
// - RFC 7807 ProblemDetails become a readable form/modal error message,
// - failures log the `x-request-id` for server-side correlation.
//
// Backend limitation: the skills endpoints do not expose field-level
// validation paths, so errors are surfaced at the form/modal level only.

import type { ProblemDetails } from '@/shared/api';
import { extractProblemDetails, getRequestId } from '@/shared/api/problem';

/** Human-readable RFC 7807 message using title/detail/status. */
export const formatSkillProblem = (problem: ProblemDetails, fallback: string): string => {
  const parts = [problem.title, problem.detail].filter(
    (part): part is string => typeof part === 'string' && part.trim().length > 0
  );
  const base = parts.length > 0 ? parts.join(': ') : fallback;
  return typeof problem.status === 'number' ? `${base} (${problem.status})` : base;
};

/** Problem message straight from an RTK Query / fetch error. */
export const skillProblemMessage = (error: unknown, fallback: string): string =>
  formatSkillProblem(extractProblemDetails(error), fallback);

/** Console log with status + `x-request-id` (existing console precedent). */
export const logSkillRequestFailure = (label: string, error: unknown): void => {
  const problem = extractProblemDetails(error);
  const requestId = getRequestId(error);
  // eslint-disable-next-line no-console
  console.error(`[AdminSkills] ${label} failed`, {
    status: problem.status,
    requestId,
  });
};
