import { describe, expect, it } from 'vitest';

import { i18n } from '@/shared/lib/i18n';
import {
  extractProblemDetails,
  formatProblemDetails,
  getRequestId,
  problemStatusI18nKey,
  problemToastMessage,
} from './problem';

describe('problem helpers', () => {
  it('reads x-request-id from a Response', () => {
    const response = new Response(null, { status: 500, headers: { 'x-request-id': ' req-1 ' } });
    expect(getRequestId(response)).toBe('req-1');
  });

  it('reads x-request-id from an RTK Query error meta response', () => {
    const response = new Response(null, { status: 400, headers: { 'x-request-id': 'req-2' } });
    expect(getRequestId({ status: 400, meta: { response } })).toBe('req-2');
  });

  it('returns undefined when the header is missing', () => {
    expect(getRequestId(new Response(null, { status: 500 }))).toBeUndefined();
    expect(getRequestId(null)).toBeUndefined();
  });

  it('extracts a structured ProblemDetails payload', () => {
    const problem = {
      type: 'https://example.test/problems/conflict',
      title: 'Conflict',
      status: 409,
      detail: 'Version mismatch',
      conflicts: [{ field: 'title' }],
    };
    expect(extractProblemDetails({ status: 409, data: problem })).toEqual(problem);
  });

  it('fills a missing body status from the outer error status', () => {
    expect(extractProblemDetails({ status: 409, data: { title: 'Conflict' } })).toEqual({
      title: 'Conflict',
      status: 409,
    });
  });

  it('falls back to status/message for non-RFC7807 payloads', () => {
    expect(extractProblemDetails({ status: 500, data: { message: 'nope' } })).toEqual({
      title: 'nope',
      detail: undefined,
      status: 500,
    });
    expect(extractProblemDetails({ status: 404, data: 'Not found' })).toEqual({
      title: 'Not found',
      status: 404,
    });
    expect(extractProblemDetails(new Error('network'))).toEqual({
      title: 'network',
      status: undefined,
    });
  });

  it('maps known problem statuses to localized i18n keys', () => {
    expect(problemStatusI18nKey(400)).toBe('errors.validation');
    expect(problemStatusI18nKey(401)).toBe('errors.unauthorized');
    expect(problemStatusI18nKey(403)).toBe('errors.permissionDenied');
    expect(problemStatusI18nKey(409)).toBeUndefined();
    expect(problemStatusI18nKey(undefined)).toBeUndefined();

    for (const key of [
      'errors.validation',
      'errors.permissionDenied',
      'errors.conflict',
      'errors.unauthorized',
      'sessionExpired',
    ]) {
      expect(i18n.t(key), key).not.toBe(key);
    }
  });

  it('formats server problem copy first and falls back to localized status copy', () => {
    expect(
      formatProblemDetails(
        { title: 'Bad request', detail: 'Invalid email', status: 400 },
        'Fallback'
      )
    ).toBe('Bad request: Invalid email (400)');
    expect(formatProblemDetails({ status: 400 }, 'Fallback')).toBe(
      `${i18n.t('errors.validation')} (400)`
    );
    expect(formatProblemDetails({ status: 403 }, 'Fallback')).toBe(
      `${i18n.t('errors.permissionDenied')} (403)`
    );
    expect(formatProblemDetails({ status: 409 }, 'Fallback')).toBe(
      `${i18n.t('errors.conflict')} (409)`
    );
    expect(formatProblemDetails({ status: 401 }, 'Fallback')).toBe(
      `${i18n.t('errors.unauthorized')} (401)`
    );
    expect(formatProblemDetails({}, 'Fallback')).toBe('Fallback');
  });

  it('preserves server problem copy for 400/401/403 and falls back to localized status copy without a numeric suffix', () => {
    expect(
      problemToastMessage(
        { status: 400, data: { title: 'Bad request', detail: 'Invalid email', status: 400 } },
        'Fallback'
      )
    ).toBe('Bad request: Invalid email');
    expect(problemToastMessage({ status: 400, data: {} }, 'Fallback')).toBe(
      i18n.t('errors.validation')
    );
    expect(
      problemToastMessage({ status: 403, data: { title: 'Forbidden', status: 403 } }, 'Fallback')
    ).toBe('Forbidden');
    expect(problemToastMessage({ status: 403, data: {} }, 'Fallback')).toBe(
      i18n.t('errors.permissionDenied')
    );
    expect(problemToastMessage({ status: 401, data: {} }, 'Fallback')).toBe(
      i18n.t('errors.unauthorized')
    );
    expect(problemToastMessage({ status: 409, data: { title: 'Conflict' } }, 'Fallback')).toBe(
      'Fallback'
    );
    expect(problemToastMessage({ status: 422, data: {} }, 'Fallback')).toBe('Fallback');
    expect(problemToastMessage({ status: 500, data: {} }, 'Fallback')).toBe('Fallback');
    expect(problemToastMessage(null, 'Fallback')).toBe('Fallback');
  });
});
