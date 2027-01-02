import type { CodeProps } from '../model/types';
import { CODE_DEFAULTS, CODE_INLINE_OMIT_KEYS } from '../model/constants';
import { useCodeCopyState } from '../lib/hooks/useCodeCopyState';
import { forwardCodeBlockProps } from '../lib/utils/forwardCodeBlockProps';
import { omitProps } from '../lib/utils/omitProps';
import { CodeInlineUi } from './CodeInlineUi';
import { CodeBlockUi } from './CodeBlock/CodeBlock';

/**
 * Code Component
 * Универсальный компонент для отображения кода (inline и block)
 *
 * Поддерживает skeleton-режим для состояния загрузки.
 * Нативные props (`<code>` для inline, `<div>` для block) пробрасываются на
 * корневой элемент; ref — обычный React 19 prop (inline — `Ref<HTMLElement>`,
 * block — `Ref<HTMLDivElement>`).
 */
export const Code = (props: CodeProps) => {
  const {
    children,
    size,
    copyable,
    className,
    onCopy,
    onCopyResult,
    disabled,
    ariaLabel,
    skeleton = CODE_DEFAULTS.skeleton,
    copyTimeout,
    onKeyDown,
  } = props;
  const { contentRef, isCopied, isError, isCopying, handleCopy } = useCodeCopyState(children, {
    copyable,
    disabled,
    skeleton,
    onCopyResult,
    onCopy,
    copyTimeout,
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
    isCopying,
    onCopy: handleCopy,
    onKeyDown,
    contentRef,
  };

  if (props.variant === 'block') {
    return (
      <CodeBlockUi
        {...forwardCodeBlockProps(props, { contentRef, isCopied, isError, isCopying, handleCopy })}
      >
        {children}
      </CodeBlockUi>
    );
  }

  const { ref, asChild } = props;
  const nativeProps = omitProps(props, [...CODE_INLINE_OMIT_KEYS, 'variant']);

  return (
    <CodeInlineUi {...nativeProps} {...commonProps} ref={ref} asChild={asChild}>
      {children}
    </CodeInlineUi>
  );
};

Code.displayName = 'Code';
