// aboutRequests tests (E2 §4.6) — flat DTO builders, guards, RFC 7807
// formatter, stale-409 hint, request-id logging and schema violation mapping.

import { describe, expect, it, vi } from 'vitest';
import { ZodError } from 'zod';

import { AboutContentSchema, type AboutContent } from '@/entities/AboutContent';
import type { ProblemDetails } from '@/shared/api';
import { i18n } from '@/shared/lib/i18n';

import {
  aboutContentViolation,
  aboutProblemMessage,
  aboutSaveErrorMessage,
  extractAboutVersion,
  formatAboutProblem,
  hasAboutDocumentFields,
  logAboutRequestFailure,
  toAboutContentDto,
  toUpdateAboutContentInput,
} from './aboutRequests';

const CONTENT: AboutContent = {
  fullName: 'Ada Lovelace',
  descriptions: [{ en: 'Hello', ru: 'Привет' }],
  stats: { aboutStatYears: { en: '6+', ru: '6+' } },
  statLabels: { custom: { en: 'Custom', ru: 'Кастом' } },
  ctaLabel: { en: 'Hire', ru: 'Наймите' },
  portrait: '/media/portrait.webp',
  stack: ['react', 'typescript'],
};

const problemError = (status: number, data: ProblemDetails, requestId?: string) => ({
  status,
  data,
  meta: requestId
    ? {
        response: new Response(null, {
          status,
          headers: { 'x-request-id': requestId },
        }),
      }
    : {},
});

describe('About DTO builders', () => {
  it('maps a domain document to the flat PublicAboutDto (cloned, no updatedAt)', () => {
    const dto = toAboutContentDto(CONTENT);
    expect(dto).toEqual(CONTENT);
    expect(dto).not.toHaveProperty('updatedAt');
    expect(dto.descriptions[0]).not.toBe(CONTENT.descriptions[0]);
    expect(dto.stats.aboutStatYears).not.toBe(CONTENT.stats.aboutStatYears);
    expect(dto.statLabels?.['custom']).not.toBe(CONTENT.statLabels?.['custom']);
    expect(dto.ctaLabel).not.toBe(CONTENT.ctaLabel);
    expect(dto.stack).not.toBe(CONTENT.stack);
  });

  it('omits optional fields when absent and preserves explicit [] / null', () => {
    const dto = toAboutContentDto({
      fullName: 'Ada',
      descriptions: [],
      stats: {},
      ctaLabel: null,
    });
    expect(dto).toEqual({
      fullName: 'Ada',
      descriptions: [],
      stats: {},
      ctaLabel: null,
    });
    expect(dto).not.toHaveProperty('statLabels');
    expect(dto).not.toHaveProperty('portrait');
    expect(dto).not.toHaveProperty('stack');

    expect(toAboutContentDto({ ...CONTENT, stack: [] }).stack).toEqual([]);
  });

  it('builds the UpdateAboutContentInput with required expectedUpdatedAt', () => {
    const input = toUpdateAboutContentInput(CONTENT, '2026-10-28T10:00:00.000Z');
    expect(input).toEqual({ ...CONTENT, expectedUpdatedAt: '2026-10-28T10:00:00.000Z' });
    expect(input).not.toHaveProperty('v');
    expect(input).not.toHaveProperty('content');
  });
});

describe('About payload guards', () => {
  it('treats null, empty string, {}, arrays and primitives as no document', () => {
    for (const value of [null, undefined, '', 'doc', 42, {}, [], true]) {
      expect(hasAboutDocumentFields(value), String(value)).toBe(false);
    }
  });

  it('accepts any payload carrying at least one document field', () => {
    expect(hasAboutDocumentFields({ fullName: 'Ada' })).toBe(true);
    expect(hasAboutDocumentFields({ stack: [] })).toBe(true);
    expect(hasAboutDocumentFields({ portrait: '/media/a.webp' })).toBe(true);
    expect(hasAboutDocumentFields({ descriptions: [] })).toBe(true);
    expect(hasAboutDocumentFields({ other: 'x' })).toBe(false);
  });

  it('extracts a non-empty updatedAt version, else null', () => {
    expect(extractAboutVersion({ updatedAt: '2026-10-28T10:00:00.000Z' })).toBe(
      '2026-10-28T10:00:00.000Z'
    );
    expect(extractAboutVersion({ updatedAt: '  ' })).toBeNull();
    expect(extractAboutVersion({ updatedAt: '' })).toBeNull();
    expect(extractAboutVersion({ updatedAt: 123 })).toBeNull();
    expect(extractAboutVersion({})).toBeNull();
    expect(extractAboutVersion(null)).toBeNull();
    expect(extractAboutVersion([])).toBeNull();
    expect(extractAboutVersion('2026-10-28')).toBeNull();
  });
});

describe('RFC 7807 formatting', () => {
  it('joins title and detail and appends the numeric status', () => {
    expect(
      formatAboutProblem({ title: 'Conflict', detail: 'Version mismatch', status: 409 }, 'Fallback')
    ).toBe('Conflict: Version mismatch (409)');
  });

  it('uses whichever part exists, else the fallback; omits non-numeric status', () => {
    expect(formatAboutProblem({ title: 'Bad' }, 'Fallback')).toBe('Bad');
    expect(formatAboutProblem({ detail: 'Broken' }, 'Fallback')).toBe('Broken');
    expect(formatAboutProblem({ title: '  ', detail: '' }, 'Fallback')).toBe('Fallback');
    expect(formatAboutProblem({ title: 'Bad' }, 'Fallback')).toBe('Bad');
    expect(formatAboutProblem({ title: 'Bad', status: undefined }, 'Fallback')).toBe('Bad');
  });

  it('reads the problem message from an RTK Query error', () => {
    const error = problemError(422, { title: 'Invalid', detail: 'Bad body', status: 422 });
    expect(aboutProblemMessage(error, 'Fallback')).toBe('Invalid: Bad body (422)');
    expect(aboutProblemMessage({ message: 'offline' }, 'Fallback')).toBe('offline');
    expect(aboutProblemMessage(null, 'Fallback')).toBe('Fallback');
  });

  it('appends the stale-version hint only for 409', () => {
    const stale = problemError(409, { title: 'Conflict', status: 409 });
    expect(aboutSaveErrorMessage(stale, 'Fallback', 'Reload and retry')).toBe(
      'Conflict (409) — Reload and retry'
    );
    const validation = problemError(422, { title: 'Invalid', status: 422 });
    expect(aboutSaveErrorMessage(validation, 'Fallback', 'Reload and retry')).toBe('Invalid (422)');
  });

  it('uses the outer status for a 409 body without status', () => {
    const stale = { status: 409, data: { title: 'Conflict' } };
    expect(aboutSaveErrorMessage(stale, 'Fallback', 'Reload and retry')).toBe(
      'Conflict (409) — Reload and retry'
    );
  });

  it('falls back to localized 400/403/409 status copy when the body is empty', () => {
    expect(formatAboutProblem({ status: 400 }, 'Fallback')).toBe(
      `${i18n.t('errors.validation')} (400)`
    );
    expect(formatAboutProblem({ status: 403 }, 'Fallback')).toBe(
      `${i18n.t('errors.permissionDenied')} (403)`
    );
    expect(formatAboutProblem({ status: 409 }, 'Fallback')).toBe(
      `${i18n.t('errors.conflict')} (409)`
    );
    expect(aboutProblemMessage({ status: 401, data: {} }, 'Fallback')).toBe(
      `${i18n.t('errors.unauthorized')} (401)`
    );
  });
});

describe('logAboutRequestFailure', () => {
  it('logs label, status and x-request-id from the response meta', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const error = problemError(409, { title: 'Conflict', status: 409 }, 'req-409');
    logAboutRequestFailure('about save', error);
    expect(spy).toHaveBeenCalledWith('[AdminAbout] about save failed', {
      status: 409,
      requestId: 'req-409',
    });
    spy.mockRestore();
  });

  it('logs the outer status when the 409 body has no status field', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    logAboutRequestFailure('about save', { status: 409, data: { title: 'Conflict' } });
    expect(spy).toHaveBeenCalledWith('[AdminAbout] about save failed', {
      status: 409,
      requestId: undefined,
    });
    spy.mockRestore();
  });

  it('falls back to requestId carried on the error and logs undefined otherwise', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    logAboutRequestFailure('about load', { status: 500, requestId: 'req-direct' });
    expect(spy).toHaveBeenCalledWith('[AdminAbout] about load failed', {
      status: 500,
      requestId: 'req-direct',
    });
    logAboutRequestFailure('about load', null);
    expect(spy).toHaveBeenLastCalledWith('[AdminAbout] about load failed', {
      status: undefined,
      requestId: undefined,
    });
    spy.mockRestore();
  });
});

describe('aboutContentViolation', () => {
  const violationOf = (doc: unknown) => {
    const parsed = AboutContentSchema.safeParse(doc);
    if (parsed.success) throw new Error('expected schema failure');
    return aboutContentViolation(parsed.error);
  };

  it('maps each document field to its i18n key', () => {
    expect(violationOf({ ...CONTENT, fullName: 'A' })).toEqual({ key: 'aboutNameRequired' });
    expect(violationOf({ ...CONTENT, descriptions: [{ en: '', ru: 'ok' }] })).toEqual({
      key: 'aboutParagraphEmpty',
    });
    expect(violationOf({ ...CONTENT, stats: { aboutStatYears: { en: '', ru: 'ok' } } })).toEqual({
      key: 'aboutStatRequired',
    });
    expect(violationOf({ ...CONTENT, statLabels: { custom: { en: '', ru: 'ok' } } })).toEqual({
      key: 'aboutStatRequired',
    });
    expect(violationOf({ ...CONTENT, ctaLabel: { en: '', ru: 'ok' } })).toEqual({
      key: 'aboutCtaRequired',
    });
    expect(violationOf({ ...CONTENT, portrait: '' })).toEqual({
      key: 'adminAboutPortraitSaveError',
    });
  });

  it('falls back to aboutSaveError for stack and empty issue lists', () => {
    expect(violationOf({ ...CONTENT, stack: ['Bad Key'] })).toEqual({ key: 'aboutSaveError' });
    expect(aboutContentViolation(new ZodError([]))).toEqual({ key: 'aboutSaveError' });
  });
});
