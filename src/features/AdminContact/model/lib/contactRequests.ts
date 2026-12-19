// ============================================
// Contact request helpers (E2 §4.5)
// ============================================
//
// Shared by the AdminContact writer components:
// - the flat server document maps 1:1 to the wire DTO,
// - RFC 7807 ProblemDetails become a readable form/modal error message,
// - failures log the `x-request-id` for server-side correlation.
//
// Backend limitation: the contact endpoint does not expose field-level
// validation paths, so errors are surfaced at the form/modal level only.

import type { ContactContent, LocalizedText } from '@/entities/ContactContent';
import { SOCIAL_NAME_MAX } from '@/entities/ContactContent';
import type { ContactContentDto, ProblemDetails } from '@/shared/api';
import { extractProblemDetails, getRequestId } from '@/shared/api';
import { isSafeHref } from '@/shared/lib/utils';
import type { ZodError } from 'zod';

/** Blank admin document for a missing/null server document (never the seed). */
export const createEmptyContactContent = (): ContactContent => ({
  email: '',
  texts: {},
  formTexts: {},
  socialLinks: {},
});

const copyRecord = (record: Record<string, LocalizedText>): Record<string, LocalizedText> => {
  const result: Record<string, LocalizedText> = {};
  for (const [key, value] of Object.entries(record)) {
    result[key] = { ...value };
  }
  return result;
};

/**
 * Domain document → flat wire DTO (`PUT /contact` full replace).
 * Unsafe social hrefs are dropped defensively; the form schema already
 * rejects them before a save can start.
 */
export const toContactContentDto = (content: ContactContent): ContactContentDto => {
  const socialLinks: ContactContentDto['socialLinks'] = {};
  for (const [key, link] of Object.entries(content.socialLinks)) {
    if (!isSafeHref(link.href)) continue;
    socialLinks[key] = { name: link.name, href: link.href };
  }
  return {
    email: content.email,
    texts: copyRecord(content.texts),
    formTexts: copyRecord(content.formTexts),
    socialLinks,
  };
};

/** Human-readable RFC 7807 message using title/detail/status. */
export const formatContactProblem = (problem: ProblemDetails, fallback: string): string => {
  const parts = [problem.title, problem.detail].filter(
    (part): part is string => typeof part === 'string' && part.trim().length > 0
  );
  const base = parts.length > 0 ? parts.join(': ') : fallback;
  return typeof problem.status === 'number' ? `${base} (${problem.status})` : base;
};

/** Problem message straight from an RTK Query / fetch error. */
export const contactProblemMessage = (error: unknown, fallback: string): string =>
  formatContactProblem(extractProblemDetails(error), fallback);

/** Console log with status + `x-request-id` (existing console precedent). */
export const logContactRequestFailure = (label: string, error: unknown): void => {
  const problem = extractProblemDetails(error);
  const requestId = getRequestId(error);
  // eslint-disable-next-line no-console
  console.error(`[AdminContact] ${label} failed`, {
    status: problem.status,
    requestId,
  });
};

/** i18n key (+ interpolation) describing the first invalid document field. */
export interface ContactContentViolation {
  key: string;
  options?: { max: number };
}

/**
 * Map a `ContactContentSchema` failure to an existing i18n key (E2 §4.5).
 * The email issue wins so an empty/malformed address always surfaces as
 * `contactEmailInvalid`; other fields reuse their form-level validation keys.
 */
export const contactContentViolation = (error: ZodError): ContactContentViolation => {
  const issue = error.issues.find((item) => item.path[0] === 'email') ?? error.issues[0];
  if (!issue) return { key: 'contactSaveError' };

  const [root, , field] = issue.path.map((segment) => String(segment));

  if (root === 'email') return { key: 'contactEmailInvalid' };

  if (root === 'texts' || root === 'formTexts') {
    if (field === 'en' || field === 'ru') {
      if (issue.code === 'too_small') return { key: 'adminContactRowValueRequired' };
      if (issue.code === 'too_big') {
        return {
          key: 'adminContactRowValueMax',
          options: { max: root === 'texts' ? 600 : 120 },
        };
      }
    }
    return { key: 'adminContactRowKeyInvalid' };
  }

  if (root === 'socialLinks') {
    if (field === 'name') {
      return issue.code === 'too_big'
        ? { key: 'adminContactSocialNameMax', options: { max: SOCIAL_NAME_MAX } }
        : { key: 'adminContactSocialNameRequired' };
    }
    if (field === 'href') {
      return issue.code === 'too_small'
        ? { key: 'adminContactSocialUrlRequired' }
        : { key: 'adminContactSocialUrlInvalid' };
    }
    return { key: 'adminContactRowKeyInvalid' };
  }

  return { key: 'contactSaveError' };
};
