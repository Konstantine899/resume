import { forwardRef, useCallback } from 'react';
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
      onCopy,
      onCopyResult,
      skeleton = false,
      asChild,
      copyTimeout,
      ...props
    },
    ref
  ) => {
    const copyEnabled = Boolean(props.copyable) && !props.disabled;
    const { isCopied, handleCopy } = useCopyCode(children, {
      onCopyResult,
      onCopy,
      copyTimeout,
      enabled: !skeleton && copyEnabled,
    });

    const handleKeyDown = useCallback(
      (event: React.KeyboardEvent) => {
        if (copyEnabled && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          handleCopy();
        }
      },
      [copyEnabled, handleCopy]
    );

    const commonProps = {
      ...props,
      skeleton,
      isCopied,
      onCopy: handleCopy,
      onKeyDown: handleKeyDown,
    };

    return variant === 'inline' ? (
      <CodeInlineUi {...commonProps} ref={ref} asChild={asChild}>
        {children}
      </CodeInlineUi>
    ) : (
      <CodeBlockUi {...commonProps} ref={ref as React.Ref<HTMLDivElement>}>
        {children}
      </CodeBlockUi>
    );
  }
);

Code.displayName = 'Code';
