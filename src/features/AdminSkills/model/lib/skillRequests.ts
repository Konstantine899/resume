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
import { extractProblemDetails, formatProblemDetails, getRequestId } from '@/shared/api';

/** Human-readable RFC 7807 message using title/detail/status. */
export const formatSkillProblem = (problem: ProblemDetails, fallback: string): string =>
  formatProblemDetails(problem, fallback);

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
