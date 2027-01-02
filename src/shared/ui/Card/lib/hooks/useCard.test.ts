import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useCard } from './useCard';
import { CARD_CONSTANTS } from '../../model/constants';
import type { CardOwnProps } from '../../model/types';

describe('useCard', () => {
  it('returns default values from CARD_CONSTANTS with no props', () => {
    const { result } = renderHook(() => useCard({}));
    expect(result.current.safeVariant).toBe(CARD_CONSTANTS.DEFAULT_VARIANT);
    expect(result.current.safeSize).toBe(CARD_CONSTANTS.DEFAULT_SIZE);
    expect(result.current.safeRadius).toBe(CARD_CONSTANTS.DEFAULT_RADIUS);
  });

  it('returns custom variant', () => {
    const { result } = renderHook(() => useCard({ variant: 'skill' }));
    expect(result.current.safeVariant).toBe('skill');
  });

  it('returns custom size', () => {
    const { result } = renderHook(() => useCard({ size: 'large' }));
    expect(result.current.safeSize).toBe('large');
  });

  it('returns custom radius', () => {
    const { result } = renderHook(() => useCard({ radius: 'rounded2xl' }));
    expect(result.current.safeRadius).toBe('rounded2xl');
  });

  it('warns for an invalid variant in development (warning path is exercised)', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubEnv('NODE_ENV', 'development');
    try {
      renderHook(() => useCard({ variant: 'invalid' as unknown as CardOwnProps['variant'] }));
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Invalid variant "invalid"'));
    } finally {
      warnSpy.mockRestore();
      vi.unstubAllEnvs();
    }
  });

  it('does not warn for valid defaults in development', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubEnv('NODE_ENV', 'development');
    try {
      renderHook(() => useCard({}));
      expect(warnSpy).not.toHaveBeenCalled();
    } finally {
      warnSpy.mockRestore();
      vi.unstubAllEnvs();
    }
  });
});
