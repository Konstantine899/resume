import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { validateAvatarProps } from './validateAvatarProps';

describe('validateAvatarProps', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

  beforeAll(() => {
    vi.stubEnv('NODE_ENV', 'development');
  });

  afterEach(() => {
    warn.mockClear();
  });

  afterAll(() => {
    vi.unstubAllEnvs();
    warn.mockRestore();
  });

  it('warns on invalid size', () => {
    validateAvatarProps({ size: 'xxl' } as never);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('invalid size'));
  });

  it('warns on invalid variant', () => {
    validateAvatarProps({ variant: 'triangle' } as never);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('invalid variant'));
  });

  it('does not warn on explicit empty alt (decorative)', () => {
    validateAvatarProps({ alt: '' });
    expect(warn).not.toHaveBeenCalled();
  });

  it('warns on whitespace-only alt', () => {
    validateAvatarProps({ alt: '   ' } as never);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('alt'));
  });

  it('warns on missing alt', () => {
    validateAvatarProps({} as never);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('alt'));
  });

  it('accepts boolean ReactNode fallback values', () => {
    validateAvatarProps({ alt: 'Valid', fallback: true } as never);
    validateAvatarProps({ alt: 'Valid', fallback: false } as never);
    expect(warn).not.toHaveBeenCalled();
  });

  it('warns on an invalid fallback type (symbol)', () => {
    validateAvatarProps({ alt: 'Valid', fallback: Symbol('bad') } as never);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('fallback'));
  });

  it('warns when showSkeleton is false but forceLoading is true', () => {
    validateAvatarProps({ showSkeleton: false, forceLoading: true } as never);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('showSkeleton'));
  });

  it('warns when glow/ring effects are used without heroStyle', () => {
    validateAvatarProps({ showGlow: true } as never);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('heroStyle'));
  });

  it('does not warn for valid props', () => {
    validateAvatarProps({ alt: 'Konstantin', size: 'md', variant: 'circle' } as never);
    expect(warn).not.toHaveBeenCalled();
  });

  it('accepts the portrait variant without warning', () => {
    validateAvatarProps({ alt: 'Portrait', size: 'lg', variant: 'portrait' } as never);
    expect(warn).not.toHaveBeenCalled();
  });

  it('accepts explicit empty alt as decorative across variants', () => {
    validateAvatarProps({ alt: '', variant: 'circle' } as never);
    validateAvatarProps({ alt: '', variant: 'square' } as never);
    validateAvatarProps({ alt: '', variant: 'portrait' } as never);
    expect(warn).not.toHaveBeenCalled();
  });
});
