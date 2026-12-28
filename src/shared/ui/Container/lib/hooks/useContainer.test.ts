import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useContainer } from './useContainer';
import type { ContainerHookProps, UseContainerReturn } from '../../model/types';

const createDefaultProps = (overrides: Partial<ContainerHookProps> = {}): ContainerHookProps => ({
  size: 'lg',
  centered: true,
  className: '',
  fullWidth: false,
  padding: 'md',
  ...overrides,
});

const expectDefaults = (result: UseContainerReturn): void => {
  expect(result.resolvedSize).toBe('lg');
  expect(result.resolvedPadding).toBe('md');
  expect(result.centered).toBe(true);
  expect(result.fullWidth).toBe(false);
  expect(result.className).toBe('');
  expect(result.dataAttrs).toEqual({
    'data-size': 'lg',
    'data-padding': 'md',
  });
};

describe('useContainer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  describe('defaults', () => {
    it('should return resolved defaults for the default props', () => {
      const { result } = renderHook(() => useContainer(createDefaultProps()));

      expectDefaults(result.current);
    });

    it('should return resolved defaults for an empty props object', () => {
      const { result } = renderHook(() => useContainer({}));

      expectDefaults(result.current);
    });

    it('should return resolved defaults when called without arguments', () => {
      const { result } = renderHook(() => useContainer());

      expectDefaults(result.current);
    });
  });

  describe('logical resolution', () => {
    it.each(['sm', 'md', 'lg', 'xl', 'full'] as const)('should resolve size="%s"', (size) => {
      const { result } = renderHook(() => useContainer(createDefaultProps({ size })));

      expect(result.current.resolvedSize).toBe(size);
      expect(result.current.dataAttrs['data-size']).toBe(size);
    });

    it.each(['none', 'sm', 'md', 'lg', 'xl'] as const)('should resolve padding="%s"', (padding) => {
      const { result } = renderHook(() => useContainer(createDefaultProps({ padding })));

      expect(result.current.resolvedPadding).toBe(padding);
      expect(result.current.dataAttrs['data-padding']).toBe(padding);
    });

    it('should return centered=true when centered=true', () => {
      const { result } = renderHook(() => useContainer(createDefaultProps({ centered: true })));

      expect(result.current.centered).toBe(true);
    });

    it('should return centered=false when centered=false', () => {
      const { result } = renderHook(() => useContainer(createDefaultProps({ centered: false })));

      expect(result.current.centered).toBe(false);
    });

    it('should return fullWidth=true and keep the resolved size when fullWidth=true', () => {
      const { result } = renderHook(() =>
        useContainer(createDefaultProps({ size: 'xl', fullWidth: true, padding: 'lg' }))
      );

      expect(result.current.fullWidth).toBe(true);
      expect(result.current.resolvedSize).toBe('xl');
      expect(result.current.resolvedPadding).toBe('lg');
    });

    it('should return fullWidth=false when fullWidth=false', () => {
      const { result } = renderHook(() => useContainer(createDefaultProps({ fullWidth: false })));

      expect(result.current.fullWidth).toBe(false);
    });

    it('should pass through the raw user className', () => {
      const { result } = renderHook(() =>
        useContainer(createDefaultProps({ className: 'my-custom-class' }))
      );

      expect(result.current.className).toBe('my-custom-class');
    });
  });

  describe('data attributes', () => {
    it('should return both typed data attributes simultaneously', () => {
      const { result } = renderHook(() =>
        useContainer(createDefaultProps({ size: 'sm', padding: 'lg' }))
      );

      expect(result.current.dataAttrs).toEqual({
        'data-size': 'sm',
        'data-padding': 'lg',
      });
    });
  });

  describe('invalid runtime values', () => {
    it('falls back to defaults without leaking undefined values', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { result } = renderHook(() =>
        useContainer(
          createDefaultProps({
            size: 'invalid' as ContainerHookProps['size'],
            padding: 'invalid' as ContainerHookProps['padding'],
          })
        )
      );

      expect(result.current.resolvedSize).toBe('lg');
      expect(result.current.resolvedPadding).toBe('md');
      expect(result.current.dataAttrs).toEqual({
        'data-size': 'lg',
        'data-padding': 'md',
      });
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
      expect(result.current.resolvedSize).toBe('lg');
      expect(result.current.resolvedPadding).toBe('md');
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
