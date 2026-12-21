/* eslint-disable no-script-url */
// Contact request helpers tests (E2 §4.5).

import { ContactContentSchema, type ContactContent } from '@/entities/ContactContent';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { i18n } from '@/shared/lib/i18n';

import {
  contactContentViolation,
  contactProblemMessage,
  createEmptyContactContent,
  formatContactProblem,
  logContactRequestFailure,
  toContactContentDto,
} from './contactRequests';

const DOC: ContactContent = {
  email: 'owner@example.com',
  texts: {
    contactDescription: { en: 'Say hi', ru: 'Привет' },
  },
  formTexts: {
    contactFormSent: { en: 'Sent', ru: 'Отправлено' },
  },
  socialLinks: {
    github: { name: 'GitHub', href: 'https://github.com/example' },
    site: { name: 'Site', href: 'http://example.com' },
    mail: { name: 'Mail', href: 'mailto:owner@example.com' },
    phone: { name: 'Phone', href: 'tel:+15551234567' },
  },
};

describe('createEmptyContactContent', () => {
  it('returns a blank document (email and empty records, never the seed)', () => {
    expect(createEmptyContactContent()).toEqual({
      email: '',
      texts: {},
      formTexts: {},
      socialLinks: {},
    });
  });

  it('returns a fresh object each call', () => {
    const a = createEmptyContactContent();
    const b = createEmptyContactContent();
    expect(a).not.toBe(b);
    expect(a.texts).not.toBe(b.texts);
    expect(a.formTexts).not.toBe(b.formTexts);
    expect(a.socialLinks).not.toBe(b.socialLinks);
  });
});

describe('toContactContentDto', () => {
  it('maps the full domain document to the flat wire DTO', () => {
    const dto = toContactContentDto(DOC);

    expect(dto).toEqual({
      email: 'owner@example.com',
      texts: { contactDescription: { en: 'Say hi', ru: 'Привет' } },
      formTexts: { contactFormSent: { en: 'Sent', ru: 'Отправлено' } },
      socialLinks: {
        github: { name: 'GitHub', href: 'https://github.com/example' },
        site: { name: 'Site', href: 'http://example.com' },
        mail: { name: 'Mail', href: 'mailto:owner@example.com' },
        phone: { name: 'Phone', href: 'tel:+15551234567' },
      },
    });
    expect(dto).not.toHaveProperty('v');
    expect(dto).not.toHaveProperty('content');
  });

  it('does not share table references with the domain document', () => {
    const dto = toContactContentDto(DOC);
    expect(dto.texts).not.toBe(DOC.texts);
    expect(dto.texts.contactDescription).not.toBe(DOC.texts.contactDescription);
    expect(dto.formTexts).not.toBe(DOC.formTexts);
    expect(dto.socialLinks).not.toBe(DOC.socialLinks);
  });

  it('drops unsafe social links defensively and keeps safe schemes', () => {
    const dto = toContactContentDto({
      ...DOC,
      socialLinks: {
        https: { name: 'HTTPS', href: 'https://example.com' },
        http: { name: 'HTTP', href: 'http://example.com' },
        mail: { name: 'Mail', href: 'mailto:hi@example.com' },
        phone: { name: 'Phone', href: 'tel:+15551234567' },
        script: { name: 'Script', href: 'javascript:alert(1)' },
        data: { name: 'Data', href: 'data:text/html,<script>alert(1)</script>' },
        ftp: { name: 'FTP', href: 'ftp://example.com' },
        relative: { name: 'Relative', href: '/internal' },
      },
    });

    expect(Object.keys(dto.socialLinks).sort()).toEqual(['http', 'https', 'mail', 'phone']);
    expect(dto.socialLinks.script).toBeUndefined();
    expect(dto.socialLinks.data).toBeUndefined();
    expect(dto.socialLinks.ftp).toBeUndefined();
    expect(dto.socialLinks.relative).toBeUndefined();
  });
});

describe('formatContactProblem', () => {
  it('joins title, detail and numeric status', () => {
    expect(
      formatContactProblem({ title: 'Conflict', detail: 'Row exists', status: 409 }, 'fallback')
    ).toBe('Conflict: Row exists (409)');
  });

  it('uses title or detail alone and appends status when present', () => {
    expect(formatContactProblem({ title: 'Conflict' }, 'fallback')).toBe('Conflict');
    expect(formatContactProblem({ detail: 'Row exists', status: 409 }, 'fallback')).toBe(
      'Row exists (409)'
    );
  });

  it('falls back when no readable title/detail is present', () => {
    expect(formatContactProblem({}, 'contactSaveError')).toBe('contactSaveError');
    expect(formatContactProblem({ title: '   ', status: 500 }, 'contactSaveError')).toBe(
      'contactSaveError (500)'
    );
  });

  it('falls back to localized 400/403/409 status copy for empty bodies', () => {
    expect(formatContactProblem({ status: 400 }, 'contactSaveError')).toBe(
      `${i18n.t('errors.validation')} (400)`
    );
    expect(formatContactProblem({ status: 403 }, 'contactSaveError')).toBe(
      `${i18n.t('errors.permissionDenied')} (403)`
    );
    expect(formatContactProblem({ status: 409 }, 'contactSaveError')).toBe(
      `${i18n.t('errors.conflict')} (409)`
    );
  });
});

describe('contactProblemMessage', () => {
  it('extracts RFC 7807 data from an RTK Query error', () => {
    const error = {
      status: 400,
      data: { title: 'Bad request', detail: 'Invalid email', status: 400 },
    };
    expect(contactProblemMessage(error, 'contactSaveError')).toBe(
      'Bad request: Invalid email (400)'
    );
  });

  it('uses the fallback for an unreadable error payload', () => {
    expect(contactProblemMessage({}, 'contactSaveError')).toBe('contactSaveError');
  });
});

describe('contactContentViolation', () => {
  const invalid = (doc: unknown) => {
    const result = ContactContentSchema.safeParse(doc);
    if (result.success) throw new Error('expected an invalid document');
    return result.error;
  };

  it('maps an empty or malformed email to contactEmailInvalid', () => {
    expect(contactContentViolation(invalid({ ...DOC, email: '' }))).toEqual({
      key: 'contactEmailInvalid',
    });
    expect(contactContentViolation(invalid({ ...DOC, email: 'nope' }))).toEqual({
      key: 'contactEmailInvalid',
    });
  });

  it('maps a too-long localized value with its table cap', () => {
    expect(
      contactContentViolation(
        invalid({
          ...DOC,
          texts: { contactDescription: { en: 'x'.repeat(601), ru: 'ok' } },
        })
      )
    ).toEqual({ key: 'adminContactRowValueMax', options: { max: 600 } });
    expect(
      contactContentViolation(
        invalid({
          ...DOC,
          formTexts: { contactFormSent: { en: 'ok', ru: 'y'.repeat(121) } },
        })
      )
    ).toEqual({ key: 'adminContactRowValueMax', options: { max: 120 } });
  });

  it('maps an unsafe social href to adminContactSocialUrlInvalid', () => {
    expect(
      contactContentViolation(
        invalid({
          ...DOC,
          socialLinks: { bad: { name: 'Bad', href: 'javascript:alert(1)' } },
        })
      )
    ).toEqual({ key: 'adminContactSocialUrlInvalid' });
  });

  it('maps an over-long social name with SOCIAL_NAME_MAX', () => {
    expect(
      contactContentViolation(
        invalid({
          ...DOC,
          socialLinks: { site: { name: 'n'.repeat(49), href: 'https://example.com' } },
        })
      )
    ).toEqual({ key: 'adminContactSocialNameMax', options: { max: 48 } });
  });

  it('falls back to contactSaveError when the root shape is invalid', () => {
    expect(contactContentViolation(invalid(null))).toEqual({ key: 'contactSaveError' });
  });
});

describe('logContactRequestFailure', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('logs status and the x-request-id header from error.meta.response', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const error = {
      status: 409,
      data: { title: 'Conflict', detail: 'Row exists', status: 409 },
      meta: {
        response: new Response(null, {
          status: 409,
          headers: { 'x-request-id': 'req-log-1' },
        }),
      },
    };

    logContactRequestFailure('texts row save', error);

    expect(errorSpy).toHaveBeenCalledWith('[AdminContact] texts row save failed', {
      status: 409,
      requestId: 'req-log-1',
    });
  });

  it('accepts a requestId carried directly on the error', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const error = {
      status: 422,
      data: { title: 'Invalid', status: 422 },
      requestId: 'req-direct-1',
    };

    logContactRequestFailure('contact email update', error);

    expect(errorSpy).toHaveBeenCalledWith('[AdminContact] contact email update failed', {
      status: 422,
      requestId: 'req-direct-1',
    });
  });

  it('logs undefined requestId when no header is present', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    logContactRequestFailure('social row save', {
      status: 500,
      data: { status: 500 },
    });

    expect(errorSpy).toHaveBeenCalledWith('[AdminContact] social row save failed', {
      status: 500,
      requestId: undefined,
    });
  });
});
