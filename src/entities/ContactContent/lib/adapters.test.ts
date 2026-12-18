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
  },
};

describe('ContactContent adapter', () => {
  it('maps a flat DTO to the domain document', () => {
    expect(adaptContactContent(DTO)).toEqual({
      email: 'me@example.com',
      texts: { contactDescription: { en: 'Say hi', ru: 'Привет' } },
      formTexts: { contactFormSent: { en: 'Sent', ru: 'Отправлено' } },
      socialLinks: { github: { name: 'GitHub', href: 'https://github.com/example' } },
    });
  });

  it('returns null for null without seeding', () => {
    expect(adaptContactContent(null)).toBeNull();
  });

  it('does not share object references with the DTO', () => {
    const adapted = adaptContactContent(DTO);
    expect(adapted?.texts).not.toBe(DTO.texts);
    expect(adapted?.texts.contactDescription).not.toBe(DTO.texts.contactDescription);
    expect(adapted?.socialLinks).not.toBe(DTO.socialLinks);
  });
});
