import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveCssModuleKey } from '@/shared/lib/utils';
import { useContainer } from './useContainer';
import containerStyles from '../../ui/Container.module.scss';
import type { ContainerHookProps } from '../../model/types';

/** Fail loudly on missing CSS-module keys so class assertions can never be vacuous. */
const cls = (key: string): string => {
  const resolved = resolveCssModuleKey(containerStyles, key);
  if (!resolved) {
    throw new Error(`Missing CSS-module class for key "${key}"`);
  }
  return resolved;
};

const classTokens = (value: string): string[] => value.split(' ').filter(Boolean);

const createDefaultProps = (overrides: Partial<ContainerHookProps> = {}): ContainerHookProps => ({
  size: 'lg',
  centered: true,
  className: '',
  fullWidth: false,
  padding: 'md',
  ...overrides,
});

describe('useContainer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  describe('className computation', () => {
    it('should return resolved CSS-module classes for the default props', () => {
      const { result } = renderHook(() => useContainer(createDefaultProps()));

      expect(classTokens(result.current.containerClassName)).toEqual([
        cls('container'),
        cls('lg'),
        cls('padding-md'),
        cls('centered'),
      ]);
    });

    it.each(['sm', 'md', 'lg', 'xl', 'full'] as const)(
      'should return resolved size class for size="%s"',
      (size) => {
        const { result } = renderHook(() => useContainer(createDefaultProps({ size })));

        expect(classTokens(result.current.containerClassName)).toEqual([
          cls('container'),
          cls(size),
          cls('padding-md'),
          cls('centered'),
        ]);
      }
    );

    it.each(['none', 'sm', 'md', 'lg', 'xl'] as const)(
      'should return resolved padding class for padding="%s"',
      (padding) => {
        const { result } = renderHook(() => useContainer(createDefaultProps({ padding })));

        expect(result.current.containerClassName).toContain(cls(`padding-${padding}`));
      }
    );

    it('should include "centered" class when centered=true', () => {
      const { result } = renderHook(() => useContainer(createDefaultProps({ centered: true })));

      expect(result.current.containerClassName).toContain(cls('centered'));
    });

    it('should NOT include "centered" class when centered=false', () => {
      const { result } = renderHook(() => useContainer(createDefaultProps({ centered: false })));

      expect(result.current.containerClassName).not.toContain(cls('centered'));
      expect(classTokens(result.current.containerClassName)).toEqual([
        cls('container'),
        cls('lg'),
        cls('padding-md'),
      ]);
    });

    it('should include resolved fullWidth class and skip the size class when fullWidth=true', () => {
      const { result } = renderHook(() =>
        useContainer(createDefaultProps({ size: 'xl', fullWidth: true, padding: 'lg' }))
      );

      const tokens = classTokens(result.current.containerClassName);
      expect(tokens).toContain(cls('fullWidth'));
      expect(tokens).not.toContain(cls('xl'));
      expect(tokens).toContain(cls('padding-lg'));
    });

    it('should NOT include fullWidth class when fullWidth=false', () => {
      const { result } = renderHook(() => useContainer(createDefaultProps({ fullWidth: false })));

      expect(result.current.containerClassName).not.toContain(cls('fullWidth'));
    });

    it('should append the raw user className', () => {
      const { result } = renderHook(() =>
        useContainer(createDefaultProps({ className: 'my-custom-class' }))
      );

      expect(classTokens(result.current.containerClassName)).toContain('my-custom-class');
    });

    it('should keep padding when centered and fullWidth are both true', () => {
      const { result } = renderHook(() =>
        useContainer(createDefaultProps({ centered: true, fullWidth: true, size: 'sm' }))
      );

      const tokens = classTokens(result.current.containerClassName);
      expect(tokens).toContain(cls('fullWidth'));
      expect(tokens).toContain(cls('padding-md'));
      expect(tokens).toContain(cls('centered'));
      expect(tokens).not.toContain(cls('sm'));
    });
  });

  describe('data attributes', () => {
    it('should return data-size attribute', () => {
      const { result } = renderHook(() => useContainer(createDefaultProps({ size: 'xl' })));

      expect(result.current.dataAttrs['data-size']).toBe('xl');
    });

    it('should return data-padding attribute', () => {
      const { result } = renderHook(() => useContainer(createDefaultProps({ padding: 'none' })));

      expect(result.current.dataAttrs['data-padding']).toBe('none');
    });

    it('should return both data attributes simultaneously', () => {
      const { result } = renderHook(() =>
        useContainer(createDefaultProps({ size: 'sm', padding: 'lg' }))
      );

      expect(result.current.dataAttrs).toEqual({
        'data-size': 'sm',
        'data-padding': 'lg',
      });
    });
  });

  describe('style compatibility', () => {
    it('returns an empty style object and no CSS custom properties', () => {
      const { result } = renderHook(() =>
        useContainer(createDefaultProps({ size: 'xl', padding: 'lg' }))
      );

      expect(result.current.style).toEqual({});
      expect(result.current.style).not.toHaveProperty('--container-max-width');
      expect(result.current.style).not.toHaveProperty('--container-padding');
    });
  });

  describe('invalid runtime values', () => {
    it('falls back to defaults without leaking undefined classes or attributes', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { result } = renderHook(() =>
        useContainer(
          createDefaultProps({
            size: 'invalid' as ContainerHookProps['size'],
            padding: 'invalid' as ContainerHookProps['padding'],
          })
        )
      );

      expect(result.current.containerClassName).not.toContain('undefined');
      expect(result.current.dataAttrs).toEqual({
        'data-size': 'lg',
        'data-padding': 'md',
      });
      expect(classTokens(result.current.containerClassName)).toEqual([
        cls('container'),
        cls('lg'),
        cls('padding-md'),
        cls('centered'),
      ]);
    });

    it('does not warn in production and still falls back to defaults', () => {
      vi.stubEnv('NODE_ENV', 'production');
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      const { result } = renderHook(() =>
        useContainer(
          createDefaultProps({
            size: 'invalid' as ContainerHookProps['size'],
            padding: 'invalid' as ContainerHookProps['padding'],
          })
        )
      );

      expect(warnSpy).not.toHaveBeenCalled();
      expect(result.current.dataAttrs).toEqual({
        'data-size': 'lg',
        'data-padding': 'md',
      });
    });

    it('warns in development for invalid runtime values', () => {
      vi.stubEnv('NODE_ENV', 'development');
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      renderHook(() =>
        useContainer(
          createDefaultProps({
            size: 'invalid' as ContainerHookProps['size'],
            padding: 'invalid' as ContainerHookProps['padding'],
          })
        )
      );

      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('Container: invalid size "invalid"')
      );
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('Container: invalid padding "invalid"')
      );
    });
  });
});
