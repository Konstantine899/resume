// src/shared/ui/Button/lib/utils/getAsChildElement.test.tsx

import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getAsChildElement } from './getAsChildElement';

describe('getAsChildElement', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('returns the single valid React element child', () => {
    const child = createElement('a', { href: '/about' });

    expect(getAsChildElement(child, 'Button')).toBe(child);
  });

  it('returns null and warns in development for text, multiple and empty children', () => {
    vi.stubEnv('NODE_ENV', 'development');
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(getAsChildElement('text', 'Button')).toBeNull();
    expect(getAsChildElement([createElement('a'), createElement('a')], 'Button')).toBeNull();
    expect(getAsChildElement(null, 'Button')).toBeNull();

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('[Button] asChild requires exactly one React element child')
    );
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('received a non-element child'));
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('received multiple children'));
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('received no children'));
  });

  it('returns null without warning in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(getAsChildElement('text', 'Button')).toBeNull();
    expect(warnSpy).not.toHaveBeenCalled();
  });
});
