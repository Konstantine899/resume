// Schema tests (TDD red → green, plan Contact CRUD §7 + §5 flat document).
// Expected values are independent literals — never recomputed the way
// the implementation computes them.

/* eslint-disable no-script-url */

import { describe, expect, it } from 'vitest';

import * as schemaModule from './schema';
import { ContactContentSchema, ContactFormDataSchema } from './schema';
import type { ContactContent } from '../types/types';

const VALID: ContactContent = {
  email: 'kostay375298918971@gmail.com',
  texts: {
    contactDescription: { en: 'Always open to new projects.', ru: 'Всегда открыт к проектам.' },
    responseTimeHint: { en: 'I reply within 24 hours', ru: 'Отвечаю в течение 24 часов' },
    nameField: { en: 'Name', ru: 'Имя' },
    email: { en: 'Email', ru: 'Почта' },
    message: { en: 'Message', ru: 'Сообщение' },
    namePlaceholder: { en: 'your name', ru: 'ваше имя' },
    emailPlaceholder: { en: 'you@example.com', ru: 'you@example.com' },
    messagePlaceholder: { en: 'tell me about the project', ru: 'расскажите о проекте' },
    sendMessage: { en: 'Send Message', ru: 'Отправить' },
    sending: { en: 'Sending...', ru: 'Отправка...' },
  },
  formTexts: {
    contactFormRequired: { en: 'All fields are required', ru: 'Все поля обязательны' },
    contactFormSent: { en: 'Message sent!', ru: 'Сообщение отправлено!' },
    contactFormError: { en: 'Failed to send.', ru: 'Не удалось отправить.' },
    contactFormConfigError: { en: 'Config incomplete', ru: 'Конфиг неполный' },
  },
  socialLinks: {
    github: { name: 'GitHub', href: 'https://github.com/konstantin-atroshchenko' },
  },
};

/** Clone with one texts-key overridden, keeping VALID readable at call sites. */
const withText = (key: string, en: string): ContactContent => {
  const texts = { ...VALID.texts };
  // noUncheckedIndexedAccess: the open record indexes as `| undefined`.
  const current = texts[key] as { en: string; ru: string };
  texts[key] = { ...current, en };
  return { ...VALID, texts };
};

describe('ContactContentSchema', () => {
  it('accepts a valid document', () => {
    expect(ContactContentSchema.safeParse(VALID).success).toBe(true);
  });

  it('output is assignable to ContactContent (contract compatibility)', () => {
    const parsed = ContactContentSchema.parse(VALID);
    const typed: ContactContent = parsed;
    expect(typed.email).toBe('kostay375298918971@gmail.com');
  });

  it('rejects a missing email', () => {
    expect(ContactContentSchema.safeParse({ ...VALID, email: '' }).success).toBe(false);
  });

  it('rejects an email without a valid format', () => {
    expect(ContactContentSchema.safeParse({ ...VALID, email: 'not-an-email' }).success).toBe(false);
  });

  it('trims surrounding whitespace before the format check', () => {
    const parsed = ContactContentSchema.safeParse({ ...VALID, email: '  a@b.co  ' });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.email).toBe('a@b.co');
  });

  it('rejects an empty locale in texts', () => {
    expect(ContactContentSchema.safeParse(withText('nameField', '')).success).toBe(false);
  });

  it('rejects contactDescription over 600 chars per locale', () => {
    expect(
      ContactContentSchema.safeParse(withText('contactDescription', 'x'.repeat(601))).success
    ).toBe(false);
  });

  it('accepts contactDescription at the 600-char boundary', () => {
    expect(
      ContactContentSchema.safeParse(withText('contactDescription', 'x'.repeat(600))).success
    ).toBe(true);
  });

  it('rejects a non-description text over the legacy 120 cap (uniform 600 cap, R-1)', () => {
    // contact-rows-crud R-1: the open record has ONE cap per table — the
    // old per-key 120 cap for non-description rows is relaxed to 600.
    expect(ContactContentSchema.safeParse(withText('sendMessage', 'x'.repeat(121))).success).toBe(
      true
    );
  });

  it('accepts a non-description text at the 120-char boundary', () => {
    expect(ContactContentSchema.safeParse(withText('sendMessage', 'x'.repeat(120))).success).toBe(
      true
    );
  });

  it('accepts a document with a deleted texts row (row-delete is a valid op, R-1)', () => {
    const texts = { ...VALID.texts };
    Reflect.deleteProperty(texts, 'sending');
    expect(ContactContentSchema.safeParse({ ...VALID, texts }).success).toBe(true);
  });

  it('keeps a custom added texts row in the parsed output (row-add, R-1)', () => {
    const parsed = ContactContentSchema.safeParse({
      ...VALID,
      texts: { ...VALID.texts, customRow: { en: 'Hello', ru: 'Привет' } },
    });
    expect(parsed.success).toBe(true);
    if (parsed.success)
      expect(parsed.data.texts['customRow']).toEqual({ en: 'Hello', ru: 'Привет' });
  });

  it('rejects a non-slug row key', () => {
    const texts = { ...VALID.texts, 'bad key!': { en: 'Hello', ru: 'Привет' } };
    expect(ContactContentSchema.safeParse({ ...VALID, texts }).success).toBe(false);
  });

  it('rejects an empty locale in formTexts', () => {
    const bad = {
      ...VALID,
      formTexts: { ...VALID.formTexts, contactFormSent: { en: 'Sent!', ru: '' } },
    };
    expect(ContactContentSchema.safeParse(bad).success).toBe(false);
  });

  it('rejects a formText over 120 chars per locale', () => {
    const bad = {
      ...VALID,
      formTexts: { ...VALID.formTexts, contactFormError: { en: 'x'.repeat(121), ru: 'Ошибка' } },
    };
    expect(ContactContentSchema.safeParse(bad).success).toBe(false);
  });

  it('accepts a document with a deleted formTexts row (row-delete is a valid op, R-1)', () => {
    const formTexts = { ...VALID.formTexts };
    Reflect.deleteProperty(formTexts, 'contactFormConfigError');
    expect(ContactContentSchema.safeParse({ ...VALID, formTexts }).success).toBe(true);
  });
});

describe('socialLinks (contact-social-crud R-1/S9, E2 §4.5)', () => {
  it('accepts a document with socialLinks', () => {
    expect(ContactContentSchema.safeParse(VALID).success).toBe(true);
  });

  it('keeps a social row in the parsed output (known record, not stripped)', () => {
    const parsed = ContactContentSchema.parse(VALID);
    expect(parsed.socialLinks.github).toEqual({
      name: 'GitHub',
      href: 'https://github.com/konstantin-atroshchenko',
    });
  });

  it('rejects a document WITHOUT socialLinks (legacy upgrade lives in the read-path)', () => {
    const { socialLinks, ...legacy } = VALID;
    expect(socialLinks).toBeDefined();
    expect(ContactContentSchema.safeParse(legacy).success).toBe(false);
  });

  it('accepts an explicitly emptied socials table (row-delete is a valid op)', () => {
    expect(ContactContentSchema.safeParse({ ...VALID, socialLinks: {} }).success).toBe(true);
  });

  it.each([
    'http://github.com/x',
    'https://github.com/x',
    'mailto:hi@example.com',
    'tel:+15551234567',
  ])('accepts a safe scheme href: %s', (href) => {
    const doc = {
      ...VALID,
      socialLinks: { github: { name: 'GitHub', href } },
    };
    expect(ContactContentSchema.safeParse(doc).success).toBe(true);
  });

  it('rejects a non-URL href', () => {
    const doc = {
      ...VALID,
      socialLinks: { github: { name: 'GitHub', href: 'github.com/x' } },
    };
    expect(ContactContentSchema.safeParse(doc).success).toBe(false);
  });

  it.each([
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'ftp://example.com/file',
    '/relative/path',
    '//protocol-relative.example',
  ])('rejects an unsafe social href: %s', (href) => {
    const doc = {
      ...VALID,
      socialLinks: { github: { name: 'GitHub', href } },
    };
    expect(ContactContentSchema.safeParse(doc).success).toBe(false);
  });

  it('rejects an empty social name', () => {
    const doc = { ...VALID, socialLinks: { github: { name: '  ', href: 'https://g.io' } } };
    expect(ContactContentSchema.safeParse(doc).success).toBe(false);
  });

  it('rejects a social name over 48 chars', () => {
    const doc = {
      ...VALID,
      socialLinks: { github: { name: 'x'.repeat(49), href: 'https://g.io' } },
    };
    expect(ContactContentSchema.safeParse(doc).success).toBe(false);
  });

  it('rejects a non-slug social key', () => {
    const doc = {
      ...VALID,
      socialLinks: { 'Bad key!': { name: 'G', href: 'https://g.io' } },
    };
    expect(ContactContentSchema.safeParse(doc).success).toBe(false);
  });
});

describe('ContactFormDataSchema (Create, §7)', () => {
  it('accepts a valid submission', () => {
    const data = { name: 'Konstantin', email: 'a@b.co', message: 'Hello there, hiring you!' };
    expect(ContactFormDataSchema.safeParse(data).success).toBe(true);
  });

  it('rejects a name shorter than 2 chars after trim', () => {
    const data = { name: ' K ', email: 'a@b.co', message: 'Hello there, hiring you!' };
    expect(ContactFormDataSchema.safeParse(data).success).toBe(false);
  });

  it('rejects a name longer than 80 chars', () => {
    const data = { name: 'x'.repeat(81), email: 'a@b.co', message: 'Hello there, hiring you!' };
    expect(ContactFormDataSchema.safeParse(data).success).toBe(false);
  });

  it('rejects an invalid email', () => {
    const data = { name: 'Konstantin', email: 'nope', message: 'Hello there, hiring you!' };
    expect(ContactFormDataSchema.safeParse(data).success).toBe(false);
  });

  it('rejects a message under 10 chars (owner-approved spam floor)', () => {
    const data = { name: 'Konstantin', email: 'a@b.co', message: 'hi' };
    expect(ContactFormDataSchema.safeParse(data).success).toBe(false);
  });

  it('rejects a message over 2000 chars', () => {
    const data = { name: 'Konstantin', email: 'a@b.co', message: 'x'.repeat(2001) };
    expect(ContactFormDataSchema.safeParse(data).success).toBe(false);
  });

  it('rejects missing fields', () => {
    expect(ContactFormDataSchema.safeParse({ name: '', email: '', message: '' }).success).toBe(
      false
    );
  });
});

describe('flat document contract (E2 §4.5)', () => {
  it('parses to exactly the four flat fields (no envelope)', () => {
    const parsed = ContactContentSchema.parse(VALID);
    expect(Object.keys(parsed).sort()).toEqual(['email', 'formTexts', 'socialLinks', 'texts']);
  });

  it('does not expose the legacy envelope schema or isHttpsUrl helper', () => {
    expect(schemaModule).not.toHaveProperty('ContactContentEnvelopeSchema');
    expect(schemaModule).not.toHaveProperty('isHttpsUrl');
    expect(ContactContentSchema.safeParse({ v: 1, content: VALID }).success).toBe(false);
  });
});
