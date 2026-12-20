// selectAboutContent (E2 §4.6) — nullable server-backed read model selector.

import { describe, expect, it } from 'vitest';

import type { AboutContent } from '@/entities/AboutContent';
import { selectAboutContent } from './selectors';

const DOC: AboutContent = {
  fullName: 'Ada',
  descriptions: [],
  stats: {},
  ctaLabel: null,
  stack: [],
};

describe('selectAboutContent', () => {
  it('returns null when nothing is loaded or the key is absent', () => {
    expect(selectAboutContent({ aboutContent: null })).toBeNull();
    expect(
      selectAboutContent({} as unknown as Parameters<typeof selectAboutContent>[0])
    ).toBeNull();
  });

  it('returns the stored document', () => {
    expect(selectAboutContent({ aboutContent: DOC })).toBe(DOC);
  });
});
