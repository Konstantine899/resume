import { forwardRef, useCallback, useRef } from 'react';
import type { CodeProps } from '../model/types';
import { CODE_DEFAULTS } from '../model/constants';
import { useCopyCode } from '../lib/hooks/useCopyCode';
import { CodeInlineUi } from './CodeInlineUi';
import { CodeBlockUi } from './CodeBlock/CodeBlock';

/**
 * Code Component
 * Универсальный компонент для отображения кода (inline и block)
 *
 * Поддерживает skeleton-режим для состояния загрузки.
 */
export const Code = forwardRef<HTMLElement, CodeProps>(
  (
    {
      children,
      variant = CODE_DEFAULTS.variant,
      size,
      language,
      showLineNumbers,
      copyable,
      maxHeight,
      className,
      title,
      onCopy,
      onCopyResult,
      disabled,
      ariaLabel,
      icons,
      copyButtonSize,
      skeleton = CODE_DEFAULTS.skeleton,
      asChild,
      copyTimeout,
      onKeyDown,
    },
    ref
  ) => {
    const contentRef = useRef<HTMLElement | null>(null);
    const getText = useCallback(() => contentRef.current?.textContent ?? '', []);
    const copyEnabled = Boolean(copyable) && !disabled;
    const { isCopied, isError, handleCopy } = useCopyCode(children, {
      onCopyResult,
      onCopy,
      copyTimeout,
      enabled: !skeleton && copyEnabled,
      getText,
    });

    const commonProps = {
      size,
      copyable,
      disabled,
      className,
      ariaLabel,
      skeleton,
      isCopied,
      isError,
      onCopy: handleCopy,
      onKeyDown,
      contentRef,
    };

    if (variant === 'inline') {
      return (
        <CodeInlineUi {...commonProps} ref={ref} asChild={asChild}>
          {children}
        </CodeInlineUi>
      );
    }

    return (
      <CodeBlockUi
        {...commonProps}
        language={language}
        showLineNumbers={showLineNumbers}
        maxHeight={maxHeight}
        title={title}
        icons={icons}
        copyButtonSize={copyButtonSize}
        ref={ref as React.Ref<HTMLDivElement>}
      >
        {children}
      </CodeBlockUi>
    );
  }
);

Code.displayName = 'Code';
