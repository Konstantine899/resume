import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { createElement, useState } from 'react';
import { useCopyCode } from './useCopyCode';

describe('useCopyCode', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  const createDeferred = <T = void>() => {
    let resolve!: (value: T | PromiseLike<T>) => void;
    let reject!: (reason?: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  };

  const flushMicrotasks = async (): Promise<void> => {
    await Promise.resolve();
    await Promise.resolve();
  };

  describe('handleCopy — Clipboard API success', () => {
    it('вызывает clipboard.writeText с codeText', () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText } });

      const { result } = renderHook(() => useCopyCode('const x = 10;'));
      act(() => {
        result.current.handleCopy();
      });

      expect(writeText).toHaveBeenCalledWith('const x = 10;');
    });

    it('устанавливает isCopied = true после успешного копирования', () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText } });

      const { result } = renderHook(() => useCopyCode('test'));
      act(() => {
        result.current.handleCopy();
      });

      return vi.waitFor(() => {
        expect(result.current.isCopied).toBe(true);
      });
    });

    it('сбрасывает isCopied = false через 2000ms', () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText } });

      const { result } = renderHook(() => useCopyCode('test'));
      act(() => {
        result.current.handleCopy();
      });

      return vi
        .waitFor(() => {
          expect(result.current.isCopied).toBe(true);
        })
        .then(() => {
          act(() => {
            vi.advanceTimersByTime(2000);
          });
          expect(result.current.isCopied).toBe(false);
        });
    });
  });

  describe('handleCopy — Clipboard API error', () => {
    it('устанавливает isError = true при ошибке clipboard', () => {
      const writeText = vi.fn().mockRejectedValue(new Error('Clipboard error'));
      Object.assign(navigator, { clipboard: { writeText } });

      const { result } = renderHook(() => useCopyCode('test'));
      act(() => {
        result.current.handleCopy();
      });

      return vi.waitFor(() => {
        expect(result.current.isError).toBe(true);
      });
    });

    it('не добавляет textarea в DOM (fallback с execCommand удалён)', () => {
      const writeText = vi.fn().mockRejectedValue(new Error('Clipboard error'));
      Object.assign(navigator, { clipboard: { writeText } });

      const { result } = renderHook(() => useCopyCode('test'));
      act(() => {
        result.current.handleCopy();
      });

      return vi
        .waitFor(() => {
          expect(result.current.isError).toBe(true);
        })
        .then(() => {
          // fallback не должен был создавать textarea
          const textareas = document.querySelectorAll('textarea');
          expect(textareas.length).toBe(0);
        });
    });
  });

  describe('handleCopy — Clipboard API недоступен', () => {
    it('устанавливает isError = true когда clipboard = undefined', () => {
      Object.assign(navigator, { clipboard: undefined });

      const { result } = renderHook(() => useCopyCode('test'));
      act(() => {
        result.current.handleCopy();
      });

      expect(result.current.isError).toBe(true);
    });

    it('не добавляет textarea в DOM при undefined clipboard', () => {
      Object.assign(navigator, { clipboard: undefined });

      const { result } = renderHook(() => useCopyCode('test'));
      act(() => {
        result.current.handleCopy();
      });

      const textareas = document.querySelectorAll('textarea');
      expect(textareas.length).toBe(0);
    });

    it('устанавливает isError = true без throw, когда clipboard без writeText', () => {
      Object.assign(navigator, { clipboard: {} });
      const onCopyResult = vi.fn();

      const { result } = renderHook(() => useCopyCode('test', { onCopyResult }));
      expect(() => {
        act(() => {
          result.current.handleCopy();
        });
      }).not.toThrow();
      expect(result.current.isError).toBe(true);
      expect(onCopyResult).toHaveBeenCalledWith(false);
    });

    it('устанавливает isError = true без throw, когда clipboard.writeText не является функцией', () => {
      Object.assign(navigator, { clipboard: { writeText: 'not-a-function' } });
      const onCopyResult = vi.fn();

      const { result } = renderHook(() => useCopyCode('test', { onCopyResult }));
      expect(() => {
        act(() => {
          result.current.handleCopy();
        });
      }).not.toThrow();
      expect(result.current.isError).toBe(true);
      expect(result.current.isCopied).toBe(false);
      expect(onCopyResult).toHaveBeenCalledWith(false);
    });

    it('устанавливает isError = true без throw, когда чтение navigator.clipboard бросает исключение', () => {
      const originalDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        get() {
          throw new Error('clipboard getter failed');
        },
      });
      try {
        const onCopyResult = vi.fn();
        const { result } = renderHook(() => useCopyCode('test', { onCopyResult }));
        expect(() => {
          act(() => {
            result.current.handleCopy();
          });
        }).not.toThrow();
        expect(result.current.isError).toBe(true);
        expect(result.current.isCopied).toBe(false);
        expect(onCopyResult).toHaveBeenCalledWith(false);
      } finally {
        if (originalDescriptor) {
          Object.defineProperty(navigator, 'clipboard', originalDescriptor);
        } else {
          Reflect.deleteProperty(navigator, 'clipboard');
        }
      }
    });

    it('устанавливает isError = true без throw, когда navigator недоступен (SSR-подобное окружение)', () => {
      vi.stubGlobal('navigator', undefined);
      try {
        const onCopyResult = vi.fn();
        const { result } = renderHook(() => useCopyCode('test', { onCopyResult }));
        expect(() => {
          act(() => {
            result.current.handleCopy();
          });
        }).not.toThrow();
        expect(result.current.isError).toBe(true);
        expect(onCopyResult).toHaveBeenCalledWith(false);
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });

  describe('options — onCopyResult', () => {
    it('вызывает onCopyResult(true) при успешном копировании', () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText } });
      const onCopyResult = vi.fn();

      const { result } = renderHook(() => useCopyCode('test', { onCopyResult }));
      act(() => {
        result.current.handleCopy();
      });

      return vi.waitFor(() => {
        expect(onCopyResult).toHaveBeenCalledWith(true);
      });
    });

    it('вызывает onCopyResult(false) при ошибке clipboard', () => {
      const writeText = vi.fn().mockRejectedValue(new Error('fail'));
      Object.assign(navigator, { clipboard: { writeText } });
      const onCopyResult = vi.fn();

      const { result } = renderHook(() => useCopyCode('test', { onCopyResult }));
      act(() => {
        result.current.handleCopy();
      });

      return vi.waitFor(() => {
        expect(onCopyResult).toHaveBeenCalledWith(false);
      });
    });

    it('вызывает onCopyResult(false) когда clipboard = undefined', () => {
      Object.assign(navigator, { clipboard: undefined });
      const onCopyResult = vi.fn();

      const { result } = renderHook(() => useCopyCode('test', { onCopyResult }));
      act(() => {
        result.current.handleCopy();
      });

      expect(onCopyResult).toHaveBeenCalledWith(false);
    });
  });

  describe('options — onCopy callback', () => {
    it('изолирует исключения onCopyResult и onCopy при успехе', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText } });
      const onCopyResult = vi.fn(() => {
        throw new Error('onCopyResult boom');
      });
      const onCopy = vi.fn(() => {
        throw new Error('onCopy boom');
      });

      const { result } = renderHook(() => useCopyCode('test', { onCopyResult, onCopy }));
      await act(async () => {
        result.current.handleCopy();
        await flushMicrotasks();
      });

      expect(result.current.isCopied).toBe(true);
      expect(result.current.isError).toBe(false);
      expect(onCopyResult).toHaveBeenCalledWith(true);
      expect(onCopy).toHaveBeenCalledOnce();
    });

    it('изолирует исключение onCopyResult при ошибке', () => {
      Object.assign(navigator, { clipboard: undefined });
      const onCopyResult = vi.fn(() => {
        throw new Error('onCopyResult boom');
      });

      const { result } = renderHook(() => useCopyCode('test', { onCopyResult }));
      expect(() => {
        act(() => {
          result.current.handleCopy();
        });
      }).not.toThrow();

      expect(result.current.isError).toBe(true);
      expect(result.current.isCopied).toBe(false);
      expect(onCopyResult).toHaveBeenCalledWith(false);
    });

    it('вызывает onCopy при успешном копировании', () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText } });
      const onCopy = vi.fn();

      const { result } = renderHook(() => useCopyCode('test', { onCopy }));
      act(() => {
        result.current.handleCopy();
      });

      return vi.waitFor(() => {
        expect(onCopy).toHaveBeenCalledOnce();
      });
    });

    it('НЕ вызывает onCopy при ошибке', async () => {
      const writeText = vi.fn().mockRejectedValue(new Error('fail'));
      Object.assign(navigator, { clipboard: { writeText } });
      const onCopy = vi.fn();

      const { result } = renderHook(() => useCopyCode('test', { onCopy }));
      await act(async () => {
        result.current.handleCopy();
        await flushMicrotasks();
      });

      expect(result.current.isError).toBe(true);
      expect(result.current.isCopied).toBe(false);
      expect(onCopy).not.toHaveBeenCalled();
    });
  });

  describe('handleCopy — тип возврата', () => {
    it('handleCopy возвращает void (не Promise)', () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText } });

      const { result } = renderHook(() => useCopyCode('test'));
      const returned = result.current.handleCopy();
      expect(returned).toBeUndefined();
    });
  });

  describe('стабильность handleCopy и latest refs', () => {
    it('сохраняет идентичность handleCopy и читает актуальные options в момент клика', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText } });
      const firstResult = vi.fn();
      const secondResult = vi.fn();
      const firstCopy = vi.fn();
      const secondCopy = vi.fn();
      const firstGetText = vi.fn(() => 'first text');
      const secondGetText = vi.fn(() => 'second text');

      const { result, rerender } = renderHook(
        ({
          code,
          onCopyResult,
          onCopy,
          copyTimeout,
          getText,
        }: {
          code: string;
          onCopyResult: (success: boolean) => void;
          onCopy: () => void;
          copyTimeout: number;
          getText: () => string;
        }) => useCopyCode(code, { onCopyResult, onCopy, copyTimeout, getText }),
        {
          initialProps: {
            code: 'first',
            onCopyResult: firstResult,
            onCopy: firstCopy,
            copyTimeout: 1000,
            getText: firstGetText,
          },
        }
      );
      const firstHandleCopy = result.current.handleCopy;

      rerender({
        code: 'second',
        onCopyResult: secondResult,
        onCopy: secondCopy,
        copyTimeout: 200,
        getText: secondGetText,
      });

      expect(result.current.handleCopy).toBe(firstHandleCopy);

      await act(async () => {
        result.current.handleCopy();
        await flushMicrotasks();
      });

      expect(secondGetText).toHaveBeenCalledTimes(1);
      expect(writeText).toHaveBeenCalledWith('second text');
      expect(firstResult).not.toHaveBeenCalled();
      expect(secondResult).toHaveBeenCalledWith(true);
      expect(firstCopy).not.toHaveBeenCalled();
      expect(secondCopy).toHaveBeenCalledTimes(1);
      expect(result.current.isCopied).toBe(true);

      act(() => {
        vi.advanceTimersByTime(199);
      });
      expect(result.current.isCopied).toBe(true);
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(result.current.isCopied).toBe(false);
    });

    it('читает актуальный code без getText при стабильном handleCopy', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText } });

      const { result, rerender } = renderHook(({ code }: { code: string }) => useCopyCode(code), {
        initialProps: { code: 'first' },
      });
      const stableHandleCopy = result.current.handleCopy;

      rerender({ code: 'second' });
      expect(result.current.handleCopy).toBe(stableHandleCopy);

      await act(async () => {
        result.current.handleCopy();
        await flushMicrotasks();
      });

      expect(writeText).toHaveBeenCalledWith('second');
    });

    it('очищает таймер сброса isCopied при unmount после успешного копирования', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText } });

      const { result, unmount } = renderHook(() => useCopyCode('test'));
      await act(async () => {
        result.current.handleCopy();
        await flushMicrotasks();
      });
      expect(result.current.isCopied).toBe(true);
      expect(vi.getTimerCount()).toBe(1);

      unmount();

      expect(vi.getTimerCount()).toBe(0);
    });
  });

  describe('reset / resetError', () => {
    it('reset сбрасывает isCopied в false после успешного копирования', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText } });

      const { result } = renderHook(() => useCopyCode('test'));
      await act(async () => {
        result.current.handleCopy();
        await flushMicrotasks();
      });
      expect(result.current.isCopied).toBe(true);

      act(() => {
        result.current.reset();
      });
      expect(result.current.isCopied).toBe(false);
      expect(result.current.isError).toBe(false);
    });

    it('reset сбрасывает isError после ошибки', async () => {
      const writeText = vi.fn().mockRejectedValue(new Error('fail'));
      Object.assign(navigator, { clipboard: { writeText } });

      const { result } = renderHook(() => useCopyCode('test'));
      await act(async () => {
        result.current.handleCopy();
        await flushMicrotasks();
      });
      expect(result.current.isError).toBe(true);

      act(() => {
        result.current.reset();
      });
      expect(result.current.isError).toBe(false);
      expect(result.current.isCopied).toBe(false);
    });

    it('resetError сбрасывает isError в false после ошибки', () => {
      Object.assign(navigator, { clipboard: undefined });

      const { result } = renderHook(() => useCopyCode('test'));
      act(() => {
        result.current.handleCopy();
      });
      expect(result.current.isError).toBe(true);

      act(() => {
        result.current.resetError();
      });
      expect(result.current.isError).toBe(false);
      expect(result.current.isCopied).toBe(false);
    });

    it('resetError не сбрасывает isCopied', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText } });

      const { result } = renderHook(() => useCopyCode('test'));
      await act(async () => {
        result.current.handleCopy();
        await flushMicrotasks();
      });
      expect(result.current.isCopied).toBe(true);

      act(() => {
        result.current.resetError();
      });
      expect(result.current.isCopied).toBe(true);
      expect(result.current.isError).toBe(false);
    });
  });

  describe('codeText — lazy extraction', () => {
    it('извлекает текст из ReactElement children при копировании', () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText } });

      const children = createElement('span', null, 'const');
      const { result } = renderHook(() => useCopyCode(children));
      act(() => {
        result.current.handleCopy();
      });

      expect(writeText).toHaveBeenCalledWith('const');
    });
  });

  describe('options — getText', () => {
    it('читает getText в момент копирования, а не при рендере', () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText } });
      let text = 'first';
      const getText = vi.fn(() => text);

      const { result } = renderHook(() => useCopyCode('ignored fallback', { getText }));
      expect(getText).not.toHaveBeenCalled();

      text = 'second';
      act(() => {
        result.current.handleCopy();
      });

      expect(getText).toHaveBeenCalledTimes(1);
      expect(writeText).toHaveBeenCalledWith('second');
    });

    it('обрабатывает синхронное исключение getText как ошибку копирования', () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText } });
      const getText = vi.fn(() => {
        throw new Error('text fail');
      });
      const onCopyResult = vi.fn();

      const { result } = renderHook(() =>
        useCopyCode('ignored fallback', { getText, onCopyResult })
      );
      act(() => {
        result.current.handleCopy();
      });

      expect(writeText).not.toHaveBeenCalled();
      expect(result.current.isError).toBe(true);
      expect(result.current.isCopied).toBe(false);
      expect(onCopyResult).toHaveBeenCalledWith(false);
    });

    it('считает пустой текст из компонента с hooks ошибкой и не пишет в clipboard', () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText } });
      const onCopyResult = vi.fn();
      const Hookful = () => {
        const [value] = useState(0);
        return createElement('span', null, `value ${value}`);
      };

      const { result } = renderHook(() => useCopyCode(createElement(Hookful), { onCopyResult }));
      act(() => {
        result.current.handleCopy();
      });

      expect(writeText).not.toHaveBeenCalled();
      expect(result.current.isError).toBe(true);
      expect(result.current.isCopied).toBe(false);
      expect(result.current.isCopying).toBe(false);
      expect(onCopyResult).toHaveBeenCalledWith(false);
    });

    it.each([
      ['пустой', ''],
      ['пробельный', '   \n\t '],
    ])('считает %s resolved-текст ошибкой и не вызывает writeText', (_name, value) => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText } });
      const onCopyResult = vi.fn();
      const getText = vi.fn(() => value);

      const { result } = renderHook(() => useCopyCode('fallback', { getText, onCopyResult }));
      act(() => {
        result.current.handleCopy();
      });

      expect(getText).toHaveBeenCalledTimes(1);
      expect(writeText).not.toHaveBeenCalled();
      expect(result.current.isError).toBe(true);
      expect(result.current.isCopied).toBe(false);
      expect(result.current.isCopying).toBe(false);
      expect(onCopyResult).toHaveBeenCalledWith(false);
    });
  });

  describe('isCopying', () => {
    it('выставляется на время pending writeText и сбрасывается при успехе', () => {
      const deferred = createDeferred();
      const writeText = vi.fn().mockReturnValue(deferred.promise);
      Object.assign(navigator, { clipboard: { writeText } });

      const { result } = renderHook(() => useCopyCode('test'));
      expect(result.current.isCopying).toBe(false);

      act(() => {
        result.current.handleCopy();
      });
      expect(result.current.isCopying).toBe(true);
      expect(result.current.isCopied).toBe(false);
      expect(result.current.isError).toBe(false);

      return act(async () => {
        deferred.resolve(undefined);
        await flushMicrotasks();
      }).then(() => {
        expect(result.current.isCopying).toBe(false);
        expect(result.current.isCopied).toBe(true);
      });
    });

    it('сбрасывается при ошибке writeText', () => {
      const deferred = createDeferred();
      const writeText = vi.fn().mockReturnValue(deferred.promise);
      Object.assign(navigator, { clipboard: { writeText } });

      const { result } = renderHook(() => useCopyCode('test'));
      act(() => {
        result.current.handleCopy();
      });
      expect(result.current.isCopying).toBe(true);

      return act(async () => {
        deferred.reject(new Error('fail'));
        await flushMicrotasks();
      }).then(() => {
        expect(result.current.isCopying).toBe(false);
        expect(result.current.isError).toBe(true);
        expect(result.current.isCopied).toBe(false);
      });
    });

    it('сбрасывается при reset, не дожидаясь settle', async () => {
      const deferred = createDeferred();
      const writeText = vi.fn().mockReturnValue(deferred.promise);
      Object.assign(navigator, { clipboard: { writeText } });

      const { result } = renderHook(() => useCopyCode('test'));
      act(() => {
        result.current.handleCopy();
      });
      expect(result.current.isCopying).toBe(true);

      act(() => {
        result.current.reset();
      });
      expect(result.current.isCopying).toBe(false);

      await act(async () => {
        deferred.resolve(undefined);
        await flushMicrotasks();
      });
      expect(result.current.isCopying).toBe(false);
      expect(result.current.isCopied).toBe(false);
    });

    it('сбрасывается при enabled true→false и игнорирует поздний settle', async () => {
      const deferred = createDeferred();
      const writeText = vi.fn().mockReturnValue(deferred.promise);
      Object.assign(navigator, { clipboard: { writeText } });

      const { result, rerender } = renderHook(
        ({ enabled }: { enabled: boolean }) => useCopyCode('test', { enabled }),
        { initialProps: { enabled: true } }
      );
      act(() => {
        result.current.handleCopy();
      });
      expect(result.current.isCopying).toBe(true);

      rerender({ enabled: false });
      expect(result.current.isCopying).toBe(false);

      await act(async () => {
        deferred.resolve(undefined);
        await flushMicrotasks();
      });
      expect(result.current.isCopying).toBe(false);
      expect(result.current.isCopied).toBe(false);
    });

    it('остаётся true при новой попытке и игнорирует settle устаревшей попытки', async () => {
      const first = createDeferred();
      const second = createDeferred();
      const writeText = vi
        .fn()
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(second.promise);
      Object.assign(navigator, { clipboard: { writeText } });

      const { result } = renderHook(() => useCopyCode('test'));
      act(() => {
        result.current.handleCopy();
      });
      act(() => {
        result.current.handleCopy();
      });
      expect(result.current.isCopying).toBe(true);

      await act(async () => {
        first.resolve(undefined);
        await flushMicrotasks();
      });
      expect(result.current.isCopying).toBe(true);
      expect(result.current.isCopied).toBe(false);

      await act(async () => {
        second.resolve(undefined);
        await flushMicrotasks();
      });
      expect(result.current.isCopying).toBe(false);
      expect(result.current.isCopied).toBe(true);
    });

    it('не вызывает колбэки и не сбрасывает состояние после unmount (pending writeText)', async () => {
      const deferred = createDeferred();
      const writeText = vi.fn().mockReturnValue(deferred.promise);
      Object.assign(navigator, { clipboard: { writeText } });
      const onCopyResult = vi.fn();

      const { result, unmount } = renderHook(() => useCopyCode('test', { onCopyResult }));
      act(() => {
        result.current.handleCopy();
      });
      unmount();

      await act(async () => {
        deferred.resolve(undefined);
        await flushMicrotasks();
      });
      expect(onCopyResult).not.toHaveBeenCalled();
    });
  });

  describe('copyTimeout', () => {
    it('не сбрасывает isError по таймауту (автотаймаута у ошибки нет)', async () => {
      const writeText = vi.fn().mockRejectedValue(new Error('fail'));
      Object.assign(navigator, { clipboard: { writeText } });

      const { result } = renderHook(() => useCopyCode('test'));
      await act(async () => {
        result.current.handleCopy();
        await flushMicrotasks();
      });
      expect(result.current.isError).toBe(true);

      act(() => {
        vi.advanceTimersByTime(10000);
      });
      expect(result.current.isError).toBe(true);
      expect(result.current.isCopied).toBe(false);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('сбрасывает isCopied через таймаут по умолчанию (2000мс)', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText } });

      const { result } = renderHook(() => useCopyCode('test'));
      await act(async () => {
        result.current.handleCopy();
      });
      expect(result.current.isCopied).toBe(true);

      act(() => {
        vi.advanceTimersByTime(1999);
      });
      expect(result.current.isCopied).toBe(true);

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(result.current.isCopied).toBe(false);
    });

    it('уважает кастомный copyTimeout', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText } });

      const { result } = renderHook(() => useCopyCode('test', { copyTimeout: 500 }));
      await act(async () => {
        result.current.handleCopy();
      });
      expect(result.current.isCopied).toBe(true);

      act(() => {
        vi.advanceTimersByTime(499);
      });
      expect(result.current.isCopied).toBe(true);

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(result.current.isCopied).toBe(false);
    });
  });

  describe('повторное копирование', () => {
    it('перезапускает таймер при повторном копировании, пока isCopied = true', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText } });

      const { result } = renderHook(() => useCopyCode('test', { copyTimeout: 1000 }));
      await act(async () => {
        result.current.handleCopy();
      });
      expect(result.current.isCopied).toBe(true);

      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(result.current.isCopied).toBe(true);

      await act(async () => {
        result.current.handleCopy();
      });
      expect(result.current.isCopied).toBe(true);

      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(result.current.isCopied).toBe(true);

      act(() => {
        vi.advanceTimersByTime(400);
      });
      expect(result.current.isCopied).toBe(false);
    });

    it('сбрасывает устаревший isCopied при неудачной повторной попытке', async () => {
      const writeText = vi
        .fn()
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error('fail'));
      Object.assign(navigator, { clipboard: { writeText } });
      const onCopyResult = vi.fn();

      const { result } = renderHook(() => useCopyCode('test', { onCopyResult }));
      await act(async () => {
        result.current.handleCopy();
      });
      expect(result.current.isCopied).toBe(true);

      await act(async () => {
        result.current.handleCopy();
      });
      expect(result.current.isCopied).toBe(false);
      expect(result.current.isError).toBe(true);
      expect(onCopyResult).toHaveBeenLastCalledWith(false);
    });

    it('обрабатывает синхронное исключение writeText', () => {
      const writeText = vi.fn().mockImplementation(() => {
        throw new Error('sync fail');
      });
      Object.assign(navigator, { clipboard: { writeText } });
      const onCopyResult = vi.fn();

      const { result } = renderHook(() => useCopyCode('test', { onCopyResult }));
      act(() => {
        result.current.handleCopy();
      });

      expect(result.current.isCopied).toBe(false);
      expect(result.current.isError).toBe(true);
      expect(onCopyResult).toHaveBeenCalledWith(false);
    });
  });

  describe('гонки попыток копирования', () => {
    it('игнорирует устаревший успешный ответ после успеха новой попытки', async () => {
      const first = createDeferred();
      const second = createDeferred();
      const writeText = vi
        .fn()
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(second.promise);
      Object.assign(navigator, { clipboard: { writeText } });
      const onCopyResult = vi.fn();
      const onCopy = vi.fn();

      const { result } = renderHook(() => useCopyCode('test', { onCopyResult, onCopy }));

      act(() => {
        result.current.handleCopy();
      });
      act(() => {
        result.current.handleCopy();
      });

      await act(async () => {
        second.resolve(undefined);
        await flushMicrotasks();
      });

      expect(result.current.isCopied).toBe(true);
      expect(onCopyResult).toHaveBeenCalledTimes(1);
      expect(onCopyResult).toHaveBeenLastCalledWith(true);
      expect(onCopy).toHaveBeenCalledTimes(1);

      act(() => {
        vi.advanceTimersByTime(1500);
      });

      await act(async () => {
        first.resolve(undefined);
        await flushMicrotasks();
      });

      expect(result.current.isCopied).toBe(true);
      expect(onCopyResult).toHaveBeenCalledTimes(1);
      expect(onCopy).toHaveBeenCalledTimes(1);

      act(() => {
        vi.advanceTimersByTime(500);
      });

      expect(result.current.isCopied).toBe(false);
    });

    it('игнорирует устаревший отказ после успеха новой попытки', async () => {
      const first = createDeferred();
      const second = createDeferred();
      const writeText = vi
        .fn()
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(second.promise);
      Object.assign(navigator, { clipboard: { writeText } });
      const onCopyResult = vi.fn();
      const onCopy = vi.fn();

      const { result } = renderHook(() => useCopyCode('test', { onCopyResult, onCopy }));

      act(() => {
        result.current.handleCopy();
      });
      act(() => {
        result.current.handleCopy();
      });

      await act(async () => {
        second.resolve(undefined);
        await flushMicrotasks();
      });

      expect(result.current.isCopied).toBe(true);
      expect(result.current.isError).toBe(false);
      expect(onCopyResult).toHaveBeenCalledTimes(1);
      expect(onCopyResult).toHaveBeenLastCalledWith(true);
      expect(onCopy).toHaveBeenCalledTimes(1);

      await act(async () => {
        first.reject(new Error('stale fail'));
        await flushMicrotasks();
      });

      expect(result.current.isCopied).toBe(true);
      expect(result.current.isError).toBe(false);
      expect(onCopyResult).toHaveBeenCalledTimes(1);
      expect(onCopyResult).toHaveBeenLastCalledWith(true);
      expect(onCopy).toHaveBeenCalledTimes(1);
    });

    it('игнорирует устаревший успешный ответ после ошибки новой попытки', async () => {
      const first = createDeferred();
      const second = createDeferred();
      const writeText = vi
        .fn()
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(second.promise);
      Object.assign(navigator, { clipboard: { writeText } });
      const onCopyResult = vi.fn();
      const onCopy = vi.fn();

      const { result } = renderHook(() => useCopyCode('test', { onCopyResult, onCopy }));

      act(() => {
        result.current.handleCopy();
      });
      act(() => {
        result.current.handleCopy();
      });

      await act(async () => {
        second.reject(new Error('fail'));
        await flushMicrotasks();
      });

      expect(result.current.isError).toBe(true);
      expect(result.current.isCopied).toBe(false);
      expect(onCopyResult).toHaveBeenCalledTimes(1);
      expect(onCopyResult).toHaveBeenLastCalledWith(false);
      expect(onCopy).not.toHaveBeenCalled();

      await act(async () => {
        first.resolve(undefined);
        await flushMicrotasks();
      });

      expect(result.current.isError).toBe(true);
      expect(result.current.isCopied).toBe(false);
      expect(onCopyResult).toHaveBeenCalledTimes(1);
      expect(onCopy).not.toHaveBeenCalled();
    });

    it('игнорирует устаревший успешный ответ после reset', async () => {
      const deferred = createDeferred();
      const writeText = vi.fn().mockReturnValue(deferred.promise);
      Object.assign(navigator, { clipboard: { writeText } });
      const onCopyResult = vi.fn();
      const onCopy = vi.fn();

      const { result } = renderHook(() => useCopyCode('test', { onCopyResult, onCopy }));
      act(() => {
        result.current.handleCopy();
      });
      act(() => {
        result.current.reset();
      });

      await act(async () => {
        deferred.resolve(undefined);
        await flushMicrotasks();
      });

      expect(result.current.isCopied).toBe(false);
      expect(onCopyResult).not.toHaveBeenCalled();
      expect(onCopy).not.toHaveBeenCalled();
    });

    it('не вызывает колбэки и не планирует таймер после unmount (resolve)', async () => {
      const deferred = createDeferred();
      const writeText = vi.fn().mockReturnValue(deferred.promise);
      Object.assign(navigator, { clipboard: { writeText } });
      const onCopyResult = vi.fn();
      const onCopy = vi.fn();

      const { result, unmount } = renderHook(() => useCopyCode('test', { onCopyResult, onCopy }));
      act(() => {
        result.current.handleCopy();
      });
      unmount();

      await act(async () => {
        deferred.resolve(undefined);
        await flushMicrotasks();
      });

      expect(onCopyResult).not.toHaveBeenCalled();
      expect(onCopy).not.toHaveBeenCalled();
      expect(vi.getTimerCount()).toBe(0);
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      expect(vi.getTimerCount()).toBe(0);
    });

    it('не вызывает колбэки после unmount при ошибке', async () => {
      const deferred = createDeferred();
      const writeText = vi.fn().mockReturnValue(deferred.promise);
      Object.assign(navigator, { clipboard: { writeText } });
      const onCopyResult = vi.fn();
      const onCopy = vi.fn();

      const { result, unmount } = renderHook(() => useCopyCode('test', { onCopyResult, onCopy }));
      act(() => {
        result.current.handleCopy();
      });
      unmount();

      await act(async () => {
        deferred.reject(new Error('fail'));
        await flushMicrotasks();
      });

      expect(onCopyResult).not.toHaveBeenCalled();
      expect(onCopy).not.toHaveBeenCalled();
    });
  });

  describe('enabled', () => {
    it('игнорирует pending writeText при enabled true→false', async () => {
      const deferred = createDeferred();
      const writeText = vi.fn().mockReturnValue(deferred.promise);
      Object.assign(navigator, { clipboard: { writeText } });
      const onCopyResult = vi.fn();
      const onCopy = vi.fn();

      const { result, rerender } = renderHook(
        ({ enabled }: { enabled: boolean }) =>
          useCopyCode('test', { enabled, onCopyResult, onCopy }),
        { initialProps: { enabled: true } }
      );

      act(() => {
        result.current.handleCopy();
      });

      rerender({ enabled: false });

      await act(async () => {
        deferred.resolve(undefined);
        await flushMicrotasks();
      });

      expect(result.current.isCopied).toBe(false);
      expect(result.current.isError).toBe(false);
      expect(onCopyResult).not.toHaveBeenCalled();
      expect(onCopy).not.toHaveBeenCalled();
      expect(vi.getTimerCount()).toBe(0);
    });

    it('сбрасывает isCopied и очищает таймер при enabled true→false', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText } });

      const { result, rerender } = renderHook(
        ({ enabled }: { enabled: boolean }) => useCopyCode('test', { enabled }),
        { initialProps: { enabled: true } }
      );

      await act(async () => {
        result.current.handleCopy();
      });
      expect(result.current.isCopied).toBe(true);
      expect(vi.getTimerCount()).toBe(1);

      rerender({ enabled: false });

      expect(result.current.isCopied).toBe(false);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('сбрасывает isError при enabled true→false после ошибки', () => {
      Object.assign(navigator, { clipboard: undefined });

      const { result, rerender } = renderHook(
        ({ enabled }: { enabled: boolean }) => useCopyCode('test', { enabled }),
        { initialProps: { enabled: true } }
      );

      act(() => {
        result.current.handleCopy();
      });
      expect(result.current.isError).toBe(true);

      rerender({ enabled: false });

      expect(result.current.isError).toBe(false);
      expect(result.current.isCopied).toBe(false);
    });

    it('игнорирует pending writeText после enabled true→false→true', async () => {
      const deferred = createDeferred();
      const writeText = vi.fn().mockReturnValue(deferred.promise);
      Object.assign(navigator, { clipboard: { writeText } });
      const onCopyResult = vi.fn();
      const onCopy = vi.fn();

      const { result, rerender } = renderHook(
        ({ enabled }: { enabled: boolean }) =>
          useCopyCode('test', { enabled, onCopyResult, onCopy }),
        { initialProps: { enabled: true } }
      );

      act(() => {
        result.current.handleCopy();
      });
      rerender({ enabled: false });
      rerender({ enabled: true });

      await act(async () => {
        deferred.resolve(undefined);
        await flushMicrotasks();
      });

      expect(result.current.isCopied).toBe(false);
      expect(result.current.isError).toBe(false);
      expect(onCopyResult).not.toHaveBeenCalled();
      expect(onCopy).not.toHaveBeenCalled();
      expect(vi.getTimerCount()).toBe(0);
    });
  });
});
