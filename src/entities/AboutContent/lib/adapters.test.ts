import { describe, expect, it } from 'vitest';
import type { PublicAboutDto } from '@/shared/api';

import { adaptAboutContent } from './adapters';

const DTO: PublicAboutDto = {
  fullName: 'Konstantine',
  descriptions: [{ en: 'Hello', ru: 'Привет' }],
  stats: { aboutStatYears: { en: '5+', ru: '5+' } },
  statLabels: { custom: { en: 'Custom', ru: 'Кастом' } },
  ctaLabel: { en: 'Hire me', ru: 'Наймите меня' },
  portrait: '/media/portrait.webp',
  stack: ['react', 'typescript'],
};

describe('AboutContent adapter', () => {
  it('maps a public DTO to the domain document without updatedAt', () => {
    const content = adaptAboutContent(DTO);
    expect(content).toEqual({
      fullName: 'Konstantine',
      descriptions: [{ en: 'Hello', ru: 'Привет' }],
      stats: { aboutStatYears: { en: '5+', ru: '5+' } },
      statLabels: { custom: { en: 'Custom', ru: 'Кастом' } },
      ctaLabel: { en: 'Hire me', ru: 'Наймите меня' },
      portrait: '/media/portrait.webp',
      stack: ['react', 'typescript'],
    });
    expect(content).not.toHaveProperty('updatedAt');
  });

  it('returns null for null or undefined (no seed fallback)', () => {
    expect(adaptAboutContent(null)).toBeNull();
    expect(adaptAboutContent(undefined)).toBeNull();
  });

  it('maps an absent stack to an empty array (D9)', () => {
    const { stack: _stack, ...withoutStack } = DTO;
    void _stack;
    expect(adaptAboutContent(withoutStack)?.stack).toEqual([]);
  });

  it('keeps explicit empty arrays and null ctaLabel', () => {
    const content = adaptAboutContent({ ...DTO, stack: [], ctaLabel: null });
    expect(content?.stack).toEqual([]);
    expect(content?.ctaLabel).toBeNull();
  });

  it('tolerates missing/optional fields without seeding defaults', () => {
    const content = adaptAboutContent({} as PublicAboutDto);
    expect(content).toEqual({
      fullName: '',
      descriptions: [],
      stats: {},
      ctaLabel: null,
      stack: [],
    });
    expect(content).not.toHaveProperty('portrait');
    expect(content).not.toHaveProperty('statLabels');
    expect(content).not.toHaveProperty('updatedAt');
  });

  it('reads as empty-safe when descriptions/stats/statLabels contain empty values', () => {
    const content = adaptAboutContent({
      fullName: 'A',
      descriptions: [null, undefined, { en: 1, ru: null }],
      stats: null,
      statLabels: null,
      ctaLabel: null,
      portrait: undefined,
      stack: undefined,
    } as unknown as PublicAboutDto);
    expect(content).toEqual({
      fullName: 'A',
      descriptions: [{ en: '', ru: '' }],
      stats: {},
      statLabels: {},
      ctaLabel: null,
      stack: [],
    });
  });
});
