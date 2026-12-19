/* eslint-disable no-script-url */
import { describe, expect, it } from 'vitest';

import type { ContactContentDto } from '@/shared/api';

import { adaptContactContent } from './adapters';

const DTO: ContactContentDto = {
  email: 'me@example.com',
  texts: {
    contactDescription: { en: 'Say hi', ru: 'Привет' },
  },
  formTexts: {
    contactFormSent: { en: 'Sent', ru: 'Отправлено' },
  },
  socialLinks: {
    github: { name: 'GitHub', href: 'https://github.com/example' },
    site: { name: 'Site', href: 'http://example.com' },
    mail: { name: 'Mail', href: 'mailto:hi@example.com' },
    phone: { name: 'Phone', href: 'tel:+15551234567' },
  },
};

describe('ContactContent adapter', () => {
  it('maps a flat DTO to the domain document', () => {
    expect(adaptContactContent(DTO)).toEqual({
      email: 'me@example.com',
      texts: { contactDescription: { en: 'Say hi', ru: 'Привет' } },
      formTexts: { contactFormSent: { en: 'Sent', ru: 'Отправлено' } },
      socialLinks: {
        github: { name: 'GitHub', href: 'https://github.com/example' },
        site: { name: 'Site', href: 'http://example.com' },
        mail: { name: 'Mail', href: 'mailto:hi@example.com' },
        phone: { name: 'Phone', href: 'tel:+15551234567' },
      },
    });
  });

  it('returns null for null and undefined without seeding', () => {
    expect(adaptContactContent(null)).toBeNull();
    expect(adaptContactContent(undefined)).toBeNull();
  });

  it('maps an empty server document to an empty document (no seed)', () => {
    expect(adaptContactContent({ email: '', texts: {}, formTexts: {}, socialLinks: {} })).toEqual({
      email: '',
      texts: {},
      formTexts: {},
      socialLinks: {},
    });
  });

  it('is null-safe for missing/null fields', () => {
    const sparse = {
      email: undefined,
      texts: null,
      formTexts: null,
      socialLinks: null,
    } as unknown as ContactContentDto;

    expect(adaptContactContent(sparse)).toEqual({
      email: '',
      texts: {},
      formTexts: {},
      socialLinks: {},
    });
  });

  it('filters unsafe social links and keeps http(s), mailto and tel', () => {
    const adapted = adaptContactContent({
      ...DTO,
      socialLinks: {
        https: { name: 'HTTPS', href: '  https://github.com/x  ' },
        http: { name: 'HTTP', href: 'http://example.com' },
        mail: { name: 'Mail', href: 'mailto:hi@example.com' },
        phone: { name: 'Phone', href: 'tel:+15551234567' },
        script: { name: 'Script', href: 'javascript:alert(1)' },
        data: { name: 'Data', href: 'data:text/html,<script>alert(1)</script>' },
        ftp: { name: 'FTP', href: 'ftp://example.com/file' },
        relative: { name: 'Relative', href: '/internal' },
      },
    });

    expect(adapted?.socialLinks).toEqual({
      https: { name: 'HTTPS', href: 'https://github.com/x' },
      http: { name: 'HTTP', href: 'http://example.com' },
      mail: { name: 'Mail', href: 'mailto:hi@example.com' },
      phone: { name: 'Phone', href: 'tel:+15551234567' },
    });
  });

  it('falls back to the row key when a social name is blank', () => {
    const adapted = adaptContactContent({
      ...DTO,
      socialLinks: { github: { name: '   ', href: 'https://github.com/x' } },
    });
    expect(adapted?.socialLinks.github).toEqual({
      name: 'github',
      href: 'https://github.com/x',
    });
  });

  it('does not share object references with the DTO', () => {
    const adapted = adaptContactContent(DTO);
    expect(adapted?.texts).not.toBe(DTO.texts);
    expect(adapted?.texts.contactDescription).not.toBe(DTO.texts.contactDescription);
    expect(adapted?.formTexts).not.toBe(DTO.formTexts);
    expect(adapted?.socialLinks).not.toBe(DTO.socialLinks);
  });
});
