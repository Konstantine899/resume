import { useCallback, useRef } from 'react';
import { useCopyCode } from './useCopyCode';

interface UseCodeCopyStateOptions {
  copyable?: boolean;
  disabled?: boolean;
  skeleton?: boolean;
  onCopyResult?: (success: boolean) => void;
  onCopy?: () => void;
  copyTimeout?: number;
}

/**
 * Общая copy-настройка для `Code` и `CodeBlock`: держит ref на DOM-узел с
 * текстом кода, читает `textContent` в момент клика и связывает его с
 * `useCopyCode`. Внутренний хук — не экспортируется из barrel.
 */
export const useCodeCopyState = (
  children: React.ReactNode,
  {
    copyable,
    disabled,
    skeleton = false,
    onCopyResult,
    onCopy,
    copyTimeout,
  }: UseCodeCopyStateOptions
) => {
  const contentRef = useRef<HTMLElement | null>(null);
  const getText = useCallback(() => contentRef.current?.textContent ?? '', []);
  const copyEnabled = Boolean(copyable) && !disabled;
  const copyResult = useCopyCode(children, {
    onCopyResult,
    onCopy,
    copyTimeout,
    enabled: !skeleton && copyEnabled,
    getText,
  });

  return { contentRef, ...copyResult };
};
