// ============================================
// About request helpers (E2 §4.6)
// ============================================
//
// Shared by the AdminAbout writer components:
// - the flat server document maps 1:1 to the wire DTO (`PUT /about` is a
//   full replace + required `expectedUpdatedAt` optimistic version),
// - 204/null/empty 200 admin GET payloads are normalized to "no document /
//   no version" (never a production seed),
// - RFC 7807 ProblemDetails become a readable form/modal error message
//   (409 gets an explicit stale-version/refetch hint),
// - failures log the status + `x-request-id` for server-side correlation.

import type { AboutContent, LocalizedText } from '@/entities/AboutContent';
import type { ProblemDetails, PublicAboutDto, UpdateAboutContentInput } from '@/shared/api';
import { extractProblemDetails, getRequestId } from '@/shared/api';
import type { ZodError } from 'zod';

const copyLocalized = (value: LocalizedText): LocalizedText => ({ en: value.en, ru: value.ru });

const copyRecord = (record: Record<string, LocalizedText>): Record<string, LocalizedText> => {
  const result: Record<string, LocalizedText> = {};
  for (const [key, value] of Object.entries(record)) {
    result[key] = copyLocalized(value);
  }
  return result;
};

/**
 * Domain document → flat wire DTO (the PublicAboutDto half of the admin
 * GET/PUT contract). Optional fields are forwarded only when present.
 */
export const toAboutContentDto = (content: AboutContent): PublicAboutDto => {
  const dto: PublicAboutDto = {
    fullName: content.fullName,
    descriptions: content.descriptions.map(copyLocalized),
    stats: copyRecord(content.stats),
    ctaLabel: content.ctaLabel ? copyLocalized(content.ctaLabel) : null,
  };
  if (content.statLabels !== undefined) dto.statLabels = copyRecord(content.statLabels);
  if (content.portrait !== undefined) dto.portrait = content.portrait;
  if (content.stack !== undefined) dto.stack = [...content.stack];
  return dto;
};

/** Full-document `PUT /about` body: flat PublicAboutDto + expected version. */
export const toUpdateAboutContentInput = (
  content: AboutContent,
  expectedUpdatedAt: string
): UpdateAboutContentInput => ({
  ...toAboutContentDto(content),
  expectedUpdatedAt,
});

const ABOUT_DOCUMENT_KEYS = [
  'fullName',
  'descriptions',
  'stats',
  'statLabels',
  'ctaLabel',
  'portrait',
  'stack',
] as const;

/**
 * A usable admin GET /about payload carries at least one document field.
 * `null` (204), `''` (empty body), `{}` and arrays are "no document".
 */
export const hasAboutDocumentFields = (value: unknown): value is PublicAboutDto => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return ABOUT_DOCUMENT_KEYS.some((key) => key in record);
};

/** Non-empty `updatedAt` string from the admin DTO, else null (no version). */
export const extractAboutVersion = (value: unknown): string | null => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const updatedAt = (value as { updatedAt?: unknown }).updatedAt;
  return typeof updatedAt === 'string' && updatedAt.trim().length > 0 ? updatedAt : null;
};

/** Human-readable RFC 7807 message using title/detail/status. */
export const formatAboutProblem = (problem: ProblemDetails, fallback: string): string => {
  const parts = [problem.title, problem.detail].filter(
    (part): part is string => typeof part === 'string' && part.trim().length > 0
  );
  const base = parts.length > 0 ? parts.join(': ') : fallback;
  return typeof problem.status === 'number' ? `${base} (${problem.status})` : base;
};

/** Problem message straight from an RTK Query / fetch error. */
export const aboutProblemMessage = (error: unknown, fallback: string): string =>
  formatAboutProblem(extractProblemDetails(error), fallback);

/**
 * Save failure message. A 409 means the optimistic `expectedUpdatedAt` is
 * stale: append the refetch hint so the admin knows to reload before retrying.
 */
export const aboutSaveErrorMessage = (
  error: unknown,
  fallback: string,
  staleHint: string
): string => {
  const problem = extractProblemDetails(error);
  const base = formatAboutProblem(problem, fallback);
  return problem.status === 409 ? `${base} — ${staleHint}` : base;
};

/** Console log with status + `x-request-id` (existing console precedent). */
export const logAboutRequestFailure = (label: string, error: unknown): void => {
  const problem = extractProblemDetails(error);
  const requestId = getRequestId(error);
  // eslint-disable-next-line no-console
  console.error(`[AdminAbout] ${label} failed`, {
    status: problem.status,
    requestId,
  });
};

/** i18n key describing the first invalid document field. */
export interface AboutContentViolation {
  key: string;
}

/**
 * Map an `AboutContentSchema` failure to an existing i18n key. The full
 * document is validated before dispatch; this only makes the rejected save
 * readable without restating the contract's limits.
 */
export const aboutContentViolation = (error: ZodError): AboutContentViolation => {
  const issue = error.issues[0];
  if (!issue) return { key: 'aboutSaveError' };
  const [root] = issue.path.map((segment) => String(segment));
  if (root === 'fullName') return { key: 'aboutNameRequired' };
  if (root === 'descriptions') return { key: 'aboutParagraphEmpty' };
  if (root === 'stats' || root === 'statLabels') return { key: 'aboutStatRequired' };
  if (root === 'ctaLabel') return { key: 'aboutCtaRequired' };
  if (root === 'portrait') return { key: 'adminAboutPortraitSaveError' };
  return { key: 'aboutSaveError' };
};
