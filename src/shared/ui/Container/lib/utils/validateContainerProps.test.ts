import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  isContainerPadding,
  isContainerSize,
  validateContainerProps,
} from './validateContainerProps';

describe('validateContainerProps', () => {
  let consoleWarnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'development');
    consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleWarnSpy.mockRestore();
    vi.unstubAllEnvs();
  });

  it('does not warn for valid size and padding', () => {
    validateContainerProps('lg', 'md');
    expect(consoleWarnSpy).not.toHaveBeenCalled();
  });

  it('warns for an invalid size with valid options', () => {
    validateContainerProps('invalid', 'md');
    expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    expect(consoleWarnSpy).toHaveBeenCalledWith(
      'Container: invalid size "invalid". Valid sizes: sm, md, lg, xl, full'
    );
  });

  it('warns for an invalid padding with valid options', () => {
    validateContainerProps('md', 'huge');
    expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    expect(consoleWarnSpy).toHaveBeenCalledWith(
      'Container: invalid padding "huge". Valid values: none, sm, md, lg, xl'
    );
  });

  it('warns for both invalid size and padding', () => {
    validateContainerProps('invalid', 'huge');
    expect(consoleWarnSpy).toHaveBeenCalledTimes(2);
  });

  it('safely warns for non-string runtime values without throwing', () => {
    expect(() => validateContainerProps(undefined, null)).not.toThrow();
    expect(consoleWarnSpy).toHaveBeenCalledTimes(2);
    expect(consoleWarnSpy).toHaveBeenCalledWith(
      expect.stringContaining('Container: invalid size "undefined"')
    );
    expect(consoleWarnSpy).toHaveBeenCalledWith(
      expect.stringContaining('Container: invalid padding "null"')
    );
  });

  it('is silent in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    validateContainerProps('invalid', 'huge');
    expect(consoleWarnSpy).not.toHaveBeenCalled();
  });

  it('type guards accept only known runtime values', () => {
    expect(isContainerSize('sm')).toBe(true);
    expect(isContainerSize('invalid')).toBe(false);
    expect(isContainerSize(undefined)).toBe(false);
    expect(isContainerSize(42)).toBe(false);

    expect(isContainerPadding('none')).toBe(true);
    expect(isContainerPadding('invalid')).toBe(false);
    expect(isContainerPadding(null)).toBe(false);
  });
});
