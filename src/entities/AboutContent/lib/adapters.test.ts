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

  it('maps an absent stack to an empty array (D9)', () => {
    const { stack: _stack, ...withoutStack } = DTO;
    void _stack;
    expect(adaptAboutContent(withoutStack).stack).toEqual([]);
  });

  it('keeps explicit empty arrays and null ctaLabel', () => {
    const content = adaptAboutContent({ ...DTO, stack: [], ctaLabel: null });
    expect(content.stack).toEqual([]);
    expect(content.ctaLabel).toBeNull();
  });
});
