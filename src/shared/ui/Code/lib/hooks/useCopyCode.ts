import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { extractTextFromNode } from '../utils/extractTextFromNode';

interface UseCopyCodeOptions {
  /** Результат копирования: true — успех, false — ошибка. Тост/уведомление решает consumer (IoC) */
  onCopyResult?: (success: boolean) => void;
  onCopy?: () => void;
  enabled?: boolean;
  /** Таймаут сброса состояния isCopied, мс (по умолчанию 2000) */
  copyTimeout?: number;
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
 * Хук НЕ зависит от UI/Toast — результат копирования сообщается через `onCopyResult`,
 * а отображение тоста (или иное поведение) решает вызывающая сторона.
 *
 * @param code - React-узел для извлечения текста
 * @param options - Опции: колбэк результата, колбэк копирования
 * @returns Объект с состояниями и обработчиками копирования
 */
export const useCopyCode = (
  code: React.ReactNode,
  options: UseCopyCodeOptions = {}
): UseCopyCodeReturn => {
  const { onCopyResult, onCopy, enabled = true, copyTimeout = 2000 } = options;

  const [isCopied, setIsCopied] = useState(false);
  const [isError, setIsError] = useState(false);
  const [prevEnabled, setPrevEnabled] = useState(enabled);
  const resetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attemptIdRef = useRef(0);

  // Render-time state adjustment: when copying becomes disabled, clear the copied flag.
  // An effect would trigger react-hooks/set-state-in-effect.
  if (prevEnabled !== enabled) {
    setPrevEnabled(enabled);
    if (!enabled) {
      setIsCopied(false);
    }
  }

  // Мемоизируем извлечение текста — избегаем повторного обхода дерева на каждый рендер
  const codeText = useMemo(() => (enabled ? extractTextFromNode(code) : ''), [code, enabled]);

  const clearResetTimer = useCallback(() => {
    if (resetTimeoutRef.current !== null) {
      clearTimeout(resetTimeoutRef.current);
      resetTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      attemptIdRef.current += 1;
      clearResetTimer();
    };
  }, [clearResetTimer]);

  // Invalidate pending attempts and cancel any pending reset when copying is disabled.
  useEffect(() => {
    if (enabled) return;
    attemptIdRef.current += 1;
    clearResetTimer();
  }, [enabled, clearResetTimer]);

  const scheduleReset = useCallback(
    (attemptId: number) => {
      clearResetTimer();
      resetTimeoutRef.current = setTimeout(() => {
        resetTimeoutRef.current = null;
        if (attemptIdRef.current !== attemptId) return;
        setIsCopied(false);
      }, copyTimeout);
    },
    [clearResetTimer, copyTimeout]
  );

  const handleCopy = useCallback(() => {
    if (!enabled) return;

    const attemptId = ++attemptIdRef.current;

    clearResetTimer();
    setIsCopied(false);
    setIsError(false);

    const isCurrentAttempt = (): boolean => attemptIdRef.current === attemptId;

    const fail = (): void => {
      if (!isCurrentAttempt()) return;
      setIsError(true);
      onCopyResult?.(false);
    };

    if (!navigator.clipboard) {
      fail();
      return;
    }

    const succeed = (): void => {
      if (!isCurrentAttempt()) return;
      setIsCopied(true);
      scheduleReset(attemptId);
      onCopyResult?.(true);
      onCopy?.();
    };

    try {
      // Use the rejection handler of `.then` (not `.catch`) so exceptions thrown
      // by callbacks in `succeed` do not get treated as clipboard failures.
      navigator.clipboard.writeText(codeText).then(succeed, fail);
    } catch {
      fail();
    }
  }, [codeText, onCopyResult, onCopy, enabled, clearResetTimer, scheduleReset]);

  const reset = useCallback(() => {
    attemptIdRef.current += 1;
    clearResetTimer();
    setIsCopied(false);
  }, [clearResetTimer]);

  const resetError = useCallback(() => {
    setIsError(false);
  }, []);

  return { isCopied, isError, handleCopy, reset, resetError };
};
