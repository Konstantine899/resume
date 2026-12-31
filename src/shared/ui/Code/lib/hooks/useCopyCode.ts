import { useCallback, useRef, useState } from 'react';
import { useIsomorphicLayoutEffect } from '@/shared/lib/hooks/useIsomorphicLayoutEffect';
import { extractTextFromNode } from '../utils/extractTextFromNode';
import { CODE_DEFAULTS } from '../../model/constants';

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
  /** Legacy-callback: вызывается только при успешном копировании (без аргумента) */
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
  /** Идёт асинхронная запись в clipboard; сбрасывается при settle, `reset`, `enabled=false` или новой попытке */
  isCopying: boolean;
  handleCopy: () => void;
  /** Отменяет незавершённые попытки и сбрасывает и `isCopied`, и `isError` */
  reset: () => void;
  /** Сбрасывает только `isError` */
  resetError: () => void;
}

interface CopyCodeLatestValues {
  code: React.ReactNode;
  onCopyResult?: (success: boolean) => void;
  onCopy?: () => void;
  copyTimeout: number;
  getText?: () => string;
}

/**
 * Хук для копирования кода в буфер обмена.
 * Использует `navigator.clipboard.writeText()` синхронно в обработчике клика,
 * без async/await, чтобы не терять user gesture (transient activation).
 *
 * Политика Clipboard API: используется только `navigator.clipboard.writeText`.
 * API доступен лишь в secure context (HTTPS/localhost) и при наличии user
 * activation; в insecure context, при отсутствии API или отказе разрешения
 * копирование завершается ошибкой (`isError`/`onCopyResult(false)`). Fallback
 * на `document.execCommand('copy')` намеренно не используется.
 *
 * Текст для копирования разрешается в момент клика: `options.getText`, если
 * он передан, иначе ленивый `extractTextFromNode(code)`. Компоненты-функции
 * не вызываются, поэтому `children` с hooks безопасны. Пустой или
 * пробельно-пустой resolved-текст считается ошибкой копирования:
 * `clipboard.writeText` не вызывается, выставляется `isError` и вызывается
 * `onCopyResult(false)`.
 *
 * Состояния:
 * - `isCopying` выставлен, пока промис `writeText` не завершён; сбрасывается
 *   при успехе/ошибке, новой попытке, `reset()`, `enabled=false` или unmount;
 *   устаревшие settle-события игнорируются по attempt id;
 * - `isCopied` выставляется при успешной записи и автоматически сбрасывается
 *   через `copyTimeout` (по умолчанию 2000 мс);
 * - `isError` выставляется при отказе clipboard, отсутствии `navigator.clipboard`,
 *   пустом тексте или синхронном исключении `getText`/`extractTextFromNode`;
 *   автотаймаута у ошибки нет — она сбрасывается следующей попыткой
 *   `handleCopy`, при `enabled=false`, вызовом `reset()` или `resetError()`;
 * - `reset()` отменяет незавершённые попытки и таймеры и сбрасывает
 *   `isCopied`, `isError` и `isCopying`; `resetError()` очищает только `isError`;
 * - `onCopyResult` остаётся хуком для toast/уведомлений потребителя, тогда как
 *   UI-компонент `Code` сам читает `isError` для статуса копирования;
 *   `onCopy` — legacy-колбэк, который вызывается только при успехе.
 *
 * Идентичность `handleCopy` стабильна между рендерами: актуальные `code`,
 * `getText`, callbacks и `copyTimeout` читаются через latest-ref в момент клика
 * (значения фиксируются на попытку, чтобы гонки/поздние ответы не меняли
 * семантику).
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
  const [isCopying, setIsCopying] = useState(false);
  const [prevEnabled, setPrevEnabled] = useState(enabled);
  const resetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attemptIdRef = useRef(0);
  const enabledRef = useRef(enabled);
  const latestRef = useRef<CopyCodeLatestValues>({
    code,
    onCopyResult,
    onCopy,
    copyTimeout,
    getText,
  });

  // Render-time state adjustment: when copying becomes disabled, clear the copied/error flags.
  // An effect would trigger react-hooks/set-state-in-effect.
  if (prevEnabled !== enabled) {
    setPrevEnabled(enabled);
    if (!enabled) {
      setIsCopied(false);
      setIsError(false);
      setIsCopying(false);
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

  // Mirror latest inputs/options so the stable handleCopy closure always reads current values.
  useIsomorphicLayoutEffect(() => {
    latestRef.current = { code, onCopyResult, onCopy, copyTimeout, getText };
  }, [code, onCopyResult, onCopy, copyTimeout, getText]);

  const handleCopy = useCallback(() => {
    if (!enabledRef.current) return;

    cancel();
    const attemptId = attemptIdRef.current;
    // Snapshot the latest values for this attempt: callbacks/timers belong to the
    // click-time props, matching the original per-render closure semantics.
    const {
      code: currentCode,
      getText: currentGetText,
      onCopyResult: currentOnCopyResult,
      onCopy: currentOnCopy,
      copyTimeout: currentCopyTimeout,
    } = latestRef.current;

    setIsCopied(false);
    setIsError(false);
    setIsCopying(true);

    const fail = (): void => {
      if (!enabledRef.current || attemptIdRef.current !== attemptId) return;
      setIsCopying(false);
      setIsError(true);
      invokeSafely(() => currentOnCopyResult?.(false));
    };

    const succeed = (): void => {
      if (!enabledRef.current || attemptIdRef.current !== attemptId) return;
      setIsCopying(false);
      setIsCopied(true);
      if (resetTimeoutRef.current !== null) {
        clearTimeout(resetTimeoutRef.current);
      }
      resetTimeoutRef.current = setTimeout(() => {
        resetTimeoutRef.current = null;
        if (!enabledRef.current || attemptIdRef.current !== attemptId) return;
        setIsCopied(false);
      }, currentCopyTimeout);
      invokeSafely(() => currentOnCopyResult?.(true));
      invokeSafely(() => currentOnCopy?.());
    };

    try {
      // Clipboard lookup, method check, text extraction and write all stay inside
      // the try so throwing getters/checks and getText/extract share the fail path.
      const clipboard = typeof navigator === 'undefined' ? undefined : navigator.clipboard;
      if (!clipboard || typeof clipboard.writeText !== 'function') {
        fail();
        return;
      }
      // Resolve the text lazily at click time, right before the clipboard write.
      const text = currentGetText ? currentGetText() : extractTextFromNode(currentCode);
      if (typeof text !== 'string' || text.trim().length === 0) {
        fail();
        return;
      }
      // Use the rejection handler of `.then` (not `.catch`) so exceptions thrown
      // by callbacks in `succeed` do not get treated as clipboard failures.
      clipboard.writeText(text).then(succeed, fail);
    } catch {
      fail();
    }
  }, [cancel]);

  const reset = useCallback(() => {
    cancel();
    setIsCopied(false);
    setIsError(false);
    setIsCopying(false);
  }, [cancel]);

  const resetError = useCallback(() => setIsError(false), []);

  return { isCopied, isError, isCopying, handleCopy, reset, resetError };
};
