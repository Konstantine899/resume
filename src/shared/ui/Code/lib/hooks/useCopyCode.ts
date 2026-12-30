import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { extractTextFromNode } from '../utils/extractTextFromNode';
import { CODE_DEFAULTS } from '../../model/constants';

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * Изолирует исключения потребительских колбэков: ошибка `onCopy`/`onCopyResult`
 * не должна ломать состояние хука и превращаться в unhandled rejection.
 */
const invokeSafely = (callback?: () => void): void => {
  if (!callback) return;
  try {
    callback();
  } catch {
    // Consumer callback errors are isolated from the copy state machine.
  }
};

export interface UseCopyCodeOptions {
  /** Результат копирования: true — успех, false — ошибка. Тост/уведомление решает consumer (IoC) */
  onCopyResult?: (success: boolean) => void;
  onCopy?: () => void;
  enabled?: boolean;
  /** Таймаут сброса состояния isCopied, мс (по умолчанию 2000) */
  copyTimeout?: number;
  /**
   * Опциональный источник текста, читаемый в момент клика (например,
   * `textContent` отрендеренного DOM). Не вызывается во время рендера.
   * Если не передан — используется ленивый обход `code` через `extractTextFromNode`.
   */
  getText?: () => string;
}

export interface UseCopyCodeReturn {
  /** Успешное копирование; сбрасывается через `copyTimeout`, `reset` или `enabled=false` (`resetError` не влияет) */
  isCopied: boolean;
  /** Ошибка копирования; сбрасывается следующей попыткой, `enabled=false`, `reset`, `resetError` */
  isError: boolean;
  handleCopy: () => void;
  /** Отменяет незавершённые попытки и сбрасывает и `isCopied`, и `isError` */
  reset: () => void;
  /** Сбрасывает только `isError` */
  resetError: () => void;
}

/**
 * Хук для копирования кода в буфер обмена.
 * Использует `navigator.clipboard.writeText()` синхронно в обработчике клика,
 * без async/await, чтобы не терять user gesture (transient activation).
 *
 * Текст для копирования разрешается в момент клика: `options.getText`, если
 * он передан, иначе ленивый `extractTextFromNode(code)`. Компоненты-функции
 * не вызываются, поэтому `children` с hooks безопасны.
 *
 * Состояния:
 * - `isCopied` выставляется при успешной записи и автоматически сбрасывается
 *   через `copyTimeout` (по умолчанию 2000 мс);
 * - `isError` выставляется при отказе clipboard, отсутствии `navigator.clipboard`
 *   или синхронном исключении `getText`/`extractTextFromNode`; автотаймаута у
 *   ошибки нет — она сбрасывается следующей попыткой `handleCopy`, при
 *   `enabled=false`, вызовом `reset()` или `resetError()`;
 * - `reset()` отменяет незавершённые попытки и таймеры и сбрасывает оба флага;
 *   `resetError()` очищает только `isError`;
 * - `onCopyResult` остаётся хуком для toast/уведомлений потребителя, тогда как
 *   UI-компонент `Code` сам читает `isError` для статуса копирования.
 *
 * @param code - React-узел для извлечения текста (fallback, если `getText` не передан)
 * @param options - Опции: колбэк результата, колбэк копирования, `getText`
 * @returns Объект с состояниями и обработчиками копирования
 */
export const useCopyCode = (
  code: React.ReactNode,
  options: UseCopyCodeOptions = {}
): UseCopyCodeReturn => {
  const {
    onCopyResult,
    onCopy,
    enabled = true,
    copyTimeout = CODE_DEFAULTS.copyTimeout,
    getText,
  } = options;

  const [isCopied, setIsCopied] = useState(false);
  const [isError, setIsError] = useState(false);
  const [prevEnabled, setPrevEnabled] = useState(enabled);
  const resetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attemptIdRef = useRef(0);
  const enabledRef = useRef(enabled);

  // Render-time state adjustment: when copying becomes disabled, clear the copied/error flags.
  // An effect would trigger react-hooks/set-state-in-effect.
  if (prevEnabled !== enabled) {
    setPrevEnabled(enabled);
    if (!enabled) {
      setIsCopied(false);
      setIsError(false);
    }
  }

  const cancel = useCallback(() => {
    attemptIdRef.current += 1;
    if (resetTimeoutRef.current !== null) {
      clearTimeout(resetTimeoutRef.current);
      resetTimeoutRef.current = null;
    }
  }, []);

  // Cancel pending attempts/reset synchronously on layout commit when disabled or unmounted.
  // enabledRef also guards late promise settlements that resolve after enabled toggled false.
  useIsomorphicLayoutEffect(() => {
    enabledRef.current = enabled;
    if (!enabled) cancel();
    return cancel;
  }, [enabled, cancel]);

  const handleCopy = useCallback(() => {
    if (!enabled || !enabledRef.current) return;

    cancel();
    const attemptId = attemptIdRef.current;

    setIsCopied(false);
    setIsError(false);

    const fail = (): void => {
      if (!enabledRef.current || attemptIdRef.current !== attemptId) return;
      setIsError(true);
      invokeSafely(() => onCopyResult?.(false));
    };

    const clipboard = navigator.clipboard;
    if (!clipboard) {
      fail();
      return;
    }

    const succeed = (): void => {
      if (!enabledRef.current || attemptIdRef.current !== attemptId) return;
      setIsCopied(true);
      if (resetTimeoutRef.current !== null) {
        clearTimeout(resetTimeoutRef.current);
      }
      resetTimeoutRef.current = setTimeout(() => {
        resetTimeoutRef.current = null;
        if (!enabledRef.current || attemptIdRef.current !== attemptId) return;
        setIsCopied(false);
      }, copyTimeout);
      invokeSafely(() => onCopyResult?.(true));
      invokeSafely(() => onCopy?.());
    };

    try {
      // Resolve the text lazily at click time, right before the clipboard write.
      // Kept inside the try so a throwing getText/extract follows the same fail path.
      const text = getText ? getText() : extractTextFromNode(code);
      // Use the rejection handler of `.then` (not `.catch`) so exceptions thrown
      // by callbacks in `succeed` do not get treated as clipboard failures.
      clipboard.writeText(text).then(succeed, fail);
    } catch {
      fail();
    }
  }, [code, getText, onCopyResult, onCopy, enabled, cancel, copyTimeout]);

  const reset = useCallback(() => {
    cancel();
    setIsCopied(false);
    setIsError(false);
  }, [cancel]);

  const resetError = useCallback(() => setIsError(false), []);

  return { isCopied, isError, handleCopy, reset, resetError };
};
