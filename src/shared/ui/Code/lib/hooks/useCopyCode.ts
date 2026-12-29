import { useCallback, useEffect, useRef, useState } from 'react';
import { extractTextFromNode } from '../utils/extractTextFromNode';

interface UseCopyCodeOptions {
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

interface UseCopyCodeReturn {
  isCopied: boolean;
  isError: boolean;
  handleCopy: () => void;
  reset: () => void;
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
 * Хук НЕ зависит от UI/Toast — результат копирования сообщается через `onCopyResult`,
 * а отображение тоста (или иное поведение) решает вызывающая сторона.
 *
 * @param code - React-узел для извлечения текста (fallback, если `getText` не передан)
 * @param options - Опции: колбэк результата, колбэк копирования, `getText`
 * @returns Объект с состояниями и обработчиками копирования
 */
export const useCopyCode = (
  code: React.ReactNode,
  options: UseCopyCodeOptions = {}
): UseCopyCodeReturn => {
  const { onCopyResult, onCopy, enabled = true, copyTimeout = 2000, getText } = options;

  const [isCopied, setIsCopied] = useState(false);
  const [isError, setIsError] = useState(false);
  const [prevEnabled, setPrevEnabled] = useState(enabled);
  const resetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attemptIdRef = useRef(0);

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

  // Cancel pending attempts/reset on unmount and whenever copying is disabled.
  useEffect(() => {
    if (!enabled) cancel();
    return cancel;
  }, [enabled, cancel]);

  const handleCopy = useCallback(() => {
    if (!enabled) return;

    cancel();
    const attemptId = attemptIdRef.current;

    setIsCopied(false);
    setIsError(false);

    const fail = (): void => {
      if (attemptIdRef.current !== attemptId) return;
      setIsError(true);
      onCopyResult?.(false);
    };

    const clipboard = navigator.clipboard;
    if (!clipboard) {
      fail();
      return;
    }

    const succeed = (): void => {
      if (attemptIdRef.current !== attemptId) return;
      setIsCopied(true);
      if (resetTimeoutRef.current !== null) {
        clearTimeout(resetTimeoutRef.current);
      }
      resetTimeoutRef.current = setTimeout(() => {
        resetTimeoutRef.current = null;
        if (attemptIdRef.current !== attemptId) return;
        setIsCopied(false);
      }, copyTimeout);
      onCopyResult?.(true);
      onCopy?.();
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
  }, [cancel]);

  const resetError = useCallback(() => setIsError(false), []);

  return { isCopied, isError, handleCopy, reset, resetError };
};
